#!/usr/bin/env python3
"""sync-ticketmaster-events.py — Ticketmaster dry-run event recognition.

Dry-run-only Ticketmaster Discovery event recogniser for artists that have
completed one-time human provider-identity verification in
data/provider-identities.json (see docs/PROVIDER_SYNC.md).

What it does:
  - gates on the registry: the artist must be promoted/indexable,
    Ticketmaster-verified, review_status "verified", sync_enabled true, with
    a populated ticketmaster_attraction_id;
  - queries the TM Discovery API by attraction ID (the same API and no-op
    credential pattern as scripts/apply-tm-updates.mjs / propose-artists.mjs);
  - classifies every recognised event as PROPOSED or WITHHELD using the
    withhold rules below and prints a structured report, tagging each withhold
    with a stable machine-readable code (WITHHOLD_REASON_CODES) alongside the
    human sentence, so downstream observability never parses prose.

What it never does:
  - write any file (events, registry, public data — nothing);
  - run without --dry-run (write mode does not exist; a future write-to-PR
    mode is a separate, explicitly gated PR — docs/PROVIDER_SYNC.md);
  - call any API without TICKETMASTER_API_KEY (without it the live lookup is
    skipped with a clear message and only the offline eligibility report is
    printed — mirroring the apply-tm-updates.mjs no-op pattern);
  - scrape provider HTML, or surface prices/availability claims.

Withhold rules (a row failing any rule is WITHHELD for human review):
  past event; cancelled/postponed/non-onsale status; missing venue; missing
  city/country; missing or date-only datetime; URL host not in the existing
  functions/api/out.js Ticketmaster allowlist (parsed read-only — never
  expanded here); placeholder URL; likely travel/hotel/package/parking
  listing; duplicate of an existing events.json row (by TM discovery or
  storefront event id, or by venue + venue-local date — city is excluded
  because sources disagree on it for the same venue); duplicate venue/date
  within the fetched batch; event
  attraction list does not include the registry's verified attraction ID; the
  registry attraction is not the event's primary attraction (support-act and
  festival-lineup appearances are withheld).
  Exception: exactly two attractions, a festival or series brand first and the
  registry artist second, titled exactly "<brand> - <artist>" (a headliner's own
  BST Hyde Park listing); multi-act days and other title shapes stay withheld.

Usage:
  python3 scripts/sync-ticketmaster-events.py --artist raye --dry-run
  python3 scripts/sync-ticketmaster-events.py --all-approved --dry-run
  python3 scripts/sync-ticketmaster-events.py --artist raye --dry-run --json
  python3 scripts/sync-ticketmaster-events.py --self-test

Environment:
  TICKETMASTER_API_KEY               required for the live lookup (also read
                                     from .dev.vars / .env like propose-artists)
  TICKETMASTER_DISCOVERY_BASE_URL    optional override of the Discovery base
  TM_REQUEST_TIMEOUT_MS              optional request timeout (default 15000)
"""

import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
REGISTRY_PATH = ROOT / "data" / "provider-identities.json"
ARTISTS_PATH = ROOT / "public" / "data" / "artists.json"
EVENTS_PATH = ROOT / "public" / "data" / "events.json"
TOMBSTONES_PATH = ROOT / "data" / "deleted-events.json"
OUT_JS_PATH = ROOT / "functions" / "api" / "out.js"

DEFAULT_DISCOVERY_BASE = "https://app.ticketmaster.com/discovery/v2"
USER_AGENT = "TourTicketCompareProviderSync/1.0 (+https://tourticketcompare.com)"
MAX_EVENTS_PER_PAGE = 100
# Discovery serves at most 1,000 results per query (size x page); five pages
# covers the longest tour on the roster with room to spare.
MAX_DISCOVERY_PAGES = 5
# A 429 on one request is usually Ticketmaster's per-second limit, not the
# daily quota: on 2026-11-06 three of 261 artists (bad-bunny, jack-johnson,
# two-door-cinema-club) were skipped with HTTP 429 inside a two-minute run that
# looked up every other artist fine. Retry such a request a bounded number of
# times. Stop retrying for the rest of the run once the response says the daily
# allowance is spent (Rate-Limit-Available: 0) or several artists in a row
# exhaust their retries, so a real quota outage costs at most a few extra calls
# and still ends the run red through the existing coverage gate.
THROTTLE_RETRY_DELAYS_S = (2, 5)
THROTTLE_BREAKER_AFTER = 3

# Status codes from dates.status.code that may be proposed. Anything else
# (cancelled, postponed, offsale, ...) is withheld. A `rescheduled` record
# already carries its new date and stays on sale, so it is proposed like
# `onsale` (owner-approved 2026-10-09; existing rows already keep their links
# when they are rescheduled).
PROPOSABLE_STATUS_CODES = {"onsale", "rescheduled", ""}
# The value Ticketmaster itself sends for "public on-sale to be announced". The
# pages print it as exactly that (publicOnsaleLabel) and the on-sale calendar
# ignores it; the nightly field sync replaces it once a real time is published.
PUBLIC_ONSALE_TBA = "9999-12-31T06:00:00Z"
# A rescheduled date further out than this is treated as a placeholder.
RESCHEDULED_MAX_DAYS = 450

# Travel/hospitality upsell markers checked against event name and URL.
TRAVEL_PACKAGE_MARKERS = ("travel", "hotel", "package", "parking", "shuttle", "hospitality")

# Premium-seat / box upsell products Ticketmaster lists as separate events
# (e.g. "Passenger | Premium Seats" at venue "AFAS Live Loge"). Deliberately
# narrow: the name must carry a "| Premium Seats" suffix segment or the venue
# name must end in " Loge", so a plain concert at a venue with a premium area
# is never withheld.
PREMIUM_SEATS_NAME_RE = re.compile(r"\|\s*premium seats\b", re.IGNORECASE)
PREMIUM_SEATS_VENUE_SUFFIX = " loge"
# The German storefront's form of the same product: "| Box seat", "| Box-Seat"
# or "| Logen-Seat" (Loge = box). Name segment only, so "Box Seat Records" is
# never withheld. Mirrors BOX_SEAT_NAME_RE in functions/_event-pages.js.
BOX_SEAT_NAME_RE = re.compile(r"\|\s*(?:box|logen)[\s-]?seat\b", re.IGNORECASE)
# Premium-tier listings Ticketmaster sells as separate events ("Venue Premium -
# Rod Stewart", "Fontaines D.C. - Venue Premium Tickets", "Rod Stewart -
# Premium Priced Seats/Seating", "Five Finger Death Punch | Premium Suite
# Ticket"). Owner decision 2026-10-09: list standard
# concert listings only. Exact phrases, so "RAYE: Premium Tour" is never
# withheld. Not mirrored in functions/_event-pages.js: there it would 404 the
# frozen charli-xcx "Venue Premium" pilot row, which stays until the pilot ends.
PREMIUM_LISTING_NAME_RE = re.compile(r"\b(?:venue premium|premium priced seat(?:s|ing)|premium suite tickets?)\b", re.IGNORECASE)
# A listing that says the event ticket is not included ("Charli xcx | Vinyl
# Room Upgrade (TICKET NOT INCLUDED)") is by its own words not admission to the
# concert. Mirrors TICKET_NOT_INCLUDED_RE in functions/_event-pages.js.
TICKET_NOT_INCLUDED_RE = re.compile(r"\bticket not included\b|\bdoes(?: not|n['\u2019]?t) include\b[^|()]{0,40}\bticket\b|\badd-on\b|\bvip sound ?check\b", re.IGNORECASE)

# A named listening event does not establish a live performance by the artist.
LISTENING_EVENT_RE = re.compile(r"\blistening\s+(?:experience|party|session)\b", re.IGNORECASE)

PLACEHOLDER_MARKERS = ("localhost", "example.com", "placeholder", "replace-me", "tbd")
AFFILIATE_WRAPPER_HOSTS = {"ticketmaster.evyy.net"}
# Some venues sell through SeatGeek, not Ticketmaster (AT&T Stadium, M&T Bank
# Stadium, Nissan Stadium, Delta Center). Ticketmaster still lists those shows
# but points at the SeatGeek event page, sometimes inside an email-security
# wrapper. Owner decision 2026-12-29: cover shows sold only through SeatGeek.
SEATGEEK_HOSTS = {"seatgeek.com", "www.seatgeek.com"}
SEATGEEK_EVENT_PATH_RE = re.compile(r"/concert/\d+$")
URLDEFENSE_RE = re.compile(r"^https://urldefense\.com/v3/__(https?):/{1,2}(.+?)__;", re.IGNORECASE)

# Stable machine-readable withhold reason codes. Each key is emitted by exactly
# one call site in classify_event() (the self-test enforces that the catalogue
# and the code paths never drift apart), so downstream observability can count
# and trend withholding without parsing English prose — the human sentence in
# `withheld_reasons` stays free to change wording.
#
# These codes are an OUTPUT CONTRACT: rename one and every historical artifact
# stops comparing. Add new codes rather than repurposing existing ones.
WITHHOLD_REASON_CODES = {
    "missing_datetime": "Discovery record carries no start date at all.",
    "date_only_datetime": "Start date has no exact time (date-only listing).",
    "past_event": "Start date is already in the past.",
    "status_not_onsale": "dates.status.code is not an on-sale state (cancelled, postponed, offsale, ...).",
    "missing_venue": "Embedded venue record has no name.",
    "missing_city": "Embedded venue record has no city.",
    "missing_country": "Embedded venue record has no country.",
    "missing_url": "Discovery record carries no event URL.",
    "malformed_url": "Event URL could not be parsed into a host.",
    "wrapper_missing_destination": "Affiliate wrapper URL has no u= destination to unwrap.",
    "wrapper_malformed_destination": "Affiliate wrapper u= destination could not be parsed.",
    "url_not_https": "Resolved storefront URL is not HTTPS.",
    "host_not_allowlisted": "Resolved host is not in the out.js Ticketmaster allowlist.",
    "missing_storefront_event_id": "Resolved storefront URL has no /event/<id> path segment.",
    "destination_is_affiliate_wrapper": "Resolved destination is still an affiliate wrapper, not a storefront.",
    "placeholder_url": "URL matches a placeholder marker (localhost, example.com, ...).",
    "travel_package_listing": "Listing looks like a travel/hotel/parking/hospitality/premium-seat upsell package.",
    "attraction_identity_mismatch": "Event attractions do not include the registry's verified attraction ID.",
    "listening_event": "Listing is a listening experience, party or session rather than a verified artist performance.",
    "not_primary_attraction": "Registry attraction is not the primary attraction (support act / festival lineup).",
    "duplicate_existing_event_id": "Same Ticketmaster event id as an existing events.json row.",
    "duplicate_existing_venue_date": "Same venue and venue-local date as an existing events.json row.",
    "duplicate_within_batch": "Same venue and venue-local date as an earlier row in this same fetch.",
    "tombstoned_event_id": "Matches an owner-deleted (tombstoned) row by Ticketmaster event id.",
    "tombstoned_venue_date": "Matches an owner-deleted (tombstoned) row by venue and venue-local date.",
    "duplicate_start_instant": "Same city and exact start instant as an existing events.json row or an earlier row in this same fetch (one performance listed twice under different venue names).",
    "add_on_listing": "Name is another listing's name in the same city on the same venue-local date plus a \"| ...\" suffix: an add-on product sold alongside that show, not admission to it.",
}


def is_named_headliner_show(event_name, attractions, attraction_id):
    """True for a Ticketmaster listing of exactly two attractions, a festival or
    series brand first and the registry artist second, whose title is exactly
    "<brand> - <artist>" (e.g. "American Express Presents BST Hyde Park - Raye").
    Ticketmaster sells those as the headliner's own show, so the brand being
    first is not a support-act signal. Multi-act days, three or more
    attractions and any other title shape stay withheld."""
    if len(attractions) != 2 or (attractions[1].get("id") or "").strip() != attraction_id:
        return False
    brand = (attractions[0].get("name") or "").strip()
    artist = (attractions[1].get("name") or "").strip()
    if not brand or not artist:
        return False
    return (event_name or "").strip().lower() == f"{brand} - {artist}".lower()


def load_json(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        print(f"ERROR: missing required file: {path}", file=sys.stderr)
        sys.exit(1)
    except json.JSONDecodeError as exc:
        print(f"ERROR: invalid JSON in {path}: {exc}", file=sys.stderr)
        sys.exit(1)


def ticketmaster_allowed_hosts(out_js_text):
    """Parse PROVIDERS.ticketmaster.allowedDestinationHosts from out.js text.

    out.js stays the single source of truth; this is read-only and mirrors
    scripts/validate-provider-identities.mjs. Returns a list or None.
    """
    tm_pos = out_js_text.find("ticketmaster:")
    if tm_pos == -1:
        return None
    list_pos = out_js_text.find("allowedDestinationHosts", tm_pos)
    if list_pos == -1:
        return None
    open_pos = out_js_text.find("[", list_pos)
    close_pos = out_js_text.find("]", open_pos)
    if open_pos == -1 or close_pos == -1:
        return None
    hosts = re.findall(r"[\"']([^\"'\r\n]+)[\"']", out_js_text[open_pos:close_pos])
    return hosts or None


def host_allowed(hostname, allowed_hosts):
    h = (hostname or "").lower()
    return any(h == allowed or h.endswith(f".{allowed}") for allowed in allowed_hosts)


def is_affiliate_wrapper_host(hostname):
    return (hostname or "").lower() in AFFILIATE_WRAPPER_HOSTS


def resolve_ticketmaster_url(raw_url):
    """Return raw/resolved host metadata for direct TM URLs and known wrappers.

    ticketmaster.evyy.net is an Impact affiliate wrapper, not a storefront. The
    recogniser may inspect its u= destination for dry-run classification, but
    the wrapper itself is never treated as a usable production URL.
    """
    raw = (raw_url or "").strip()
    if not raw:
        return {
            "raw_url_host": "",
            "resolved_url": "",
            "resolved_url_host": "",
            "url_resolution_status": "missing_url",
            "parsed": None,
        }
    try:
        parsed = urllib.parse.urlparse(raw)
    except ValueError:
        return {
            "raw_url_host": "",
            "resolved_url": "",
            "resolved_url_host": "",
            "url_resolution_status": "malformed_raw_url",
            "parsed": None,
        }
    raw_host = (parsed.hostname or "").lower()
    if not raw_host:
        return {
            "raw_url_host": "",
            "resolved_url": "",
            "resolved_url_host": "",
            "url_resolution_status": "malformed_raw_url",
            "parsed": None,
        }
    if not is_affiliate_wrapper_host(raw_host):
        return {
            "raw_url_host": raw_host,
            "resolved_url": raw,
            "resolved_url_host": raw_host,
            "url_resolution_status": "direct",
            "parsed": parsed,
        }

    query = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)
    destinations = [v.strip() for v in query.get("u", []) if v and v.strip()]
    if not destinations:
        return {
            "raw_url_host": raw_host,
            "resolved_url": "",
            "resolved_url_host": "",
            "url_resolution_status": "wrapper_missing_u",
            "parsed": None,
        }
    destination = destinations[0]
    try:
        resolved = urllib.parse.urlparse(destination)
    except ValueError:
        return {
            "raw_url_host": raw_host,
            "resolved_url": destination,
            "resolved_url_host": "",
            "url_resolution_status": "wrapper_malformed_destination",
            "parsed": None,
        }
    resolved_host = (resolved.hostname or "").lower()
    if not resolved.scheme or not resolved_host:
        return {
            "raw_url_host": raw_host,
            "resolved_url": destination,
            "resolved_url_host": resolved_host,
            "url_resolution_status": "wrapper_malformed_destination",
            "parsed": resolved,
        }
    return {
        "raw_url_host": raw_host,
        "resolved_url": destination,
        "resolved_url_host": resolved_host,
        "url_resolution_status": "wrapper_resolved",
        "parsed": resolved,
    }


def seatgeek_seller_url(resolved_url):
    """The clean SeatGeek event URL when Ticketmaster's own record for a show
    sends buyers to SeatGeek, else "". Only the event page itself counts
    (.../concert/<id>, the same shape the runtime link gate requires); query
    and fragment are dropped so no tracking parameter is ever stored."""
    raw = (resolved_url or "").strip()
    wrapped = URLDEFENSE_RE.match(raw)
    if wrapped:
        raw = f"{wrapped.group(1).lower()}://{wrapped.group(2)}"
    try:
        parsed = urllib.parse.urlparse(raw)
    except ValueError:
        return ""
    path = parsed.path.rstrip("/")
    if parsed.scheme.lower() != "https" or (parsed.hostname or "").lower() not in SEATGEEK_HOSTS:
        return ""
    return f"https://seatgeek.com{path}" if SEATGEEK_EVENT_PATH_RE.search(path) else ""


def storefront_event_id_from_url(parsed_url):
    """Identifying storefront id from a Ticketmaster event URL.

    Two storefront URL shapes exist and the id sits in a different place:

      North America  /jayz-30-bronx-new-york-07-10-2026/event/1D006473D78CFDB8
                     -> the segment after /event/ IS the id.
      International  /event/gracie-abrams-the-look-at-my-life-tour-tickets/656488658
                     (ticketmaster.de/.nl/.es/.be/...) -> the segment after
                     /event/ is an event-NAME slug shared by every date on the
                     tour; the identifying id is the trailing number.

    France has no /event/ segment at all:
      /fr/manifestation/<name>-billet/idmanif/<show>/idseance/<date>
    The date id identifies one night; a page without it is the show's own id.

    Taking the segment after /event/ unconditionally gave all nine Gracie Abrams
    continental-European dates the same id, and all six Niall Horan ones. Since
    showIdentity/mergeShows key on ticketmaster_event_id, those distinct dates
    collapsed into a single show.
    """
    if not parsed_url:
        return ""
    path_parts = [urllib.parse.unquote(part) for part in (parsed_url.path or "").split("/") if part]
    host = (parsed_url.hostname or "").lower()
    if (host == "ticketmaster.fr" or host.endswith(".ticketmaster.fr")) and path_parts[:2] == ["fr", "manifestation"]:
        for marker in ("idseance", "idmanif"):
            if marker in path_parts[:-1]:
                value = path_parts[path_parts.index(marker) + 1]
                if value.isdigit():
                    return value
        return ""
    for idx, part in enumerate(path_parts[:-1]):
        if part.lower() != "event":
            continue
        candidate = path_parts[idx + 1].strip()
        if not candidate:
            continue
        # A non-numeric segment followed by a purely numeric one is the
        # international <slug>/<numeric-id> shape. North American ids are
        # alphanumeric and carry no trailing numeric segment.
        if not candidate.isdigit() and idx + 2 < len(path_parts):
            trailing = path_parts[idx + 2].strip()
            if trailing.isdigit():
                return trailing
        return candidate
    return ""


def read_api_key():
    """TICKETMASTER_API_KEY from env, then .dev.vars / .env (propose-artists pattern)."""
    key = (os.environ.get("TICKETMASTER_API_KEY") or "").strip()
    if key:
        return key
    for name in (".dev.vars", ".env"):
        path = ROOT / name
        if not path.is_file():
            continue
        for line in path.read_text(encoding="utf-8").splitlines():
            m = re.match(r"^\s*TICKETMASTER_API_KEY\s*=\s*\"?([^\"#\s]+)\"?\s*$", line)
            if m:
                return m.group(1).strip()
    return ""


def eligibility(entry, artist):
    """Return (eligible, reasons) for a registry entry against artists.json."""
    reasons = []
    if artist is None:
        reasons.append("slug not present in public/data/artists.json")
        return False, reasons
    if artist.get("indexing_status") != "indexable_with_substantial_content":
        reasons.append(f"indexing_status is {artist.get('indexing_status')!r} (must be indexable)")
    if "ticketmaster" not in (artist.get("verified_providers") or []):
        reasons.append("artist has no verified ticketmaster provider")
    if not entry.get("sync_enabled"):
        reasons.append("sync_enabled is false in data/provider-identities.json")
    if entry.get("review_status") != "verified":
        reasons.append(f"review_status is {entry.get('review_status')!r} (must be 'verified')")
    if not entry.get("ticketmaster_attraction_id"):
        reasons.append("ticketmaster_attraction_id is not populated (one-time human verification required)")
    return not reasons, reasons


# ─── Withhold classification (pure; covered by --self-test) ─────────────────


def parse_event_datetime(tm_event):
    """Return (datetime_iso, has_exact_time)."""
    start = (tm_event.get("dates") or {}).get("start") or {}
    date_time = (start.get("dateTime") or "").strip()
    local_date = (start.get("localDate") or "").strip()
    if date_time:
        return date_time, True
    return local_date, False


def venue_date_key(venue_name, local_date):
    """Duplicate-detection key: normalized venue + venue-local date.

    City is deliberately excluded — TM storefronts and the Discovery API
    disagree on it for the same venue (Milano/Milan, Stockholm/Solna for
    Strawberry Arena, Greenwich/London for The O2), which previously let
    re-ingested events past the duplicate check. Both parts must be present
    for a usable key; returns "" otherwise.
    """
    venue = re.sub(r"\s+", " ", str(venue_name or "").strip().lower())
    date = str(local_date or "").strip()[:10]
    if not venue or not date:
        return ""
    return f"{venue}|{date}"


def discovery_venue_timezone(tm_event):
    """The exact IANA venue timezone the Discovery record states, or "".

    Discovery reports the zone in one of three places depending on the market
    and the endpoint: `dates.timezone` on the event, `dates.start.timeZone` on
    some international listings, and the venue record's own `timezone` — which
    is where several US listings carry it and nowhere else. Reading only the
    first silently dropped the zone for the rest, leaving rows whose stored
    instant cannot be resolved back to a venue-local calendar date, which is
    what every provider event matcher keys on. All three are read here; the
    venue field only when the response embeds exactly one venue, so the zone
    always belongs to this event's own venue. Nothing is inferred from the city,
    the country, or the UTC offset, and a value that is not in Area/Location
    form is rejected rather than stored.
    """
    dates = tm_event.get("dates") or {}
    start = dates.get("start") or {}
    venues = (tm_event.get("_embedded") or {}).get("venues")
    venue_zone = venues[0].get("timezone") if isinstance(venues, list) and len(venues) == 1 else ""
    for candidate in (dates.get("timezone"), start.get("timeZone"), venue_zone):
        value = str(candidate or "").strip()
        if "/" in value:
            return value
    return ""


def event_local_date(datetime_iso, tz_name=""):
    """Venue-local calendar date (YYYY-MM-DD) for an events.json row.

    Naive datetimes are legacy rows that already store venue-local time, so
    their date part is used as-is. UTC/offset datetimes are converted with the
    row's IANA timezone when available; without one the UTC date is the best
    available approximation (evening shows in the Americas can otherwise
    slip past midnight UTC into the next date).
    """
    value = str(datetime_iso or "").strip()
    if not value:
        return ""
    has_offset = value.endswith("Z") or bool(re.search(r"[+-]\d{2}:\d{2}$", value))
    if has_offset and tz_name:
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
            return parsed.astimezone(ZoneInfo(tz_name)).strftime("%Y-%m-%d")
        except (ValueError, KeyError, OSError):
            pass
    return value[:10]


def start_instant(datetime_iso, tz_name=""):
    """The exact start instant as a UTC ISO string, or "" when it cannot be known.

    A naive datetime is venue-local time and needs the row's IANA timezone;
    without one the instant is unknown and no duplicate is claimed from it.
    """
    value = str(datetime_iso or "").strip()
    if not value or "T" not in value:
        return ""
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            if not tz_name:
                return ""
            parsed = parsed.replace(tzinfo=ZoneInfo(tz_name))
        return parsed.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    except (ValueError, KeyError, OSError):
        return ""


def normalized_listing_name(name):
    return re.sub(r"\s+", " ", str(name or "").strip().lower())


def start_instant_key(instant, city):
    """Same-show key: exact start instant in one city. City matters: an act
    with two touring companies (Trans-Siberian Orchestra) can start two
    different shows at the same instant in two cities. Ticketmaster spells one
    city both ways ("Ft Lauderdale" / "Fort Lauderdale"), so abbreviations are
    folded for comparison only; the stored city is untouched."""
    city = " ".join(re.sub(r"[.\-]", " ", normalized_listing_name(city)).split())
    for short, full in (("ft", "fort"), ("saint", "st"), ("mt", "mount")):
        city = re.sub(rf"\b{short}\b", full, city)
    return f"{instant}|{city}" if instant and city else ""


def add_on_parent_key(local_date, city, name):
    """Key for "a listing named <name> exists in <city> on <local_date>" (add-on detection)."""
    date = str(local_date or "").strip()[:10]
    city = normalized_listing_name(city)
    normalized = normalized_listing_name(name)
    return f"{date}|{city}|{normalized}" if date and city and normalized else ""


def add_on_parent(name, local_date, city, parent_keys):
    """The other listing this one is an add-on to, or "".

    An add-on is named "<that listing's full name> | <product>" on the same
    venue-local date (e.g. "<Tour name> | Premium Bistronomy Experience" at a
    hospitality lounge beside the concert). Every "|" boundary is tried, so a
    tour name that itself contains "|" is matched as a whole.
    """
    normalized = normalized_listing_name(name)
    for index, char in enumerate(normalized):
        if char != "|":
            continue
        prefix = normalized[:index].strip()
        key = add_on_parent_key(local_date, city, prefix)
        if prefix and key in parent_keys:
            return prefix
    return ""


def parse_tombstones(data):
    """Turn a loaded tombstone registry into per-slug dedup sets (pure; no I/O).

    Returns {slug: {"ids": frozenset(...), "venue_keys": frozenset(...)}}, where
    ids/venue_keys mirror exactly how existing events.json rows are indexed for
    dedup (uppercased Ticketmaster ids; normalized venue|local-date keys). A
    candidate whose id OR venue/date matches a tombstone is withheld, so an
    owner-deleted row that Ticketmaster still lists is never re-proposed.
    """
    def as_str(value):
        # Ignore structurally malformed (non-string) fields rather than crash on
        # .strip(): a bad registry edit (e.g. a numeric artist_slug) must fail
        # open, never abort the scheduled discovery run.
        return value.strip() if isinstance(value, str) else ""

    entries = data.get("deleted_events") if isinstance(data, dict) else None
    if not isinstance(entries, list):
        entries = []
    by_slug = {}
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        try:
            slug = as_str(entry.get("artist_slug"))
            if not slug:
                continue
            bucket = by_slug.setdefault(slug, {"ids": set(), "venue_keys": set()})
            for id_value in (entry.get("ticketmaster_discovery_event_id"),
                             entry.get("ticketmaster_event_id")):
                id_value = as_str(id_value)
                if id_value:
                    bucket["ids"].add(id_value.upper())
            local_date = as_str(entry.get("local_date")) or event_local_date(
                entry.get("datetime_iso"), as_str(entry.get("timezone"))
            )
            key = venue_date_key(entry.get("venue"), local_date)
            if key:
                bucket["venue_keys"].add(key)
        except Exception:
            # A single malformed entry is skipped, never fatal (fail-open).
            continue
    return {
        slug: {"ids": frozenset(b["ids"]), "venue_keys": frozenset(b["venue_keys"])}
        for slug, b in by_slug.items()
    }


def load_tombstones(path=TOMBSTONES_PATH):
    """Load the tombstone registry (data/deleted-events.json) into per-slug sets.

    Fails open on a missing/malformed file: an empty registry simply means
    nothing extra is withheld — it can never widen what gets proposed.
    """
    if not path.exists():
        return {}
    try:
        return parse_tombstones(load_json(path))
    except Exception:
        return {}


def rescheduled_too_far(datetime_iso, now_iso):
    try:
        start = datetime.fromisoformat(datetime_iso.replace("Z", "+00:00"))
        now = datetime.fromisoformat(now_iso.replace("Z", "+00:00"))
    except ValueError:
        return True
    if start.tzinfo is None:
        start = start.replace(tzinfo=timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    return (start - now).days > RESCHEDULED_MAX_DAYS


def pending_public_onsale(tm_event, status_code, now_iso):
    """The verbatim public on-sale time when an `offsale` date has one in the
    future, else "". Such a date is proposable (auto-ingest PR 5): it is shown
    with no ticket button until that time. A date with a presale ahead but its
    public time still to be announced (Bon Jovi, Truist Park, Dec 2026) carries
    Ticketmaster's own to-be-announced value. Anything else that is not on sale
    (cancelled, postponed, offsale with no future sale) stays withheld."""
    if status_code != "offsale":
        return ""
    raw = str(((tm_event.get("sales") or {}).get("public") or {}).get("startDateTime") or "").strip()
    try:
        now = datetime.fromisoformat(now_iso.replace("Z", "+00:00"))
        if not raw:
            return PUBLIC_ONSALE_TBA if presale_still_ahead(tm_event, now) else ""
        start = datetime.fromisoformat(raw.replace("Z", "+00:00"))
    except ValueError:
        return ""
    if start.tzinfo is None:
        return ""
    return raw if start > now else ""


def presale_still_ahead(tm_event, now):
    """True when any of the date's own presale windows opens after `now`."""
    for window in presale_windows(tm_event):
        try:
            start = datetime.fromisoformat(window["start"].replace("Z", "+00:00"))
        except ValueError:
            continue
        if start.tzinfo is not None and start > now:
            return True
    return False


def presale_windows(tm_event):
    """Discovery's own presale list reduced to name, start and end. The rest of
    a window (description, URL) can carry an access code, so it never leaves
    here; which windows are fit to store is decided once, by
    normalizePresaleWindows in functions/_presales.js, at the event writer."""
    windows = (tm_event.get("sales") or {}).get("presales")
    if not isinstance(windows, list):
        return []
    return [
        {
            "name": str(window.get("name") or "").strip(),
            "start": str(window.get("startDateTime") or "").strip(),
            "end": str(window.get("endDateTime") or "").strip(),
        }
        for window in windows
        if isinstance(window, dict)
    ]


def classify_event(tm_event, *, attraction_id, allowed_hosts, existing_event_ids,
                   existing_venue_keys, batch_venue_keys, now_iso,
                   tombstoned_event_ids=frozenset(), tombstoned_venue_keys=frozenset(),
                   existing_start_instants=frozenset(), batch_start_instants=None,
                   add_on_parent_keys=frozenset()):
    """Classify one TM Discovery event row. Returns a report row dict.

    Pure function: no I/O, no network. A row with any withhold reason is
    WITHHELD for human review; otherwise it is PROPOSED (report-only — nothing
    is written in dry-run, and no other mode exists).

    Every withhold records BOTH a human sentence (`withheld_reasons`) and the
    stable code for the rule that fired (`withheld_reason_codes`), in the same
    order. The code is attached here, at the real decision site — nothing
    downstream re-derives it by pattern-matching the prose.
    """
    reasons = []
    codes = []

    def withhold(code, message):
        codes.append(code)
        reasons.append(message)

    venue = ((tm_event.get("_embedded") or {}).get("venues") or [{}])[0]
    venue_name = (venue.get("name") or "").strip()
    city = ((venue.get("city") or {}).get("name") or "").strip()
    country = ((venue.get("country") or {}).get("name") or "").strip()
    event_name = (tm_event.get("name") or "").strip()
    event_id = (tm_event.get("id") or "").strip()
    url = (tm_event.get("url") or "").strip()
    status_code = (((tm_event.get("dates") or {}).get("status") or {}).get("code") or "").strip().lower()
    timezone = discovery_venue_timezone(tm_event)
    datetime_iso, has_exact_time = parse_event_datetime(tm_event)

    if not datetime_iso:
        withhold("missing_datetime", "missing datetime")
    elif not has_exact_time:
        withhold("date_only_datetime", "date-only datetime (no exact start time)")
    if datetime_iso and datetime_iso[:10] < now_iso[:10]:
        withhold("past_event", "past event")
    public_onsale_at = pending_public_onsale(tm_event, status_code, now_iso)
    if status_code not in PROPOSABLE_STATUS_CODES and not public_onsale_at:
        withhold("status_not_onsale", f"status is '{status_code}' (not onsale)")
    elif status_code == "rescheduled" and datetime_iso and rescheduled_too_far(datetime_iso, now_iso):
        # Ticketmaster sometimes parks a rescheduled show on a far-off stand-in
        # date until the real one is set; never publish that as a show date.
        withhold("status_not_onsale", f"rescheduled date is over {RESCHEDULED_MAX_DAYS} days out (likely a placeholder)")
    if not venue_name:
        withhold("missing_venue", "missing venue")
    if not city:
        withhold("missing_city", "missing city")
    if not country:
        withhold("missing_country", "missing country")

    resolution = resolve_ticketmaster_url(url)
    raw_url_host = resolution["raw_url_host"]
    resolved_url = resolution["resolved_url"]
    resolved_url_host = resolution["resolved_url_host"]
    url_resolution_status = resolution["url_resolution_status"]
    resolved_parsed = resolution["parsed"]
    resolved_url_host_allowed = False
    storefront_event_id = ""
    seatgeek_url = seatgeek_seller_url(resolved_url)
    if url_resolution_status == "missing_url":
        withhold("missing_url", "missing ticketmaster url")
    elif url_resolution_status == "malformed_raw_url":
        withhold("malformed_url", "malformed ticketmaster url")
    elif url_resolution_status == "wrapper_missing_u":
        withhold("wrapper_missing_destination", "ticketmaster.evyy.net wrapper has no u= destination")
    elif url_resolution_status == "wrapper_malformed_destination":
        withhold("wrapper_malformed_destination", "ticketmaster.evyy.net wrapper u= destination is malformed")

    if resolved_parsed and not seatgeek_url:
        if resolved_parsed.scheme.lower() != "https":
            withhold("url_not_https", "resolved ticketmaster url is not HTTPS")
        resolved_url_host_allowed = bool(resolved_url_host) and host_allowed(resolved_url_host, allowed_hosts)
        if not resolved_url_host_allowed:
            withhold(
                "host_not_allowlisted",
                f"resolved url host '{resolved_url_host or 'unparseable'}' not in the out.js Ticketmaster allowlist",
            )
        storefront_event_id = storefront_event_id_from_url(resolved_parsed)
        if not storefront_event_id:
            withhold(
                "missing_storefront_event_id",
                "resolved Ticketmaster storefront URL is missing an /event/<id> path",
            )

    if is_affiliate_wrapper_host(resolved_url_host):
        withhold(
            "destination_is_affiliate_wrapper",
            "resolved destination is still the ticketmaster.evyy.net wrapper, not a storefront",
        )

    lowered = f"{url} {resolved_url}".lower()
    if any(marker in lowered for marker in PLACEHOLDER_MARKERS):
        withhold("placeholder_url", "url looks like a placeholder")

    haystack = f"{event_name} {url} {resolved_url}".lower()
    travel_hits = [m for m in TRAVEL_PACKAGE_MARKERS if m in haystack]
    if PREMIUM_SEATS_NAME_RE.search(event_name):
        travel_hits.append("| premium seats")
    if venue_name.lower().endswith(PREMIUM_SEATS_VENUE_SUFFIX):
        travel_hits.append("loge venue")
    if BOX_SEAT_NAME_RE.search(event_name):
        travel_hits.append("| box seat")
    if PREMIUM_LISTING_NAME_RE.search(event_name):
        travel_hits.append("premium-tier listing")
    if TICKET_NOT_INCLUDED_RE.search(haystack):
        travel_hits.append("ticket not included")
    if travel_hits:
        withhold(
            "travel_package_listing",
            f"likely travel/upsell package listing (matched: {', '.join(travel_hits)})",
        )

    if LISTENING_EVENT_RE.search(event_name):
        withhold(
            "listening_event",
            "listening event requires human review; artist metadata does not prove a live performance",
        )

    event_attractions = (tm_event.get("_embedded") or {}).get("attractions") or []
    event_attraction_ids = [(a.get("id") or "").strip() for a in event_attractions]
    if attraction_id not in event_attraction_ids:
        withhold(
            "attraction_identity_mismatch",
            "event attractions do not include the registry's verified attraction ID (weak/mismatched identity)",
        )
    elif event_attraction_ids[0] != attraction_id and not is_named_headliner_show(event_name, event_attractions, attraction_id):
        withhold(
            "not_primary_attraction",
            "registry attraction is not the event's primary attraction (support act / festival lineup appearance)",
        )

    duplicate_ids = {event_id.upper()} if event_id else set()
    if storefront_event_id:
        duplicate_ids.add(storefront_event_id.upper())
    if duplicate_ids & existing_event_ids:
        withhold(
            "duplicate_existing_event_id",
            "duplicate of an existing events.json row (same ticketmaster event id)",
        )
    elif duplicate_ids & tombstoned_event_ids:
        withhold(
            "tombstoned_event_id",
            "matches a tombstoned (owner-deleted) events.json row (same ticketmaster event id) — not re-proposed",
        )
    # Discovery's localDate is the venue-local calendar date; fall back to
    # deriving it from the datetime + event timezone for defensive coverage.
    start_local_date = ((tm_event.get("dates") or {}).get("start") or {}).get("localDate") or ""
    local_date = str(start_local_date).strip() or event_local_date(datetime_iso, timezone)
    parent = add_on_parent(event_name, local_date, city, add_on_parent_keys)
    if parent:
        withhold(
            "add_on_listing",
            f"add-on product sold alongside '{parent}' on {local_date[:10]} (name adds a '| ...' suffix), not the concert itself",
        )
    venue_key = venue_date_key(venue_name, local_date)
    # Two Discovery records for one show can differ in venue name and id (a
    # storefront listing and a Discovery-only copy): the exact start instant
    # still gives them away. Checked only when no id/venue-date rule already
    # recognised the row, so a re-seen row is not counted twice.
    instant = start_instant_key(start_instant(datetime_iso, timezone), city) if has_exact_time else ""
    batch_instants = batch_start_instants if batch_start_instants is not None else set()
    already_duplicate = bool(duplicate_ids & (existing_event_ids | tombstoned_event_ids)) or (
        bool(venue_key) and venue_key in (existing_venue_keys | tombstoned_venue_keys | batch_venue_keys)
    )
    if instant and not already_duplicate and (instant in existing_start_instants or instant in batch_instants):
        withhold(
            "duplicate_start_instant",
            f"same city and exact start instant ({instant}) as an existing or earlier-fetched row — one performance listed twice",
        )
    if venue_key:
        if venue_key in existing_venue_keys:
            withhold(
                "duplicate_existing_venue_date",
                "duplicate of an existing events.json row (same venue/date)",
            )
        elif venue_key in tombstoned_venue_keys:
            withhold(
                "tombstoned_venue_date",
                "matches a tombstoned (owner-deleted) events.json row (same venue/date) — not re-proposed",
            )
        elif venue_key in batch_venue_keys:
            withhold("duplicate_within_batch", "duplicate venue/date within this fetched batch")
        elif not codes:
            # Only a row that will actually be proposed claims the venue/date.
            # A withheld sibling (e.g. a "Ticket + Hotel Packages" listing that
            # Discovery returns first) must not shadow the real show listing.
            batch_venue_keys.add(venue_key)
    if instant and not codes:
        batch_instants.add(instant)

    return {
        "ticketmaster_discovery_event_id": event_id,
        "ticketmaster_event_id": storefront_event_id,
        "event_id": event_id,
        "event_name": event_name,
        "datetime_iso": datetime_iso,
        "timezone": timezone,
        "venue": venue_name,
        "city": city,
        "country": country,
        # The resolved storefront URL a downstream write-to-PR step would
        # publish (direct URL as-is, or the unwrapped affiliate destination).
        # Empty when the URL is missing/malformed — such rows are withheld.
        "ticketmaster_url": "" if seatgeek_url else resolved_url,
        # Set only when Ticketmaster's record names SeatGeek as the seller.
        "seatgeek_url": seatgeek_url,
        "raw_url_host": raw_url_host,
        "resolved_url_host": resolved_url_host,
        "url_resolution_status": url_resolution_status,
        "url_host": resolved_url_host,
        "url_host_allowed": resolved_url_host_allowed,
        "status_code": status_code or "(none)",
        # Set only for an offsale date with a future public on-sale; the page
        # shows it without a ticket button until then.
        "public_onsale_at": public_onsale_at,
        "presales": presale_windows(tm_event),
        "disposition": "withheld" if reasons else "proposed",
        "withheld_reasons": reasons,
        # Same order as withheld_reasons; stable across wording changes.
        "withheld_reason_codes": codes,
    }


# ─── Live Discovery lookup ───────────────────────────────────────────────────


class ThrottleRetry:
    """Bounded retry of HTTP 429 for one run. Pure apart from the injected sleep."""

    def __init__(self, delays=THROTTLE_RETRY_DELAYS_S, breaker_after=THROTTLE_BREAKER_AFTER, sleep=time.sleep):
        self.delays = tuple(delays)
        self.breaker_after = breaker_after
        self.sleep = sleep
        self.consecutive_exhausted = 0
        self.tripped = False
        self.retries = 0
        self.recovered = 0

    def call(self, fn):
        """fn() -> (data, error, status, quota_spent). Returns (data, error)."""
        data, error, status, quota_spent = fn()
        attempt = 0
        while status == 429 and not self.tripped and not quota_spent and attempt < len(self.delays):
            self.sleep(self.delays[attempt])
            attempt += 1
            self.retries += 1
            data, error, status, quota_spent = fn()
        if status == 429:
            if quota_spent:
                self.tripped = True
            elif attempt:
                self.consecutive_exhausted += 1
                if self.consecutive_exhausted >= self.breaker_after:
                    self.tripped = True
        elif data is not None:
            self.consecutive_exhausted = 0
            if attempt:
                self.recovered += 1
        return data, error


THROTTLE = ThrottleRetry()


def _fetch_discovery_page_once(api_key, base, attraction_id, timeout_ms, start, page):

    """One page of the upcoming-events query. Returns (data, error)."""
    query = urllib.parse.urlencode(
        {
            "apikey": api_key,
            "attractionId": attraction_id,
            "size": MAX_EVENTS_PER_PAGE,
            "page": page,
            "sort": "date,asc",
            "startDateTime": start,
        }
    )
    url = f"{base}/events.json?{query}"
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    try:
        with urllib.request.urlopen(request, timeout=timeout_ms / 1000) as response:
            return json.load(response), None, 200, False
    except urllib.error.HTTPError as exc:
        available = (exc.headers.get("Rate-Limit-Available") if exc.headers else None) or ""
        quota_spent = available.strip() == "0"
        return None, f"Discovery API returned HTTP {exc.code}", exc.code, quota_spent
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError) as exc:
        return None, f"Discovery API request failed: {exc}", None, False


def fetch_discovery_page(api_key, base, attraction_id, timeout_ms, start, page, throttle=None):
    """One page of the upcoming-events query. Returns (data, error)."""
    throttle = throttle or THROTTLE
    return throttle.call(
        lambda: _fetch_discovery_page_once(api_key, base, attraction_id, timeout_ms, start, page)
    )


def fetch_discovery_events(api_key, base, attraction_id, timeout_ms, fetch_page=None):
    """Upcoming-events query by attraction ID, following pages up to
    MAX_DISCOVERY_PAGES. A one-page fetch silently dropped the latest dates of
    any act with more than 100 listings (Trans-Siberian Orchestra's last
    December shows). A first-page failure fails the lookup; a later-page
    failure keeps what was fetched and says so in the warning."""
    fetch_page = fetch_page or fetch_discovery_page
    start = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    events = []
    total = 0
    for page in range(MAX_DISCOVERY_PAGES):
        data, error = fetch_page(api_key, base, attraction_id, timeout_ms, start, page)
        if data is None:
            if page == 0:
                return None, error
            return events, (
                f"Ticketmaster reports {total} upcoming events but only {len(events)} were fetched "
                f"(page {page + 1} failed: {error})."
            )
        page_events = ((data.get("_embedded") or {}).get("events")) or []
        events.extend(page_events)
        info = data.get("page") or {}
        total = info.get("totalElements") or len(events)
        total_pages = info.get("totalPages") or 1
        if not page_events or len(events) >= total or page + 1 >= total_pages:
            break
    warning = None
    if total > len(events):
        warning = (
            f"Ticketmaster reports {total} upcoming events but only {len(events)} were fetched "
            f"({MAX_DISCOVERY_PAGES}-page cap)."
        )
    return events, warning


# ─── Reporting ───────────────────────────────────────────────────────────────


def attraction_ids(entry):
    """The registry's verified attraction id, then any verified second billings."""
    return [entry["ticketmaster_attraction_id"], *(entry.get("ticketmaster_also_billed_as") or [])]


def build_artist_report(entry, artist, events_by_slug, allowed_hosts, api_key, base, timeout_ms,
                        tombstones_by_slug=None):
    slug = entry["slug"]
    tombstones_by_slug = tombstones_by_slug or {}
    tombstone = tombstones_by_slug.get(slug, {})
    tombstoned_event_ids = tombstone.get("ids", frozenset())
    tombstoned_venue_keys = tombstone.get("venue_keys", frozenset())
    ok, reasons = eligibility(entry, artist)
    report = {
        "artist_slug": slug,
        "eligible": ok,
        "eligibility_blockers": reasons,
        "attraction_id": entry.get("ticketmaster_attraction_id"),
        "ticketmaster_artist_url": entry.get("ticketmaster_artist_url"),
        "existing_events_in_repo": len(events_by_slug.get(slug, [])),
        "tombstones_in_repo": len(tombstoned_event_ids) + len(tombstoned_venue_keys),
        "live_lookup": "skipped",
        "recognised": 0,
        "proposed": 0,
        "withheld": 0,
        "withheld_reason_counts": {},
        "withheld_reason_code_counts": {},
        "warnings": [],
        "rows": [],
    }
    if not ok:
        return report
    if not api_key:
        report["warnings"].append(
            "TICKETMASTER_API_KEY not set; live Discovery lookup skipped (eligibility report only)."
        )
        return report

    # Ticketmaster files some of an act's tours under a second billing ("Slash
    # Feat. Myles Kennedy And The Conspirators"): every listed id is read, and
    # each date must still name the id it was found under.
    tm_events = []
    billed_under = {}
    for attraction_id in attraction_ids(entry):
        found, fetch_warning = fetch_discovery_events(api_key, base, attraction_id, timeout_ms)
        if found is None:
            report["live_lookup"] = "failed"
            report["warnings"].append(f"{fetch_warning} No files were written.")
            return report
        if fetch_warning:
            report["warnings"].append(fetch_warning)
        for tm_event in found:
            if tm_event.get("id") not in billed_under:
                billed_under[tm_event.get("id")] = attraction_id
                tm_events.append(tm_event)
    report["live_lookup"] = "ok"

    existing = events_by_slug.get(slug, [])
    existing_event_ids = set()
    for e in existing:
        # Index both id systems: rows created before the split-ID model carry
        # only ticketmaster_event_id (a storefront id or intl URL slug), and a
        # discovery id never equals a storefront id — indexing only one of
        # them let Discovery re-ingest events that were already in the file.
        for id_value in (e.get("ticketmaster_discovery_event_id"), e.get("ticketmaster_event_id")):
            id_value = (id_value or "").strip()
            if id_value:
                existing_event_ids.add(id_value.upper())
    existing_venue_keys = set()
    for e in existing:
        local_date = event_local_date(e.get("datetime_iso"), (e.get("timezone") or "").strip())
        key = venue_date_key(e.get("venue"), local_date)
        if key:
            existing_venue_keys.add(key)
    existing_start_instants = set()
    for e in existing:
        instant = start_instant_key(start_instant(e.get("datetime_iso"), (e.get("timezone") or "").strip()), e.get("city"))
        if instant:
            existing_start_instants.add(instant)
    # Every listing name this artist has on each venue-local date — already
    # published or in this fetch — so an add-on is recognised whichever of the
    # pair Discovery returns first.
    add_on_parent_keys = set()
    for e in existing:
        key = add_on_parent_key(
            event_local_date(e.get("datetime_iso"), (e.get("timezone") or "").strip()), e.get("city"), e.get("event_name")
        )
        if key:
            add_on_parent_keys.add(key)
    for tm_event in tm_events:
        start = (tm_event.get("dates") or {}).get("start") or {}
        fetched_date = (start.get("localDate") or "").strip() or event_local_date(
            parse_event_datetime(tm_event)[0], discovery_venue_timezone(tm_event)
        )
        venues = (tm_event.get("_embedded") or {}).get("venues") or [{}]
        fetched_city = ((venues[0].get("city") or {}).get("name") or "").strip()
        key = add_on_parent_key(fetched_date, fetched_city, tm_event.get("name"))
        if key:
            add_on_parent_keys.add(key)
    batch_venue_keys = set()
    batch_start_instants = set()
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    for tm_event in tm_events:
        row = classify_event(
            tm_event,
            attraction_id=billed_under[tm_event.get("id")],
            allowed_hosts=allowed_hosts,
            existing_event_ids=existing_event_ids,
            existing_venue_keys=existing_venue_keys,
            batch_venue_keys=batch_venue_keys,
            now_iso=now_iso,
            tombstoned_event_ids=tombstoned_event_ids,
            tombstoned_venue_keys=tombstoned_venue_keys,
            existing_start_instants=existing_start_instants,
            batch_start_instants=batch_start_instants,
            add_on_parent_keys=frozenset(add_on_parent_keys),
        )
        report["rows"].append(row)

    report["recognised"] = len(report["rows"])
    report["proposed"] = sum(1 for r in report["rows"] if r["disposition"] == "proposed")
    report["withheld"] = report["recognised"] - report["proposed"]
    for row in report["rows"]:
        for reason in row["withheld_reasons"]:
            report["withheld_reason_counts"][reason] = report["withheld_reason_counts"].get(reason, 0) + 1
        for code in row["withheld_reason_codes"]:
            report["withheld_reason_code_counts"][code] = report["withheld_reason_code_counts"].get(code, 0) + 1
    return report


def print_human_report(report):
    print(f"[{report['artist_slug']}] attraction_id={report['attraction_id']}")
    print(f"  existing events in events.json: {report['existing_events_in_repo']}")
    if report.get("tombstones_in_repo"):
        print(f"  tombstoned (owner-deleted) keys guarded: {report['tombstones_in_repo']}")
    if not report["eligible"]:
        print("  NOT ELIGIBLE for sync:")
        for reason in report["eligibility_blockers"]:
            print(f"    blocked: {reason}")
        print()
        return
    print(f"  live lookup: {report['live_lookup']}")
    for warning in report["warnings"]:
        print(f"  NOTE: {warning}")
    if report["live_lookup"] != "ok":
        print()
        return
    print(
        f"  recognised: {report['recognised']}  proposed: {report['proposed']}  withheld: {report['withheld']}"
    )
    if report["withheld_reason_code_counts"]:
        print("  withheld reasons:")
        for code, count in sorted(report["withheld_reason_code_counts"].items(), key=lambda kv: (-kv[1], kv[0])):
            print(f"    {count}x [{code}] {WITHHOLD_REASON_CODES.get(code, code)}")
    for row in report["rows"]:
        marker = "PROPOSE " if row["disposition"] == "proposed" else "WITHHOLD"
        print(
            f"  {marker} {row['event_id'] or '(no id)'}  {row['datetime_iso'] or '(no date)'}  "
            f"{row['event_name'] or '(no name)'}"
        )
        print(
            f"           venue: {row['venue'] or '(missing)'} — {row['city'] or '(missing)'}, "
            f"{row['country'] or '(missing)'}  status: {row['status_code']}"
        )
        print(
            f"           raw url host: {row['raw_url_host'] or '(missing)'}  "
            f"resolved url host: {row['resolved_url_host'] or '(missing)'}  "
            f"resolution: {row['url_resolution_status']}"
        )
        print(
            f"           resolved allowlisted: {'yes' if row['url_host_allowed'] else 'NO'}  "
            f"storefront id: {row['ticketmaster_event_id'] or '(missing)'}  "
            f"discovery id: {row['ticketmaster_discovery_event_id'] or '(missing)'}"
        )
        for code, reason in zip(row["withheld_reason_codes"], row["withheld_reasons"]):
            print(f"           withheld [{code}]: {reason}")
    print()


# ─── Self-test (offline; guards the dry-run-only contract) ──────────────────


def self_test():
    allowed_hosts = ticketmaster_allowed_hosts(OUT_JS_PATH.read_text(encoding="utf-8"))
    failures = []

    def check(name, condition):
        print(("PASS" if condition else "FAIL") + f": {name}")
        if not condition:
            failures.append(name)

    check("out.js Ticketmaster allowlist parses", bool(allowed_hosts) and "ticketmaster.com" in allowed_hosts)
    check("subdomain of allowlisted host passes", host_allowed("www.ticketmaster.com", ["ticketmaster.com"]))
    check("non-allowlisted host fails", not host_allowed("www.ticketmaster.com.mx", ["ticketmaster.com"]))
    check(
        "affiliate host ticketmaster.evyy.net is blocked (subdomain of evyy.net, not ticketmaster.com)",
        not host_allowed("ticketmaster.evyy.net", allowed_hosts),
    )
    check(
        "deceptive host containing 'ticketmaster' is blocked",
        not host_allowed("ticketmaster.evil.example", allowed_hosts),
    )

    french = "https://www.ticketmaster.fr/fr/manifestation/u2-billet/idmanif/677347"
    for name, url, expected in (
        ("French dated page uses its own date id", french + "/idseance/4451258", "4451258"),
        ("French show page uses the show id", french, "677347"),
        ("French price-tier page uses the show id", french + "/idtier/18864121", "677347"),
        ("French page without an id is rejected", "https://www.ticketmaster.fr/fr/manifestation/u2-billet", ""),
        ("French path shape on another storefront is not an id", french.replace("ticketmaster.fr", "ticketmaster.com"), ""),
    ):
        check(name, storefront_event_id_from_url(urllib.parse.urlparse(url)) == expected)
    check("French storefront is allowlisted", host_allowed("www.ticketmaster.fr", allowed_hosts))

    def make_event(**overrides):
        event = {
            "id": "VV001",
            "name": "RAYE",
            "url": "https://www.ticketmaster.com/raye-london-06-01-2027/event/VV001",
            "dates": {"start": {"dateTime": "2027-06-01T19:00:00Z"}, "status": {"code": "onsale"}},
            "_embedded": {
                "venues": [
                    {
                        "name": "The O2",
                        "city": {"name": "London"},
                        "country": {"name": "United Kingdom"},
                    }
                ],
                "attractions": [{"id": "K8vZ917Kvt7"}],
            },
        }
        event.update(overrides)
        return event

    def classify(event, batch=None, existing_ids=None, existing_keys=None,
                 tomb_ids=None, tomb_keys=None):
        return classify_event(
            event,
            attraction_id="K8vZ917Kvt7",
            allowed_hosts=allowed_hosts,
            existing_event_ids=existing_ids or set(),
            existing_venue_keys=existing_keys or set(),
            batch_venue_keys=batch if batch is not None else set(),
            now_iso="2026-06-10T00:00:00Z",
            tombstoned_event_ids=frozenset(tomb_ids or ()),
            tombstoned_venue_keys=frozenset(tomb_keys or ()),
        )

    check("clean future event is proposed", classify(make_event())["disposition"] == "proposed")
    check(
        "past event withheld",
        "past event" in classify(make_event(dates={"start": {"dateTime": "2025-01-01T19:00:00Z"},
                                                   "status": {"code": "onsale"}}))["withheld_reasons"],
    )
    check(
        "cancelled status withheld",
        any("not onsale" in r for r in classify(
            make_event(dates={"start": {"dateTime": "2027-06-01T19:00:00Z"}, "status": {"code": "cancelled"}})
        )["withheld_reasons"]),
    )
    check(
        "date-only datetime withheld",
        any("date-only" in r for r in classify(
            make_event(dates={"start": {"localDate": "2027-06-01"}, "status": {"code": "onsale"}})
        )["withheld_reasons"]),
    )
    no_venue = make_event()
    no_venue["_embedded"]["venues"] = [{"city": {"name": "London"}, "country": {"name": "United Kingdom"}}]
    check("missing venue withheld", "missing venue" in classify(no_venue)["withheld_reasons"])
    no_city = make_event()
    no_city["_embedded"]["venues"] = [{"name": "The O2", "country": {"name": "United Kingdom"}}]
    check("missing city withheld", "missing city" in classify(no_city)["withheld_reasons"])
    check(
        "non-allowlisted host withheld",
        any("not in the out.js" in r for r in classify(
            make_event(url="https://www.ticketmaster.com.ar/raye/event/VV001")
        )["withheld_reasons"]),
    )
    wrapped_ok = classify(
        make_event(url="https://ticketmaster.evyy.net/c/1/2/3?u=https%3A%2F%2Fwww.ticketmaster.com%2Fevent%2FVV001")
    )
    check(
        "affiliate-wrapped ticketmaster.evyy.net event url is proposed only after safe unwrap",
        wrapped_ok["disposition"] == "proposed"
        and wrapped_ok["raw_url_host"] == "ticketmaster.evyy.net"
        and wrapped_ok["resolved_url_host"] == "www.ticketmaster.com"
        and wrapped_ok["url_resolution_status"] == "wrapper_resolved"
        and wrapped_ok["ticketmaster_event_id"] == "VV001",
    )
    # International storefronts put the identifying id in the LAST path segment:
    # /event/<event-name-slug>/<numeric-id>. Taking the segment after /event/
    # gave every date on a tour the same id (9 Gracie Abrams + 6 Niall Horan
    # rows collided), and showIdentity/mergeShows then collapsed them into one
    # show. Regression 2026-07-30.
    def _sid(u):
        return storefront_event_id_from_url(urllib.parse.urlparse(u))

    check(
        "north american /<slug>/event/<ID> keeps the segment after /event/",
        _sid("https://www.ticketmaster.com/jayz-30-bronx-07-10-2026/event/1D006473D78CFDB8") == "1D006473D78CFDB8",
    )
    check(
        "international /event/<slug>/<numeric-id> uses the trailing number",
        _sid("https://www.ticketmaster.nl/event/niall-horan-dinner-party-live-on-tour-tickets/17511398") == "17511398",
    )
    check(
        "two dates sharing an international slug get distinct ids",
        _sid("https://www.ticketmaster.be/event/gracie-abrams-the-look-at-my-life-tour-tickets/656488658")
        != _sid("https://www.ticketmaster.be/event/gracie-abrams-the-look-at-my-life-tour-tickets/574814255"),
    )
    check(
        "short-form /event/<ID> with no trailing segment is unchanged",
        _sid("https://www.ticketmaster.com/event/1D006473D78CFDB8") == "1D006473D78CFDB8",
    )
    check(
        "a trailing NON-numeric segment never displaces the id",
        _sid("https://www.ticketmaster.com/event/1D006473D78CFDB8/tickets") == "1D006473D78CFDB8",
    )
    check(
        "affiliate wrapper with no u= destination withheld",
        any("no u=" in r for r in classify(
            make_event(url="https://ticketmaster.evyy.net/c/1/2/3")
        )["withheld_reasons"]),
    )
    check(
        "affiliate wrapper with non-HTTPS destination withheld",
        any("not HTTPS" in r for r in classify(
            make_event(url="https://ticketmaster.evyy.net/c/1/2/3?u=http%3A%2F%2Fwww.ticketmaster.com%2Fevent%2FVV001")
        )["withheld_reasons"]),
    )
    check(
        "affiliate wrapper with non-allowlisted destination withheld",
        any("not in the out.js" in r for r in classify(
            make_event(url="https://ticketmaster.evyy.net/c/1/2/3?u=https%3A%2F%2Fwww.ticketmaster.com.ar%2Fevent%2FVV001")
        )["withheld_reasons"]),
    )
    check(
        "deceptive unwrapped destination withheld",
        any("not in the out.js" in r for r in classify(
            make_event(url="https://ticketmaster.evyy.net/c/1/2/3?u=https%3A%2F%2Fwww.ticketmaster.com.evil.example%2Fevent%2FVV001")
        )["withheld_reasons"]),
    )
    check(
        "travel package withheld",
        any("travel/upsell" in r for r in classify(
            make_event(name="RAYE Hotel + Ticket Travel Package")
        )["withheld_reasons"]),
    )
    loge_venue = make_event()
    loge_venue["_embedded"]["venues"] = [
        {"name": "AFAS Live Loge", "city": {"name": "Amsterdam"}, "country": {"name": "Netherlands"}}
    ]
    check(
        "premium-seats upsell withheld (name and loge venue)",
        any("travel/upsell" in r for r in classify(
            make_event(name="RAYE | Premium Seats")
        )["withheld_reasons"])
        and any("travel/upsell" in r for r in classify(loge_venue)["withheld_reasons"]),
    )
    premium_area_venue = make_event()
    premium_area_venue["_embedded"]["venues"] = [
        {"name": "Logement Hall", "city": {"name": "Amsterdam"}, "country": {"name": "Netherlands"}}
    ]
    check(
        "plain concert is not withheld as a premium-seats upsell",
        not any("travel/upsell" in r for r in classify(make_event(name="RAYE: Premium Tour"))["withheld_reasons"])
        and not any("travel/upsell" in r for r in classify(premium_area_venue)["withheld_reasons"]),
    )
    wrong_attraction = make_event()
    wrong_attraction["_embedded"]["attractions"] = [{"id": "K8vZsomeoneelse"}]
    check(
        "mismatched attraction identity withheld",
        any("weak/mismatched" in r for r in classify(wrong_attraction)["withheld_reasons"]),
    )
    support_act = make_event()
    support_act["_embedded"]["attractions"] = [{"id": "K8vZheadliner"}, {"id": "K8vZ917Kvt7"}]
    check(
        "support-act / lineup appearance withheld",
        any("not the event's primary attraction" in r for r in classify(support_act)["withheld_reasons"]),
    )
    bst = make_event(name="American Express Presents BST Hyde Park - RAYE")
    bst["_embedded"]["attractions"] = [
        {"id": "K8vZ9178W-7", "name": "American Express Presents BST Hyde Park"},
        {"id": "K8vZ917Kvt7", "name": "RAYE"},
    ]
    check(
        "named headliner show '<brand> - <artist>' is not withheld as a support act",
        "not_primary_attraction" not in classify(bst)["withheld_reason_codes"],
    )
    bst_other_title = make_event(name="BST Hyde Park 2027 Saturday")
    bst_other_title["_embedded"]["attractions"] = bst["_embedded"]["attractions"]
    check(
        "festival brand first with a different title stays withheld",
        "not_primary_attraction" in classify(bst_other_title)["withheld_reason_codes"],
    )
    bst_three = make_event(name="American Express Presents BST Hyde Park - RAYE")
    bst_three["_embedded"]["attractions"] = bst["_embedded"]["attractions"] + [{"id": "K8vZsupport", "name": "Guest"}]
    check(
        "three attractions stay withheld even with a matching title",
        "not_primary_attraction" in classify(bst_three)["withheld_reason_codes"],
    )
    check(
        "duplicate of existing events.json Discovery id withheld",
        any("same ticketmaster event id" in r for r in classify(
            make_event(), existing_ids={"VV001"}
        )["withheld_reasons"]),
    )
    check(
        "duplicate of existing legacy storefront id withheld (pre-split-ID row)",
        any("same ticketmaster event id" in r for r in classify(
            make_event(
                id="VVNEW",
                url="https://www.ticketmaster.com/raye-london-06-01-2027/event/LEGACY123",
            ),
            existing_ids={"LEGACY123"},
        )["withheld_reasons"]),
    )
    check(
        "duplicate existing venue/date withheld",
        any("same venue/date" in r for r in classify(
            make_event(id="VV002"), existing_keys={"the o2|2027-06-01"}
        )["withheld_reasons"]),
    )
    check(
        "venue/date duplicate caught despite city naming variance",
        any("same venue/date" in r for r in classify(
            make_event(
                id="VV004",
                _embedded={
                    "venues": [
                        {
                            "name": "The  O2",
                            "city": {"name": "Greenwich"},
                            "country": {"name": "United Kingdom"},
                        }
                    ],
                    "attractions": [{"id": "K8vZ917Kvt7"}],
                },
            ),
            existing_keys={"the o2|2027-06-01"},
        )["withheld_reasons"]),
    )
    batch = set()
    classify(make_event(), batch=batch)
    check(
        "duplicate within batch withheld",
        any("within this fetched batch" in r for r in classify(make_event(id="VV003"), batch=batch)["withheld_reasons"]),
    )
    check(
        "tombstoned (owner-deleted) event id withheld — not re-proposed",
        any("tombstoned" in r and "same ticketmaster event id" in r
            for r in classify(make_event(), tomb_ids={"VV001"})["withheld_reasons"]),
    )
    check(
        "tombstoned (owner-deleted) venue/date withheld — not re-proposed",
        any("tombstoned" in r and "same venue/date" in r
            for r in classify(make_event(id="VV005"), tomb_keys={"the o2|2027-06-01"})["withheld_reasons"]),
    )
    check(
        "unrelated tombstone does not over-withhold a clean event",
        classify(make_event(), tomb_ids={"OTHER999"}, tomb_keys={"somewhere else|2099-01-01"})["disposition"] == "proposed",
    )
    parsed = parse_tombstones({"deleted_events": [
        {"artist_slug": "raye", "ticketmaster_discovery_event_id": "vv001",
         "venue": "The  O2", "local_date": "2027-06-01"},
        {"artist_slug": "raye", "ticketmaster_event_id": "LEGACY123"},
        {"no_slug": True},
    ]})
    check(
        "parse_tombstones indexes ids uppercased and normalizes venue/date keys",
        parsed.get("raye", {}).get("ids") == frozenset({"VV001", "LEGACY123"})
        and parsed.get("raye", {}).get("venue_keys") == frozenset({"the o2|2027-06-01"}),
    )
    check(
        "parse_tombstones ignores entries without an artist_slug",
        list(parsed.keys()) == ["raye"],
    )
    malformed = parse_tombstones({"deleted_events": [
        {"artist_slug": 123, "ticketmaster_event_id": "SHOULDSKIP"},
        {"artist_slug": "raye", "ticketmaster_discovery_event_id": 999,
         "venue": "The O2", "local_date": "2027-06-01"},
    ]})
    check(
        "parse_tombstones skips a non-string artist_slug without crashing (fail-open)",
        list(malformed.keys()) == ["raye"],
    )
    check(
        "parse_tombstones ignores a non-string id field (no crash, no bogus match)",
        malformed["raye"]["ids"] == frozenset()
        and malformed["raye"]["venue_keys"] == frozenset({"the o2|2027-06-01"}),
    )
    check(
        "parse_tombstones tolerates a non-dict top-level registry (fail-open)",
        parse_tombstones([{"artist_slug": "raye"}]) == {} and parse_tombstones("nope") == {},
    )
    check(
        "load_tombstones fails open (empty dict) on a missing registry file",
        load_tombstones(ROOT / "data" / "does-not-exist-deleted-events.json") == {},
    )
    check(
        "event_local_date converts UTC datetime to venue-local date",
        event_local_date("2026-08-04T02:00:00Z", "America/Chicago") == "2026-08-03",
    )
    check(
        "event_local_date keeps naive legacy datetime date as-is",
        event_local_date("2026-07-17T20:45:00", "Europe/Rome") == "2026-07-17",
    )
    check(
        "event_local_date falls back to UTC date without a timezone",
        event_local_date("2026-08-04T02:00:00Z", "") == "2026-08-04",
    )

    # Venue timezone: read exactly, from either place Discovery states it,
    # never inferred and never silently dropped.
    check(
        "venue timezone read from dates.timezone",
        discovery_venue_timezone({"dates": {"timezone": "America/New_York"}}) == "America/New_York",
    )
    check(
        "venue timezone falls back to dates.start.timeZone",
        discovery_venue_timezone({"dates": {"start": {"timeZone": "Europe/Madrid"}}}) == "Europe/Madrid",
    )
    check(
        "dates.timezone wins when both are present",
        discovery_venue_timezone(
            {"dates": {"timezone": "America/New_York", "start": {"timeZone": "Europe/Madrid"}}}
        )
        == "America/New_York",
    )
    check(
        "a non-IANA timezone value is rejected, not stored",
        discovery_venue_timezone({"dates": {"timezone": "EST"}}) == "",
    )
    check(
        "an absent timezone yields an empty string, never a guess",
        discovery_venue_timezone({"dates": {"start": {"localDate": "2026-08-04"}}}) == "",
    )
    check(
        "venue timezone falls back to the single embedded venue record",
        discovery_venue_timezone(
            {"dates": {}, "_embedded": {"venues": [{"timezone": "America/New_York"}]}}
        )
        == "America/New_York",
    )
    check(
        "a venue timezone is ignored when more than one venue is embedded",
        discovery_venue_timezone(
            {"dates": {}, "_embedded": {"venues": [{"timezone": "America/New_York"}, {"timezone": "America/Chicago"}]}}
        )
        == "",
    )
    check(
        "a candidate row carries the Discovery venue timezone verbatim",
        classify_event(
            {
                "id": "Z1",
                "name": "OK Artist",
                "url": "https://www.ticketmaster.com/ok-artist-london/event/Z1",
                "dates": {
                    "start": {"dateTime": "2027-07-09T19:00:00Z", "localDate": "2027-07-09"},
                    "timezone": "Europe/London",
                    "status": {"code": "onsale"},
                },
                "_embedded": {"venues": [{"name": "The O2", "city": {"name": "London"}, "country": {"name": "United Kingdom"}}]},
            },
            attraction_id="K1",
            allowed_hosts={"ticketmaster.com"},
            existing_event_ids=set(),
            existing_venue_keys=set(),
            batch_venue_keys=set(),
            now_iso="2026-08-08T00:00:00Z",
        )["timezone"]
        == "Europe/London",
    )

    # ── Machine-readable withhold reason codes ──────────────────────────────
    # The codes are the observability contract downstream artifacts count and
    # trend on, so they are checked two ways: the catalogue must match the real
    # call sites exactly, and each rule must emit its own code.
    source = Path(__file__).read_text(encoding="utf-8")
    emitted_codes = set(re.findall(r"""withhold\(\s*\n?\s*["']([a-z0-9_]+)["']""", source))
    check(
        "every declared reason code is emitted by a real withhold call site",
        set(WITHHOLD_REASON_CODES) - emitted_codes == set(),
    )
    check(
        "every emitted reason code is declared in the catalogue",
        emitted_codes - set(WITHHOLD_REASON_CODES) == set(),
    )

    def codes_for(event, **kwargs):
        return classify(event, **kwargs)["withheld_reason_codes"]

    check("a proposed row carries no reason codes", codes_for(make_event()) == [])
    check(
        "codes and human reasons stay index-aligned",
        (lambda r: len(r["withheld_reason_codes"]) == len(r["withheld_reasons"]) and len(r["withheld_reasons"]) >= 2)(
            classify(make_event(url="https://www.ticketmaster.com.ar/raye/event/VV001",
                                dates={"start": {"dateTime": "2027-06-01T19:00:00Z"},
                                       "status": {"code": "cancelled"}}))
        ),
    )
    check("past event emits past_event", "past_event" in codes_for(
        make_event(dates={"start": {"dateTime": "2025-01-01T19:00:00Z"}, "status": {"code": "onsale"}})))
    check("cancelled status emits status_not_onsale", "status_not_onsale" in codes_for(
        make_event(dates={"start": {"dateTime": "2027-06-01T19:00:00Z"}, "status": {"code": "cancelled"}})))
    offsale = {"start": {"dateTime": "2027-06-01T19:00:00Z"}, "status": {"code": "offsale"}}
    check("offsale with a future public on-sale is proposable", "status_not_onsale" not in codes_for(
        make_event(dates=offsale, sales={"public": {"startDateTime": "2026-07-01T09:00:00Z"}})))
    check("offsale with no public on-sale stays withheld", "status_not_onsale" in codes_for(make_event(dates=offsale)))
    tba_sale = {"public": {"startTBA": True}, "presales": [
        {"name": "Fan Club Presale", "startDateTime": "2026-07-01T13:00:00Z", "endDateTime": "2026-07-03T03:00:00Z"}]}
    presale_only = classify(make_event(dates=offsale, sales=tba_sale))
    check("offsale with a presale ahead and its public time to be announced is proposed as TBA",
          presale_only["disposition"] == "proposed" and presale_only["public_onsale_at"] == PUBLIC_ONSALE_TBA)
    check("offsale whose only presale has passed stays withheld", "status_not_onsale" in codes_for(
        make_event(dates=offsale, sales={"presales": [{"name": "P", "startDateTime": "2026-01-01T13:00:00Z"}]})))
    sg_url = "https://seatgeek.com/u2-tickets/arlington-texas-at-t-stadium-2027-09-27-7-30-pm/concert/18744739"
    wrap = lambda url: "https://ticketmaster.evyy.net/c/1/2/3?u=" + urllib.parse.quote(url, safe="") + "&utm_medium=affiliate"
    for label, url in (
        ("direct", sg_url), ("wrapped", wrap(sg_url)),
        ("email-security wrapped", wrap(f"https://urldefense.com/v3/__{sg_url}__;!!Ge!pD$")),
        ("email-security wrapped, single slash", wrap(f"https://urldefense.com/v3/__{sg_url.replace('//', '/', 1)}__;!!Ge!pD$")),
        ("with a query", sg_url + "?aid=1#x"),
    ):
        sg_row = classify(make_event(url=url))
        check(f"a show Ticketmaster sends to SeatGeek ({label}) is proposed with the clean SeatGeek link and no Ticketmaster link",
              sg_row["disposition"] == "proposed" and sg_row["seatgeek_url"] == sg_url and sg_row["ticketmaster_url"] == "")
    for url in ("https://seatgeek.com/u2-tickets", "http://seatgeek.com/x/concert/1", "https://seatgeek.com.evil.test/x/concert/1",
                f"https://urldefense.com/v3/__https://evil.test/x/concert/1__;!!Ge!pD$"):
        check(f"'{url}' is not taken as a SeatGeek seller link",
              classify(make_event(url=url))["disposition"] == "withheld" and classify(make_event(url=url))["seatgeek_url"] == "")
    check("a normal Ticketmaster row carries no SeatGeek link", classify(make_event())["seatgeek_url"] == "")
    check("picnic add-on that doesn't include a ticket is withheld", "travel_package_listing" in codes_for(
        make_event(name="Fine Foods Picnics-Doesn't Include Event Ticket- RAYE")))
    check("offsale whose public on-sale already passed stays withheld", "status_not_onsale" in codes_for(
        make_event(dates=offsale, sales={"public": {"startDateTime": "2026-01-01T09:00:00Z"}})))
    check("a far-off rescheduled placeholder date stays withheld", rescheduled_too_far("2029-05-22T19:00:00Z", "2026-10-09T00:00:00Z"))
    check("a rescheduled date within the window is not a placeholder", not rescheduled_too_far("2027-06-01T19:00:00Z", "2026-10-09T00:00:00Z"))
    check("rescheduled status is proposable", "status_not_onsale" not in codes_for(
        make_event(dates={"start": {"dateTime": "2027-06-01T19:00:00Z"}, "status": {"code": "rescheduled"}})))
    check("postponed stays withheld even with a future public on-sale", "status_not_onsale" in codes_for(
        make_event(dates={**offsale, "status": {"code": "postponed"}}, sales={"public": {"startDateTime": "2026-07-01T09:00:00Z"}})))
    check("pending public on-sale is carried verbatim", pending_public_onsale(
        {"sales": {"public": {"startDateTime": "2026-07-01T09:00:00Z"}}}, "offsale", "2026-06-10T00:00:00Z") == "2026-07-01T09:00:00Z")
    check("a second billing is read after the main attraction id",
          attraction_ids({"ticketmaster_attraction_id": "K1", "ticketmaster_also_billed_as": ["K2"]}) == ["K1", "K2"]
          and attraction_ids({"ticketmaster_attraction_id": "K1"}) == ["K1"])
    presale_row = classify(make_event(sales={"presales": [
        {"name": "Artist Presale", "startDateTime": "2026-06-20T14:00:00Z", "endDateTime": "2026-06-21T03:00:00Z",
         "description": "Use code SECRET", "url": "https://example.com/p"}, "junk"]}))
    check("presale windows carry name, start and end only", presale_row["presales"] == [
        {"name": "Artist Presale", "start": "2026-06-20T14:00:00Z", "end": "2026-06-21T03:00:00Z"}])
    check("a listing without presales carries none", classify(make_event())["presales"] == [])
    check("date-only listing emits date_only_datetime", "date_only_datetime" in codes_for(
        make_event(dates={"start": {"localDate": "2027-06-01"}, "status": {"code": "onsale"}})))
    check("missing venue emits missing_venue", "missing_venue" in codes_for(no_venue))
    check("missing city emits missing_city", "missing_city" in codes_for(no_city))
    check("non-allowlisted host emits host_not_allowlisted", "host_not_allowlisted" in codes_for(
        make_event(url="https://www.ticketmaster.com.ar/raye/event/VV001")))
    check("travel package emits travel_package_listing", "travel_package_listing" in codes_for(
        make_event(name="RAYE Hotel + Ticket Travel Package")))
    check("premium-seats listing emits travel_package_listing", "travel_package_listing" in codes_for(
        make_event(name="Passenger | Premium Seats")))
    check("loge venue emits travel_package_listing", "travel_package_listing" in codes_for(loge_venue))
    for box_name in ("Teddy Swims - The UGLY Tour | Box-Seat", "SABATON: The Legendary Tour Part 2 | Logen-Seat",
                     "Don Omar | Box seat in the Ticketmaster Suite"):
        check(f"box-seat listing '{box_name}' emits travel_package_listing",
              "travel_package_listing" in codes_for(make_event(name=box_name)))
    check("'Box Seat' outside a name segment is not withheld",
          "travel_package_listing" not in codes_for(make_event(name="Box Seat Records Showcase")))
    for upgrade_name in ("Charli xcx | Vinyl Room Upgrade (TICKET NOT INCLUDED)",
                         "Latto VIP Upgrade (Event Ticket Not Included)"):
        check(f"ticket-not-included listing '{upgrade_name}' emits travel_package_listing",
              "travel_package_listing" in codes_for(make_event(name=upgrade_name)))
    for premium_name in ("Venue Premium - Rod Stewart - The Final Encore", "Fontaines D.C. - Venue Premium Tickets",
                         "Rod Stewart - Premium Priced Seats", "Rod Stewart - Premium Priced Seating",
                         "Five Finger Death Punch | Premium Suite Ticket",
                         "Five Finger Death Punch | PREMIUM SUITE TICKETS",
                         "Charli xcx | Vinyl Room Upgrade (TICKET NOT INCLUDED)"):
        check(f"premium-tier listing '{premium_name}' emits travel_package_listing",
              "travel_package_listing" in codes_for(make_event(name=premium_name)))
    check("a tour or venue merely called Premium is not withheld",
          "travel_package_listing" not in codes_for(make_event(name="RAYE: Premium Tour"))
          and "travel_package_listing" not in codes_for(make_event(name="Rod Stewart - Live at Premium Arena"))
          and "travel_package_listing" not in codes_for(make_event(name="Premium Suite Tour")))
    check("plain concert at an ordinary venue emits no travel_package_listing",
          "travel_package_listing" not in codes_for(make_event(name="RAYE: This Tour May Contain New Music")))
    for listening_name in ("Chris Brown & Usher Listening Experience", "RAYE Listening Party", "RAYE: Listening Session"):
        check(f"listening event '{listening_name}' is withheld",
              "listening_event" in codes_for(make_event(name=listening_name)))
    check("ordinary concert title is not a listening event",
          "listening_event" not in codes_for(make_event(name="RAYE: This Tour May Contain New Music")))
    check("mismatched attraction emits attraction_identity_mismatch",
          "attraction_identity_mismatch" in codes_for(wrong_attraction))
    check("support-act appearance emits not_primary_attraction",
          "not_primary_attraction" in codes_for(support_act))
    check("existing-id duplicate emits duplicate_existing_event_id",
          "duplicate_existing_event_id" in codes_for(make_event(), existing_ids={"VV001"}))
    check("existing venue/date duplicate emits duplicate_existing_venue_date",
          "duplicate_existing_venue_date" in codes_for(make_event(id="VV002"), existing_keys={"the o2|2027-06-01"}))
    batch_codes = set()
    classify(make_event(), batch=batch_codes)
    check("in-batch duplicate emits duplicate_within_batch",
          "duplicate_within_batch" in codes_for(make_event(id="VV003"), batch=batch_codes))
    package_first = set()
    classify(make_event(id="VV006", name="RAYE | Ticket + Hotel Packages"), batch=package_first)
    check("withheld package listing does not shadow the real listing at the same venue/date",
          classify(make_event(id="VV007"), batch=package_first)["disposition"] == "proposed")
    check("tombstoned id emits tombstoned_event_id",
          "tombstoned_event_id" in codes_for(make_event(), tomb_ids={"VV001"}))
    check("tombstoned venue/date emits tombstoned_venue_date",
          "tombstoned_venue_date" in codes_for(make_event(id="VV005"), tomb_keys={"the o2|2027-06-01"}))
    # One show, two Discovery records: a storefront listing and a Discovery-only
    # copy with a different venue name. The exact start instant catches it.
    def classify_with(event, **kwargs):
        return classify_event(
            event, attraction_id="K8vZ917Kvt7", allowed_hosts=allowed_hosts,
            existing_event_ids=kwargs.pop("existing_ids", set()), existing_venue_keys=kwargs.pop("existing_keys", set()),
            batch_venue_keys=kwargs.pop("batch", set()), now_iso="2026-06-10T00:00:00Z", **kwargs,
        )["withheld_reason_codes"]

    renamed_venue = make_event(id="VV010")
    renamed_venue["_embedded"]["venues"][0]["name"] = "O2 Arena London"
    check("same instant as an existing row (other venue name, other id) emits duplicate_start_instant",
          classify_with(renamed_venue, existing_start_instants={"2027-06-01T19:00:00Z|london"}) == ["duplicate_start_instant"])
    check("a different start instant is not a duplicate",
          classify_with(renamed_venue, existing_start_instants={"2027-06-02T19:00:00Z|london"}) == [])
    check("the same instant in another city is another show (two touring companies)",
          classify_with(renamed_venue, existing_start_instants={"2027-06-01T19:00:00Z|manchester"}) == [])
    check("one city spelt two ways is one city",
          start_instant_key("T", "Ft. Lauderdale") == start_instant_key("T", "Fort Lauderdale")
          and start_instant_key("T", "Saint Louis") == start_instant_key("T", "St. Louis")
          and start_instant_key("T", "Fort Worth") != start_instant_key("T", "Fort Lauderdale"))
    instants = set()
    classify_with(make_event(), batch_start_instants=instants)
    check("in-batch same instant under another venue name emits duplicate_start_instant",
          classify_with(renamed_venue, batch_start_instants=instants) == ["duplicate_start_instant"])
    check("a re-seen existing row is counted once, as its id duplicate",
          classify_with(make_event(), existing_ids={"VV001"}, existing_start_instants={"2027-06-01T19:00:00Z|london"})
          == ["duplicate_existing_event_id"])
    check("start_instant converts a naive venue-local time with its timezone",
          start_instant("2026-10-03T20:30:00", "Europe/Madrid") == "2026-10-03T18:30:00Z")
    check("start_instant refuses a naive time without a timezone", start_instant("2026-10-03T20:30:00") == "")
    check("start_instant normalises an offset", start_instant("2026-10-03T20:30:00+02:00") == "2026-10-03T18:30:00Z")

    # An add-on product named "<the show's name> | <product>" on the same date.
    parents = {add_on_parent_key("2027-06-01", "London", "RAYE: The Tour")}
    add_on = make_event(id="VV011", name="RAYE: The Tour | Premium Bistronomy Experience")
    add_on["_embedded"]["venues"][0]["name"] = "Legacy Lounge (The O2)"
    check("add-on named after a same-date listing emits add_on_listing",
          classify_with(add_on, add_on_parent_keys=parents) == ["add_on_listing"])
    check("the show itself is not an add-on",
          classify_with(make_event(id="VV012", name="RAYE: The Tour"), add_on_parent_keys=parents) == [])
    check("an add-on-shaped name on another date is not withheld",
          classify_with(add_on, add_on_parent_keys={add_on_parent_key("2027-06-02", "London", "RAYE: The Tour")}) == [])
    check("an add-on-shaped name in another city on that date is another show, not an add-on",
          classify_with(add_on, add_on_parent_keys={add_on_parent_key("2027-06-01", "Manchester", "RAYE: The Tour")}) == [])
    check("a tour name containing '|' is not an add-on of an unrelated listing",
          add_on_parent("Foy Vance World Tour | 2026 & 2027", "2027-06-01", "London", parents) == "")

    # The real registry: every tombstoned Ticketmaster id stays guarded, so a
    # removed duplicate or add-on cannot be re-proposed as a new event.
    real_registry = load_json(TOMBSTONES_PATH)
    real_tombstones = parse_tombstones(real_registry)
    unguarded = [
        entry.get("id") or entry.get("ticketmaster_event_id")
        for entry in real_registry.get("deleted_events", [])
        for id_value in (entry.get("ticketmaster_discovery_event_id"), entry.get("ticketmaster_event_id"))
        if isinstance(id_value, str) and id_value.strip()
        and id_value.strip().upper() not in real_tombstones.get(entry.get("artist_slug"), {}).get("ids", frozenset())
    ]
    check(f"real tombstone registry guards every tombstoned Ticketmaster id ({len(real_registry.get('deleted_events', []))} entries)",
          unguarded == [])

    check("affiliate wrapper without a destination emits wrapper_missing_destination",
          "wrapper_missing_destination" in codes_for(make_event(url="https://ticketmaster.evyy.net/c/1/2/3")))
    check("non-HTTPS destination emits url_not_https", "url_not_https" in codes_for(
        make_event(url="https://ticketmaster.evyy.net/c/1/2/3?u=http%3A%2F%2Fwww.ticketmaster.com%2Fevent%2FVV001")))

    # Dry-run-only contract: the script source must expose no write path.
    check(
        "no file opened for writing anywhere in the script",
        not re.search(r"""open\([^)\n]*["'][wax]b?["']""", source),
    )
    check(
        "no json.dump-to-file call (json.dumps to stdout only)",
        not re.search(r"json\.dump\(", source.replace("json.dumps(", "")),
    )
    check(
        "no --write or --apply flag is defined",
        not re.search(r"""add_argument\(\s*["']--(write|apply)""", source),
    )
    check("refuses to run without --dry-run (exit 2 guard present)", "sys.exit(2)" in source)

    def paged(total, fail_at=None):
        calls = []

        def fetch_page(api_key, base, attraction_id, timeout_ms, start, page):
            calls.append(page)
            if page == fail_at:
                return None, "Discovery API returned HTTP 429"
            first = page * MAX_EVENTS_PER_PAGE
            count = max(0, min(MAX_EVENTS_PER_PAGE, total - first))
            return {
                "_embedded": {"events": [{"id": f"E{first + i}"} for i in range(count)]},
                "page": {"totalElements": total, "totalPages": -(-total // MAX_EVENTS_PER_PAGE), "number": page},
            }, None

        events, warning = fetch_discovery_events("k", "b", "A", 1000, fetch_page=fetch_page)
        return events, warning, calls

    events, warning, calls = paged(109)
    check("a 109-event act is fetched in full across two pages", len(events) == 109 and warning is None and calls == [0, 1])
    events, warning, calls = paged(40)
    check("a one-page act costs one request", len(events) == 40 and warning is None and calls == [0])
    events, warning, calls = paged(109, fail_at=0)
    check("a first-page failure fails the lookup", events is None and "429" in warning)
    events, warning, calls = paged(250, fail_at=2)
    check("a later-page failure keeps the fetched pages and warns", len(events) == 200 and "page 3 failed" in warning)
    events, warning, calls = paged(900)
    check("the page cap bounds requests and warns", len(calls) == MAX_DISCOVERY_PAGES and "cap" in warning)

    def throttled(responses, **kw):
        sleeps = []
        t = ThrottleRetry(sleep=sleeps.append, **kw)
        seq = iter(responses)
        calls = []

        def fn():
            calls.append(1)
            return next(seq)

        return t, fn, sleeps, calls

    ok_page = ({"_embedded": {"events": []}}, None, 200, False)
    hit = (None, "Discovery API returned HTTP 429", 429, False)
    spent = (None, "Discovery API returned HTTP 429", 429, True)
    t, fn, sleeps, calls = throttled([hit, ok_page])
    data, err = t.call(fn)
    check("a 429 that clears on retry is fetched", data is not None and err is None and len(calls) == 2 and sleeps == [2])
    t, fn, sleeps, calls = throttled([hit, hit, hit])
    data, err = t.call(fn)
    check("a held 429 stops after the bounded retries and reports it", data is None and "429" in err and len(calls) == 3 and sleeps == [2, 5])
    t, fn, sleeps, calls = throttled([spent, ok_page])
    data, err = t.call(fn)
    check("a spent daily quota is never retried and trips the breaker", data is None and len(calls) == 1 and t.tripped)
    tripped = t
    _, fn, _, calls = throttled([hit])
    data, err = tripped.call(fn)
    check("once tripped, later 429s cost a single call", data is None and len(calls) == 1)
    t, fn, sleeps, calls = throttled([hit] * 9 + [hit], breaker_after=3)
    for _ in range(3):
        t.call(fn)
    check("three artists in a row exhausting retries trip the breaker", t.tripped and len(calls) == 9)
    t, fn, sleeps, calls = throttled([(None, "Discovery API returned HTTP 500", 500, False)])
    data, err = t.call(fn)
    check("other HTTP errors are not retried", data is None and len(calls) == 1 and sleeps == [])

    print(f"\nself-test: {len(failures)} failure(s)")
    sys.exit(1 if failures else 0)


# ─── Main ────────────────────────────────────────────────────────────────────


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    target = parser.add_mutually_exclusive_group(required=False)
    target.add_argument("--artist", metavar="SLUG", help="run for a single artist slug")
    target.add_argument("--all-approved", action="store_true", help="run for every registry entry")
    parser.add_argument("--dry-run", action="store_true", help="required; this script has no write mode")
    parser.add_argument("--json", action="store_true", help="emit the report as JSON instead of text")
    parser.add_argument("--self-test", action="store_true", help="run offline withhold-rule tests (no network)")
    args = parser.parse_args()

    if args.self_test:
        self_test()
        return

    if not (args.artist or args.all_approved):
        parser.error("one of --artist or --all-approved is required (or --self-test)")
    if not args.dry_run:
        print(
            "ERROR: this script only supports --dry-run. Write mode does not exist;\n"
            "when it does, it will be explicitly gated and PR-based\n"
            "(docs/PROVIDER_SYNC.md -> Rules for all current and future sync scripts).",
            file=sys.stderr,
        )
        sys.exit(2)

    registry = load_json(REGISTRY_PATH)
    artists = {a["slug"]: a for a in load_json(ARTISTS_PATH)}
    events_by_slug = {}
    for event in load_json(EVENTS_PATH):
        events_by_slug.setdefault(event.get("artist_slug"), []).append(event)
    tombstones_by_slug = load_tombstones()

    allowed_hosts = ticketmaster_allowed_hosts(OUT_JS_PATH.read_text(encoding="utf-8"))
    if not allowed_hosts:
        print("ERROR: could not parse the Ticketmaster host allowlist from functions/api/out.js", file=sys.stderr)
        sys.exit(1)

    entries = registry.get("artists", [])
    if args.artist:
        entries = [e for e in entries if e.get("slug") == args.artist]
        if not entries:
            print(f"ERROR: slug {args.artist!r} not found in {REGISTRY_PATH}", file=sys.stderr)
            sys.exit(1)

    api_key = read_api_key()
    base = (os.environ.get("TICKETMASTER_DISCOVERY_BASE_URL") or DEFAULT_DISCOVERY_BASE).rstrip("/")
    timeout_ms = int(os.environ.get("TM_REQUEST_TIMEOUT_MS") or "15000")

    if not args.json:
        print("sync-ticketmaster-events DRY-RUN — report only; nothing is written\n")
        if not api_key:
            print(
                "NOTE: TICKETMASTER_API_KEY not set; the live Discovery lookup is skipped\n"
                "and only the offline eligibility report is printed. No files were written.\n"
            )

    reports = [
        build_artist_report(entry, artists.get(entry["slug"]), events_by_slug, allowed_hosts, api_key, base, timeout_ms,
                            tombstones_by_slug=tombstones_by_slug)
        for entry in entries
    ]

    if args.json:
        print(
            json.dumps(
                {
                    "mode": "dry-run",
                    "live_lookup_available": bool(api_key),
                    # Shipped with the report so a consumer never has to hardcode
                    # (or guess) the withhold vocabulary this run was produced by.
                    "withhold_reason_codes": WITHHOLD_REASON_CODES,
                    "artists": reports,
                },
                indent=2,
            )
        )
        return

    for report in reports:
        print_human_report(report)

    eligible = sum(1 for r in reports if r["eligible"])
    recognised = sum(r["recognised"] for r in reports)
    proposed = sum(r["proposed"] for r in reports)
    withheld = sum(r["withheld"] for r in reports)
    print(
        f"Summary: {eligible}/{len(reports)} eligible; recognised {recognised}, "
        f"proposed {proposed}, withheld {withheld}."
        "\nDry-run only: no events were added, no files were written, no CTAs were changed."
    )


if __name__ == "__main__":
    try:
        main()
    except BrokenPipeError:
        # Report piped into head/less and closed early — not an error.
        sys.exit(0)
