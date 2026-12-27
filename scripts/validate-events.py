#!/usr/bin/env python3
from __future__ import annotations

import argparse
import copy
import json
import re
import subprocess
import sys
import tempfile
import unicodedata
from datetime import datetime
from urllib.parse import unquote, urlparse
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError


SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
URL_RE = re.compile(r"^https?://", re.IGNORECASE)
ALLOWED_STATUSES = {"draft", "announced", "on-sale", "past"}

# Event ids the owner has reviewed and accepted as legitimately blank tour_name
# (one-off / non-tour dates whose official listing has no tour label). These are
# excluded from the blank-tour_name content warning. Never add an id here to
# silence a genuinely missing label — only owner-confirmed intentional blanks.
TRANSIENT_EVENT_NAME_RE = re.compile(
    r"\b(?:sold[\s-]*out|rescheduled|postponed|cancel+ed|low tickets|few tickets left|selling fast)\b",
    re.IGNORECASE,
)

OWNER_ACCEPTED_BLANK_TOUR_NAME_IDS = {
    # JAY-Z one-off 2026 shows — official listings are "JAY-Z30" / "JAY-Z - 30"
    # with no tour name; owner-accepted 2026-07-15.
    "tm-jay-z-2026-inglewood-vvg1iz_gncu5jv",
    "tm-jay-z-2026-london-17u8v0g6cksbad4",
}

# Explicit event-link provenance states. All statuses remain valid metadata;
# runtime CTA/redirect eligibility comes from the stored destination and strict
# URL validation. An absent key falls back to the legacy provider flag.
ALLOWED_VERIFICATION_STATUSES = {"human_verified", "machine_high_confidence", "needs_recheck"}

# Verbatim Ticketmaster Discovery `dates.status.code` values that
# scripts/apply-tm-updates.mjs records on an event (ticketmaster_status_code).
# Absent means a normal sale state. Anything else is rejected here, and the
# runtime treats an unrecognised stored value as a hold (functions/_route-indexability.js).
# Mirrors UNSAFE_NAME in functions/_presales.js.
PRESALE_UNSAFE_NAME = re.compile(r"\b(codes?|passwords?|passcodes?|pins?)\b|https?:|www\.|@|\b[a-z0-9-]+\.[a-z]{2,}\b", re.IGNORECASE)
ALLOWED_TICKETMASTER_STATUS_CODES = {"cancelled", "canceled", "postponed", "rescheduled"}
PLACEHOLDER_MARKERS = (
    "example.com",
    "localhost",
    "your-affiliate-link",
    "your-link-here",
    "replace-me",
    "placeholder",
)
PROVIDER_URL_HOSTS = {
    "ticketmaster": {
        "ticketmaster.com",
        "ticketmaster.ca",
        "ticketmaster.co.uk",
        "ticketmaster.es",
        "ticketmaster.de",
        "ticketmaster.nl",
        "ticketmaster.se",
        "ticketmaster.pl",
        "ticketmaster.be",
        "ticketmaster.it",
        "ticketmaster.com.au",
        "ticketmaster.ie",
        "ticketmaster.fr",
        "ticketmaster.com.mx",
        "ticketmaster.co.nz",
        "ticketmaster.cz",
        "ticketmaster.no",
        "ticketmaster.fi",
        "ticketmaster.ch",
        "ticketmaster.at",
        "ticketmaster.dk",
        "ticketmaster.co.za",
        "ticketmaster.ae",
        "ticketmaster.com.br",
        "ticketmaster.sg",
        "ticketweb.com",
        "ticketweb.ca",
    },
    "seatgeek": {"seatgeek.com"},
    "vividseats": {"vividseats.com"},
    "ticketnetwork": {"ticketnetwork.com"},
    "ticket-liquidator": {"ticketliquidator.com"},
    "stubhub-international": {
        "stubhub.co.uk", "stubhub.ie", "stubhub.de", "stubhub.fr",
        "stubhub.es", "stubhub.it", "stubhub.pt", "stubhub.pl",
        "stubhub.se", "stubhub.dk", "stubhub.fi", "stubhub.gr",
        "stubhub.nl", "stubhub.lu", "stubhub.cz", "stubhub.be",
        "stubhub.co.at",
    },
}
IMPACT_MARKETPLACE_EVENT_PROVIDERS = (
    ("ticketnetwork", "ticketnetwork_url", "ticketnetwork"),
    ("ticket-liquidator", "ticketliquidator_url", "ticket-liquidator"),
    ("stubhub-international", "stubhub_international_url", "stubhub-international"),
)
PLACEHOLDER_PATTERNS = tuple(re.compile(pattern, re.IGNORECASE) for pattern in (
    r"(?:^|[/?#=&._-])tbd(?:$|[/?#=&._-])",
))


def parse_iso(dt: str) -> bool:
    # Accept common ISO forms including trailing Z.
    try:
        datetime.fromisoformat(dt.replace("Z", "+00:00"))
        return True
    except Exception:
        return False


def parse_iso_datetime(value: Any) -> datetime | None:
    if not isinstance(value, str) or "T" not in value:
        return None
    try:
        return datetime.fromisoformat(value.strip().replace("Z", "+00:00"))
    except Exception:
        return None


def is_iso_date(value: Any) -> bool:
    if not isinstance(value, str):
        return False
    text = value.strip()
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", text):
        return False
    try:
        datetime.strptime(text, "%Y-%m-%d")
        return True
    except ValueError:
        return False


def is_http_url(value: Any) -> bool:
    if value is None:
        return True
    if not isinstance(value, str):
        return False
    v = value.strip()
    if v == "":
        return True
    return bool(URL_RE.match(v))


def is_placeholder_url(value: Any) -> bool:
    if not isinstance(value, str):
        return False
    v = value.strip().lower()
    if v == "":
        return False
    return any(marker in v for marker in PLACEHOLDER_MARKERS) or any(
        pattern.search(v) for pattern in PLACEHOLDER_PATTERNS
    )


def parse_url(value: Any):
    if not isinstance(value, str):
        return None
    raw = value.strip()
    if raw == "":
        return None
    try:
        parsed = urlparse(raw)
    except Exception:
        return None
    if not parsed.scheme or not parsed.netloc:
        return None
    return parsed


def host_allowed_for_provider(hostname: str, provider: str) -> bool:
    host = hostname.lower()
    allowed_hosts = PROVIDER_URL_HOSTS.get(provider, set())
    return any(host == allowed or host.endswith(f".{allowed}") for allowed in allowed_hosts)


def is_seatgeek_event_url(value: Any) -> tuple[bool, str]:
    if value is None or (isinstance(value, str) and value.strip() == ""):
        return True, ""
    if not isinstance(value, str):
        return False, "must be empty or a SeatGeek event URL string"

    raw = value.strip()
    parsed = parse_url(raw)
    if parsed is None:
        return False, "must be a valid absolute URL"
    if parsed.scheme.lower() != "https":
        return False, "must use https"

    host = (parsed.hostname or "").lower()
    if host not in {"seatgeek.com", "www.seatgeek.com"}:
        return False, "host must be seatgeek.com or www.seatgeek.com"

    if is_placeholder_url(raw):
        return False, "placeholder/example URL is not allowed"

    path = unquote(parsed.path or "/").strip()
    normalized_path = path.rstrip("/")
    if normalized_path in {"", "/"}:
        return False, "must not be the SeatGeek homepage"

    first_segment = normalized_path.split("/")[1].lower() if normalized_path.startswith("/") and len(normalized_path.split("/")) > 1 else ""
    if first_segment in {"search", "venues", "venue", "performers", "performer", "artists", "artist", "concert-tickets", "tickets"}:
        return False, "must be an event-specific SeatGeek URL, not a generic search/artist/venue URL"

    # SeatGeek event pages for concerts use paths ending in /concert/<numeric id>.
    # Accept a small set of event-category segments so validation remains event-page
    # oriented without requiring a single artist-specific URL shape.
    if not re.search(r"/(concert|sports|theater|theatre)/\d+$", normalized_path, re.IGNORECASE):
        return False, "must look like an event URL ending in /concert/<id> or another event category with a numeric id"

    return True, ""


def is_vividseats_event_url(value: Any) -> tuple[bool, str]:
    # Mirrors is_seatgeek_event_url for Vivid Seats production pages. The
    # accepted shape is conservative (…/production/<numeric id>) and should be
    # adjusted only alongside the first owner-verified vividseats_url data.
    if value is None or (isinstance(value, str) and value.strip() == ""):
        return True, ""
    if not isinstance(value, str):
        return False, "must be empty or a Vivid Seats event URL string"

    raw = value.strip()
    parsed = parse_url(raw)
    if parsed is None:
        return False, "must be a valid absolute URL"
    if parsed.scheme.lower() != "https":
        return False, "must use https"

    host = (parsed.hostname or "").lower()
    if host not in {"vividseats.com", "www.vividseats.com"}:
        return False, "host must be vividseats.com or www.vividseats.com"

    if is_placeholder_url(raw):
        return False, "placeholder/example URL is not allowed"

    path = unquote(parsed.path or "/").strip()
    normalized_path = path.rstrip("/")
    if normalized_path in {"", "/"}:
        return False, "must not be the Vivid Seats homepage"

    first_segment = normalized_path.split("/")[1].lower() if normalized_path.startswith("/") and len(normalized_path.split("/")) > 1 else ""
    if first_segment in {"search", "venues", "venue", "performers", "performer", "artists", "artist", "category", "concerts", "concert", "sports", "sport", "theater", "theatre"}:
        return False, "must be an event-specific Vivid Seats URL, not a generic search/artist/venue/category URL"

    if not re.search(r"/production/\d+$", normalized_path, re.IGNORECASE):
        return False, "must look like a Vivid Seats production URL ending in /production/<numeric id>"

    return True, ""


def is_impact_marketplace_event_url(value: Any, provider: str) -> tuple[bool, str]:
    """Validate event-level URLs sourced from an approved Impact catalog.

    These providers do not expose one stable numeric URL pattern across every
    international storefront, so the invariant is deliberately provider-host
    and event-page oriented: HTTPS, allowlisted host, non-placeholder, and not
    a homepage or known generic/support path. Exact event identity is carried
    separately in provider_links.<provider>.event_id.
    """
    if value is None or (isinstance(value, str) and value.strip() == ""):
        return True, ""
    if not isinstance(value, str):
        return False, "must be empty or an event URL string"

    raw = value.strip()
    parsed = parse_url(raw)
    if parsed is None:
        return False, "must be a valid absolute URL"
    if parsed.scheme.lower() != "https":
        return False, "must use https"
    if not host_allowed_for_provider(parsed.hostname or "", provider):
        allowed = ", ".join(sorted(PROVIDER_URL_HOSTS[provider]))
        return False, f"host '{parsed.hostname or ''}' is not allowed (allowed: {allowed})"
    if is_placeholder_url(raw):
        return False, "placeholder/example URL is not allowed"

    path = unquote(parsed.path or "/").strip().rstrip("/")
    if path in {"", "/"}:
        return False, "must not be the provider homepage"
    if re.match(r"^/(search|home|about|help|support|faq|contact|terms|privacy)(?:/|$)", path, re.IGNORECASE):
        return False, "must be an event-specific URL, not a generic/support URL"
    return True, ""


def provider_link_value(event: dict[str, Any], provider: str, field: str) -> Any:
    provider_links = event.get("provider_links")
    if not isinstance(provider_links, dict):
        return None
    provider_data = provider_links.get(provider)
    if not isinstance(provider_data, dict):
        return None
    return provider_data.get(field)

def extract_ticketmaster_event_path_id(url: str) -> str | None:
    """Identifying storefront id from a Ticketmaster event URL.

    Mirrors storefront_event_id_from_url in scripts/sync-ticketmaster-events.py
    — keep the two in step. North American URLs are /<slug>/event/<ID>;
    international storefronts are /event/<event-name-slug>/<numeric-id>, where
    the slug is shared by every date on the tour and only the trailing number
    identifies the event.
    """
    parsed = parse_url(url)
    if parsed is None:
        return None
    segments = [segment for segment in (parsed.path or "").split("/") if segment]
    host = (parsed.hostname or "").lower()
    if (host == "ticketmaster.fr" or host.endswith(".ticketmaster.fr")) and segments[:2] == ["fr", "manifestation"]:
        for marker in ("idseance", "idmanif"):
            if marker in segments[:-1]:
                value = segments[segments.index(marker) + 1]
                if value.isdigit():
                    return value
        return None
    for idx, segment in enumerate(segments[:-1]):
        if segment.lower() != "event":
            continue
        candidate = unquote(segments[idx + 1]).strip()
        if not candidate:
            continue
        if not candidate.isdigit() and idx + 2 < len(segments):
            trailing = unquote(segments[idx + 2]).strip()
            if trailing.isdigit():
                return trailing
        return candidate
    return None


def slugify_case_name(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-") or "case"


def run_self_test() -> int:
    base_event = {
        "id": "self-test-event-1",
        "artist_slug": "self-test-artist",
        "artist_name": "Self Test Artist",
        "city": "Test City",
        "country": "US",
        "venue": "Test Arena",
        "tour_name": "Self Test Tour",
        "datetime_iso": "2026-06-01T20:00:00Z",
        "ticketmaster_event_id": "ABC123",
        "ticketmaster_url": "https://www.ticketmaster.com/test/event/ABC123",
        "seatgeek_url": "https://seatgeek.com/test-show/concert/123456",
        "vividseats_url": "https://www.vividseats.com/test-event-tickets/production/1234567",
        "provider_links": {
            "ticketmaster": {"url": "https://www.ticketmaster.com/test/event/ABC123", "verified": True},
            "seatgeek": {"url": "https://seatgeek.com/test-show/concert/123456", "verified": True},
            "vivid-seats": {"url": "https://www.vividseats.com/test-event-tickets/production/1234567", "verified": True},
        },
        "last_verified_at": "2026-05-21",
    }
    base_artists = [{
        "slug": "self-test-artist",
        "name": "Self Test Artist",
        "last_verified_at": "2026-05-21",
        "verified_provider_count": 2,
        "verified_providers": ["ticketmaster", "seatgeek"],
    }]
    script_path = Path(__file__).resolve()
    test_cases = [
        {"name": "performer account is not an organizer", "mutate": lambda event: event.__setitem__("organizer_names", ["SELF TEST ARTIST"]), "expect": "organizer_names: must contain plain official organization names"},
        {"name": "venue account is not an organizer", "mutate": lambda event: event.__setitem__("organizer_names", ["TEST-ARENA"]), "expect": "organizer_names: must contain plain official organization names"},
        {"name": "anonymous promoter label", "mutate": lambda event: event.__setitem__("organizer_names", ["PROMOTED BY VENUE"]), "expect": "organizer_names: must contain plain official organization names"},
        {"name": "internal promoter price label", "mutate": lambda event: event.__setitem__("organizer_names", ["MONDIAL PRICE 1"]), "expect": "organizer_names: must contain plain official organization names"},
        {"name": "ticket limit out of range", "mutate": lambda event: event.__setitem__("ticket_limit", 0), "expect": "ticket_limit: must be a whole number"},
        {"name": "ticket limit as text", "mutate": lambda event: event.__setitem__("ticket_limit", "4"), "expect": "ticket_limit: must be a whole number"},
        {"name": "legal age false is not stored", "mutate": lambda event: event.__setitem__("legal_age_enforced", False), "expect": "legal_age_enforced: only an explicit true"},
        {"name": "placeholder genre", "mutate": lambda event: event.__setitem__("genre", "Undefined"), "expect": "genre: must be a plain genre name"},
        {"name": "unsafe genre", "mutate": lambda event: event.__setitem__("genre", "<b>Rock</b>"), "expect": "genre: must be a plain genre name"},
        {"name": "unsafe organizer", "mutate": lambda event: event.__setitem__("organizer_names", ["<script>"]), "expect": "organizer_names: must contain plain official organization names"},
        {"name": "event end before start", "mutate": lambda event: event.__setitem__("end_datetime_iso", "2026-06-01T19:00:00Z"), "expect": "end_datetime_iso: requires an explicit event end after the known event start"},
        {"name": "naive event end", "mutate": lambda event: event.__setitem__("end_datetime_iso", "2026-06-01T23:00:00"), "expect": "end_datetime_iso: requires an explicit event end after the known event start"},
        {
            "name": "ambiguous previous start datetime",
            "mutate": lambda event: event.__setitem__("previous_start_date", "2026-05-01T20:00:00"),
            "expect": "previous_start_date: must be an ISO date or datetime with a UTC offset",
        },
        {
            "name": "impossible previous start date",
            "mutate": lambda event: event.__setitem__("previous_start_date", "2026-02-30"),
            "expect": "previous_start_date: must be an ISO date or datetime with a UTC offset",
        },
        {
            "name": "previous timezone without date",
            "mutate": lambda event: event.__setitem__("previous_start_timezone", "America/New_York"),
            "expect": "previous_start_timezone: requires previous_start_date",
        },
        {
            "name": "Python-only compact previous date",
            "mutate": lambda event: event.__setitem__("previous_start_date", "20260501T20:00:00+00:00"),
            "expect": "previous_start_date: must be an ISO date or datetime with a UTC offset",
        },
        {
            "name": "previous offset minute overflow",
            "mutate": lambda event: event.__setitem__("previous_start_date", "2026-05-01T20:00:00+0060"),
            "expect": "previous_start_date: must be an ISO date or datetime with a UTC offset",
        },
        {
            "name": "protocol-relative top-level provider URL",
            "mutate": lambda event: event.__setitem__("ticketmaster_url", "//ticketmaster.com/event/ABC123"),
            "expect": "ticketmaster_url: must be http(s) URL or empty",
        },
        {
            "name": "placeholder top-level provider URL",
            "mutate": lambda event: event.__setitem__("seatgeek_url", "https://example.com/replace-me"),
            "expect": "seatgeek_url: host must be seatgeek.com or www.seatgeek.com",
        },
        {
            "name": "wrong-host top-level provider URL",
            "mutate": lambda event: event.__setitem__("seatgeek_url", "https://www.ticketmaster.com/event/ABC123"),
            "expect": "seatgeek_url: host 'www.ticketmaster.com' is not allowed for seatgeek",
        },
        {
            "name": "provider_links wrong-host URL for known provider key",
            "mutate": lambda event: event["provider_links"]["seatgeek"].__setitem__("url", "https://www.vividseats.com/test-event-tickets/production/1234567"),
            "expect": "provider_links.seatgeek.url: host must be seatgeek.com or www.seatgeek.com",
        },
        {
            "name": "generic vividseats top-level URL",
            "mutate": lambda event: (
                event.__setitem__("vividseats_url", "https://www.vividseats.com/search?q=test"),
                event["provider_links"]["vivid-seats"].__setitem__("url", ""),
                event["provider_links"]["vivid-seats"].__setitem__("verified", False),
            ),
            "expect": "vividseats_url: must be an event-specific Vivid Seats URL, not a generic search/artist/venue/category URL",
        },
        {
            "name": "non-production vividseats top-level URL",
            "mutate": lambda event: (
                event.__setitem__("vividseats_url", "https://www.vividseats.com/test-event-tickets"),
                event["provider_links"]["vivid-seats"].__setitem__("url", ""),
                event["provider_links"]["vivid-seats"].__setitem__("verified", False),
            ),
            "expect": "vividseats_url: must look like a Vivid Seats production URL ending in /production/<numeric id>",
        },
        {
            "name": "provider_links vivid-seats URL mismatch",
            "mutate": lambda event: event["provider_links"]["vivid-seats"].__setitem__("url", "https://www.vividseats.com/other-event-tickets/production/7654321"),
            "expect": "provider_links.vivid-seats.url: must match top-level vividseats_url when both are present",
        },
        {
            "name": "provider_links placeholder URL",
            "mutate": lambda event: event["provider_links"]["ticketmaster"].__setitem__("url", "https://example.com/replace-me"),
            "expect": "provider_links.ticketmaster.url: placeholder/example URL is not allowed",
        },
        {
            "name": "malformed artist last_verified_at",
            "mutate_artists": lambda artists: artists[0].__setitem__("last_verified_at", "2026/05/21"),
            "expect": "artist[self-test-artist].last_verified_at: must be YYYY-MM-DD if present",
        },
        {
            "name": "invalid artist calendar date",
            "mutate_artists": lambda artists: artists[0].__setitem__("last_verified_at", "2026-02-30"),
            "expect": "artist[self-test-artist].last_verified_at: must be YYYY-MM-DD if present",
        },
        {
            "name": "malformed event last_verified_at",
            "mutate": lambda event: event.__setitem__("last_verified_at", "2026/05/21"),
            "expect": "event[0].last_verified_at: must be YYYY-MM-DD if present",
        },
        {
            "name": "provider timestamp requires verified true",
            "mutate": lambda event: (
                event["provider_links"]["ticketmaster"].__setitem__("verified", False),
                event["provider_links"]["ticketmaster"].__setitem__("last_verified_at", "2026-05-21")
            ),
            "expect": "event[0].provider_links.ticketmaster.last_verified_at: requires verified=true and a non-empty url",
        },
        {
            "name": "provider timestamp requires non-empty url",
            "mutate": lambda event: (
                event["provider_links"]["ticketmaster"].__setitem__("url", ""),
                event["provider_links"]["ticketmaster"].__setitem__("last_verified_at", "2026-05-21")
            ),
            "expect": "event[0].provider_links.ticketmaster.last_verified_at: requires verified=true and a non-empty url",
        },
        {
            "name": "artist verified provider count mismatch",
            "mutate_artists": lambda artists: artists[0].__setitem__("verified_provider_count", 3),
            "expect": "artist[self-test-artist].verified_provider_count: must match verified_providers length (2)",
        },
        {
            "name": "tour_name key missing",
            "mutate": lambda event: event.pop("tour_name", None),
            "expect": "event[0].tour_name: required key (must be present; empty string allowed)",
        },
        {
            "name": "unrecognised ticketmaster_status_code",
            "mutate": lambda event: event.__setitem__("ticketmaster_status_code", "onsale"),
            "expect": "event[0].ticketmaster_status_code: invalid 'onsale'",
        },
        {
            "name": "ticketmaster storefront id must remain in url",
            "mutate": lambda event: event.__setitem__("ticketmaster_event_id", "DISCOVERY123"),
            "expect": "ticketmaster_event_id 'DISCOVERY123' must match /event/ segment 'ABC123'",
        },
    ]
    positive_cases = [
        {
            "name": "French storefront date link",
            "mutate": lambda event: (
                event.update(
                    ticketmaster_event_id="4451258",
                    ticketmaster_url="https://www.ticketmaster.fr/fr/manifestation/test-billet/idmanif/677347/idseance/4451258",
                    source_url="https://www.ticketmaster.fr/fr/manifestation/test-billet/idmanif/677347/idseance/4451258",
                )
            ),
        },
        {"name": "official organizer and event end", "mutate": lambda event: event.update(organizer_names=["Official Promoter"], end_datetime_iso="2026-06-01T23:00:00Z")},
        {"name": "ticketmaster buying facts", "mutate": lambda event: event.update(ticket_limit=4, legal_age_enforced=True, genre="R&B")},
        {"name": "event end with venue local start", "mutate": lambda event: event.update(datetime_iso="2026-06-01T20:00:00", timezone="America/New_York", end_datetime_iso="2026-06-02T03:00:00Z")},
        {
            "name": "recorded Ticketmaster lifecycle status",
            "mutate": lambda event: event.__setitem__("ticketmaster_status_code", "cancelled"),
        },
        {
            "name": "valid timestamp fields across artist event and provider",
            "mutate": lambda event: event["provider_links"]["ticketmaster"].__setitem__("last_verified_at", "2026-05-21"),
        },
        {
            "name": "ticketmaster discovery id may differ from storefront url id",
            "mutate": lambda event: (
                event.__setitem__("ticketmaster_discovery_event_id", "vv1AAZkOVGkdF4IwR"),
                event["provider_links"]["ticketmaster"].__setitem__("discovery_event_id", "vv1AAZkOVGkdF4IwR"),
            ),
        },
        {
            "name": "blank tour_name on indexed artist warns but passes",
            "mutate": lambda event: event.__setitem__("tour_name", ""),
            "expect_in_stderr": "WARNING: blank tour_name on indexed artist events",
        },
        {
            "name": "sold-out text in event_name warns but passes",
            "mutate": lambda event: event.__setitem__("event_name", "SOLD OUT! Self Test Artist"),
            "expect_in_stderr": "WARNING: transient status text in event_name",
        },
        {
            "name": "rescheduled prefix in event_name warns but passes",
            "mutate": lambda event: event.__setitem__("event_name", "Rescheduled - Self Test Artist"),
            "expect_in_stderr": "WARNING: transient status text in event_name",
        },
        {
            "name": "blank tour_name on indexed artist fails in strict mode",
            "mutate": lambda event: event.__setitem__("tour_name", ""),
            "strict_tour_name": True,
            "expect_failure": "STRICT TOUR_NAME CHECK FAILED:",
        },
    ]

    positive_cases.extend({
        "name": f"supported previous date {iso}",
        "mutate": lambda event, value=iso: event.__setitem__("previous_start_date", value),
    } for iso in ["2026-05-01", "2026-05-01T20:00+00:00", "2026-05-01T20:00:00+0000", "2026-10-19T20:30:00-07:00"])

    with tempfile.TemporaryDirectory(prefix="ttc-validate-events-self-test-") as tmp_dir:
        tmp = Path(tmp_dir)
        for case in test_cases:
            event = copy.deepcopy(base_event)
            artists = copy.deepcopy(base_artists)
            mutate_event = case.get("mutate")
            mutate_artists = case.get("mutate_artists")
            if callable(mutate_event):
                mutate_event(event)
            if callable(mutate_artists):
                mutate_artists(artists)
            artists_path = tmp / f"artists-{slugify_case_name(case['name'])}.json"
            artists_path.write_text(json.dumps(artists), encoding="utf-8")
            events_path = tmp / f"{slugify_case_name(case['name'])}.json"
            events_path.write_text(json.dumps([event]), encoding="utf-8")
            cmd = [
                sys.executable,
                str(script_path),
                "--for-production",
                "--path",
                str(events_path),
                "--artists-path",
                str(artists_path),
            ]
            result = subprocess.run(cmd, capture_output=True, text=True)
            stderr = result.stderr or ""
            if result.returncode == 0:
                print(f"SELF-TEST FAILED: {case['name']} unexpectedly passed.", file=sys.stderr)
                return 1
            if case["expect"] not in stderr:
                print(
                    f"SELF-TEST FAILED: {case['name']} did not include expected error.\n"
                    f"Expected substring: {case['expect']}\n"
                    f"Actual stderr:\n{stderr}",
                    file=sys.stderr,
                )
                return 1
        for case in positive_cases:
            event = copy.deepcopy(base_event)
            artists = copy.deepcopy(base_artists)
            mutate_event = case.get("mutate")
            mutate_artists = case.get("mutate_artists")
            if callable(mutate_event):
                mutate_event(event)
            if callable(mutate_artists):
                mutate_artists(artists)
            artists_path = tmp / f"artists-{slugify_case_name(case['name'])}.json"
            artists_path.write_text(json.dumps(artists), encoding="utf-8")
            events_path = tmp / f"{slugify_case_name(case['name'])}.json"
            events_path.write_text(json.dumps([event]), encoding="utf-8")
            cmd = [
                sys.executable,
                str(script_path),
                "--for-production",
                "--path",
                str(events_path),
                "--artists-path",
                str(artists_path),
            ]
            if case.get("strict_tour_name"):
                cmd.append("--strict-tour-name")
            result = subprocess.run(cmd, capture_output=True, text=True)
            stderr = result.stderr or ""
            expect_failure = case.get("expect_failure")
            if expect_failure:
                if result.returncode == 0:
                    print(f"SELF-TEST FAILED: {case['name']} unexpectedly passed in strict mode.", file=sys.stderr)
                    return 1
                if expect_failure not in stderr:
                    print(
                        f"SELF-TEST FAILED: {case['name']} missing strict failure text.\n"
                        f"Expected substring: {expect_failure}\n"
                        f"Actual stderr:\n{stderr}",
                        file=sys.stderr,
                    )
                    return 1
                continue
            if result.returncode != 0:
                print(
                    f"SELF-TEST FAILED: {case['name']} unexpectedly failed.\n"
                    f"Actual stderr:\n{stderr}",
                    file=sys.stderr,
                )
                return 1
            expect_in_stderr = case.get("expect_in_stderr")
            if expect_in_stderr and expect_in_stderr not in stderr:
                print(
                    f"SELF-TEST FAILED: {case['name']} did not surface expected warning.\n"
                    f"Expected substring: {expect_in_stderr}\n"
                    f"Actual stderr:\n{stderr}",
                    file=sys.stderr,
                )
                return 1
    print(
        f"OK: validate-events self-test passed ({len(test_cases)} negative cases, "
        f"{len(positive_cases)} positive case)."
    )
    return 0



def main() -> int:
    parser = argparse.ArgumentParser(description="Validate public/data/events.json")
    parser.add_argument(
        "--self-test",
        action="store_true",
        help="Run built-in negative regression checks for structural link validation.",
    )
    parser.add_argument(
        "--path",
        default="public/data/events.json",
        help="Path to events JSON (default: public/data/events.json)",
    )
    parser.add_argument(
        "--require-affiliate-urls",
        action="store_true",
        help="Fail if any event is missing provider affiliate URLs.",
    )
    parser.add_argument(
        "--reject-placeholder-urls",
        action="store_true",
        help="Fail if affiliate URLs contain known placeholder/example markers.",
    )
    parser.add_argument(
        "--min-events",
        type=int,
        default=0,
        help="Fail if event count is below this threshold (default: 0).",
    )
    parser.add_argument(
        "--for-production",
        action="store_true",
        help="Enable strict launch checks: min-events>=1 and reject placeholders. Missing URLs are allowed and render unavailable.",
    )
    parser.add_argument(
        "--strict-tour-name",
        action="store_true",
        help="When used with --for-production, fail if indexed artists have events with blank tour_name.",
    )
    parser.add_argument(
        "--artists-path",
        default="public/data/artists.json",
        help="Path to artists JSON, used for the --for-production artist-reference checks (default: public/data/artists.json).",
    )
    args = parser.parse_args()

    if args.self_test:
        return run_self_test()

    if args.for_production:
        args.reject_placeholder_urls = True
        if args.min_events < 1:
            args.min_events = 1

    path = Path(args.path)
    if not path.exists():
        print(f"ERROR: missing file: {path}", file=sys.stderr)
        return 2

    try:
        data = json.loads(path.read_text())
    except json.JSONDecodeError as exc:
        print(f"ERROR: invalid JSON in {path}: {exc}", file=sys.stderr)
        return 2

    if not isinstance(data, list):
        print("ERROR: events.json must be a JSON array.", file=sys.stderr)
        return 2

    if len(data) < args.min_events:
        print(
            f"ERROR: events.json has {len(data)} events, below required minimum of {args.min_events}.",
            file=sys.stderr,
        )
        return 1

    # Empty is allowed (pre-announcement mode).
    if len(data) == 0:
        print("OK: 0 events (empty list).")
        return 0

    errors: list[str] = []
    ids: set[str] = set()
    # Blank tour_name on indexed-artist events is a content warning, not a hard
    # error — see issue #172. We group by artist_slug for a single tidy summary
    # so a hundred-event artist doesn't spam the validator output.
    blank_tour_name_by_slug: dict[str, list[str]] = {}
    # Ticketmaster sometimes bakes a transient status into the listing title
    # ("SOLD OUT! ...", "Rescheduled - ..."). The title is stored verbatim as
    # the official name, but the event page shows it as "Billed as", where a
    # sold-out claim goes stale and a rescheduled prefix can contradict the
    # recorded lifecycle. A warning, not an error: the source title is real.
    transient_event_names: list[str] = []

    # Artist-reference integrity (events must point at a real artist record).
    # Enforced only under --for-production so default runs stay lenient.
    artist_names: dict[str, Any] = {}
    indexed_artist_slugs: set[str] = set()
    if args.for_production:
        artists_path = Path(args.artists_path)
        if not artists_path.exists():
            print(f"ERROR: missing artists file: {artists_path}", file=sys.stderr)
            return 2
        try:
            artists_data = json.loads(artists_path.read_text())
        except json.JSONDecodeError as exc:
            print(f"ERROR: invalid JSON in {artists_path}: {exc}", file=sys.stderr)
            return 2
        if not isinstance(artists_data, list):
            print(f"ERROR: {artists_path} must be a JSON array.", file=sys.stderr)
            return 2
        for artist in artists_data:
            if not isinstance(artist, dict):
                continue
            artist_slug = artist.get("slug")
            if isinstance(artist_slug, str) and artist_slug.strip():
                artist_names[artist_slug.strip()] = artist.get("name")
                # An artist is "indexed" for the tour_name warning if it isn't
                # explicitly held back from the public index. Missing
                # indexing_status defaults to indexed so the warning surfaces
                # the same way for legacy records as for new ones.
                indexing_status = artist.get("indexing_status")
                if not (isinstance(indexing_status, str) and indexing_status.strip() in {"review_required", "hidden"}):
                    indexed_artist_slugs.add(artist_slug.strip())
            artist_prefix = f"artist[{artist_slug.strip() if isinstance(artist_slug, str) and artist_slug.strip() else 'unknown'}]"
            artist_last_verified_at = artist.get("last_verified_at")
            if artist_last_verified_at is not None and not is_iso_date(artist_last_verified_at):
                errors.append(f"{artist_prefix}.last_verified_at: must be YYYY-MM-DD if present")

            verified_provider_count = artist.get("verified_provider_count")
            verified_providers = artist.get("verified_providers")
            if verified_provider_count is not None or verified_providers is not None:
                if not isinstance(verified_provider_count, int):
                    errors.append(f"{artist_prefix}.verified_provider_count: must be an integer when present")
                if not isinstance(verified_providers, list):
                    errors.append(f"{artist_prefix}.verified_providers: must be an array when present")
                if isinstance(verified_provider_count, int) and isinstance(verified_providers, list):
                    if verified_provider_count != len(verified_providers):
                        errors.append(
                            f"{artist_prefix}.verified_provider_count: must match verified_providers length ({len(verified_providers)})"
                        )

    required_fields = [
        "id",
        "artist_slug",
        "artist_name",
        "city",
        "country",
        "venue",
        "datetime_iso",
    ]

    for i, event in enumerate(data):
        prefix = f"event[{i}]"
        if not isinstance(event, dict):
            errors.append(f"{prefix}: must be an object")
            continue

        for field in required_fields:
            value = event.get(field)
            if not isinstance(value, str) or value.strip() == "":
                errors.append(f"{prefix}.{field}: required string")

        # tour_name: the key must exist (forward-looking schema guard). The
        # value may be blank, but blanks on indexed-artist events surface as a
        # warning so the gap is visible without blocking deploys.
        if "tour_name" not in event:
            errors.append(f"{prefix}.tour_name: required key (must be present; empty string allowed)")
        else:
            tour_name_value = event.get("tour_name")
            if tour_name_value is not None and not isinstance(tour_name_value, str):
                errors.append(f"{prefix}.tour_name: must be a string when present (use \"\" if unknown)")

        event_id = event.get("id")
        event_name_value = event.get("event_name")
        if isinstance(event_name_value, str) and TRANSIENT_EVENT_NAME_RE.search(event_name_value):
            transient_event_names.append(
                f"{event_id if isinstance(event_id, str) and event_id.strip() else f'index {i}'}: {event_name_value.strip()[:80]}"
            )
        if isinstance(event_id, str) and event_id.strip():
            if event_id in ids:
                errors.append(f"{prefix}.id: duplicate id '{event_id}'")
            ids.add(event_id)

        slug = event.get("artist_slug")
        if isinstance(slug, str) and slug.strip() and not SLUG_RE.match(slug.strip()):
            errors.append(f"{prefix}.artist_slug: invalid slug '{slug}' (use lowercase-hyphenated)")

        if args.for_production and isinstance(slug, str) and slug.strip():
            slug_value = slug.strip()
            id_label = event_id.strip() if isinstance(event_id, str) and event_id.strip() else f"index {i}"
            if "tour_name" in event:
                tour_name_value = event.get("tour_name")
                tour_name_blank = not (isinstance(tour_name_value, str) and tour_name_value.strip())
                if (
                    tour_name_blank
                    and slug_value in indexed_artist_slugs
                    and id_label not in OWNER_ACCEPTED_BLANK_TOUR_NAME_IDS
                ):
                    blank_tour_name_by_slug.setdefault(slug_value, []).append(id_label)
            if slug_value not in artist_names:
                errors.append(
                    f"{prefix}.artist_slug: '{slug_value}' (event id '{id_label}') "
                    f"has no matching artist record in {args.artists_path}"
                )
            else:
                expected_name = artist_names[slug_value]
                event_artist_name = event.get("artist_name")
                if (
                    isinstance(expected_name, str)
                    and expected_name.strip()
                    and isinstance(event_artist_name, str)
                    and event_artist_name.strip()
                    and event_artist_name.strip() != expected_name.strip()
                ):
                    errors.append(
                        f"{prefix}.artist_name: '{event_artist_name.strip()}' "
                        f"(event id '{id_label}', artist_slug '{slug_value}') "
                        f"does not match artist record name '{expected_name.strip()}' in {args.artists_path}"
                    )

        dt = event.get("datetime_iso")
        if isinstance(dt, str) and dt.strip() and not parse_iso(dt.strip()):
            errors.append(f"{prefix}.datetime_iso: invalid ISO datetime '{dt}'")

        status = event.get("status")
        if status is not None:
            if not isinstance(status, str) or status.strip() == "":
                errors.append(f"{prefix}.status: must be a non-empty string if present")
            elif status.strip() not in ALLOWED_STATUSES:
                allowed = ", ".join(sorted(ALLOWED_STATUSES))
                errors.append(f"{prefix}.status: invalid '{status}' (allowed: {allowed})")

        # A future public on-sale from Ticketmaster Discovery (auto-ingest PR 5):
        # the date shows with no ticket button until then. Only meaningful on a
        # not-yet-on-sale ("announced") date; field-sync clears it at on-sale.
        public_onsale_at = event.get("public_onsale_at")
        if public_onsale_at is not None:
            if not isinstance(public_onsale_at, str) or not parse_iso(public_onsale_at.strip()):
                errors.append(f"{prefix}.public_onsale_at: must be an ISO datetime if present")
            elif (status or "").strip() != "announced":
                errors.append(f"{prefix}.public_onsale_at: only allowed on an 'announced' event")

        # Matching a performer/venue account does not verify an organizer role.
        identity_key = lambda value: "".join(c for c in unicodedata.normalize("NFKD", value).lower() if c.isalnum()) if isinstance(value, str) else ""
        organizer_identity_keys = {identity_key(event.get(field)) for field in ("artist_name", "venue")} - {""}
        # Optional official organizer and event-end facts.
        organizers = event.get("organizer_names")
        if organizers is not None and (not isinstance(organizers, list) or not organizers or any(
            not isinstance(name, str) or not name.strip() or len(name) > 200 or re.search(r"[<>\r\n]|https?://", name, re.I)
            or re.search(r"^(?:PROMOTED BY VENUE|PROMOTER NOT DEFINED|MISCELLANEOUS PROMOTER|DO NOT USE|UNKNOWN|N/A|NONE|TBA|TBD)$|(?:^|\s)PRICE\s+\d+$|OFFICIAL MAILING LIST|FOR ARTIST, TOUR, FESTIVAL AND PRESALE NEWS", " ".join(name.split()), re.I)
            or identity_key(name) in organizer_identity_keys
            for name in organizers
        )):
            errors.append(f"{prefix}.organizer_names: must contain plain official organization names")
        end_value = event.get("end_datetime_iso")
        if end_value is not None:
            end = parse_iso_datetime(end_value)
            start_value = event.get("datetime_iso")
            start = parse_iso_datetime(start_value) if isinstance(start_value, str) and "T" in start_value else None
            if start and not start.tzinfo:
                try:
                    start = start.replace(tzinfo=ZoneInfo(event.get("timezone", "")))
                except (ValueError, KeyError, TypeError):
                    start = None
            if not isinstance(end_value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})", end_value) or not end or not end.tzinfo or not start or not start.tzinfo or end <= start:
                errors.append(f"{prefix}.end_datetime_iso: requires an explicit event end after the known event start")

        # Optional Ticketmaster buying facts (owner pick 2026-11-06).
        ticket_limit = event.get("ticket_limit")
        if ticket_limit is not None and (isinstance(ticket_limit, bool) or not isinstance(ticket_limit, int) or not 1 <= ticket_limit <= 50):
            errors.append(f"{prefix}.ticket_limit: must be a whole number from 1 to 50")
        if "legal_age_enforced" in event and event.get("legal_age_enforced") is not True:
            errors.append(f"{prefix}.legal_age_enforced: only an explicit true is stored")
        genre = event.get("genre")
        if genre is not None and (not isinstance(genre, str) or not genre.strip() or len(genre) > 40 or genre != " ".join(genre.split())
                or not re.fullmatch(r"[\w &'/.,-]+", genre) or re.fullmatch(r"(?i)undefined|other|miscellaneous|n/a|none|tba|tbd", genre)):
            errors.append(f"{prefix}.genre: must be a plain genre name")

        # Rescheduling history may be unknown; never accept naive datetimes.
        previous_start_date = event.get("previous_start_date")
        if previous_start_date is not None:
            previous = parse_iso_datetime(previous_start_date)
            # Same explicit storage grammar as validPreviousStartDate in the
            # renderer: do not validate a Python-only ISO form that JS omits.
            supported_previous_format = isinstance(previous_start_date, str) and re.fullmatch(
                r"\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2}))?",
                previous_start_date.strip(),
                flags=re.ASCII,
            )
            offset = re.search(r"[+-](\d{2}):?(\d{2})$", previous_start_date.strip()) if supported_previous_format else None
            invalid_offset = offset and (int(offset[1]) > 23 or int(offset[2]) > 59)
            if not supported_previous_format or invalid_offset or (not is_iso_date(previous_start_date) and (
                previous is None or previous.tzinfo is None
            )):
                errors.append(f"{prefix}.previous_start_date: must be an ISO date or datetime with a UTC offset")
        previous_start_timezone = event.get("previous_start_timezone")
        if previous_start_timezone is not None:
            if previous_start_date is None:
                errors.append(f"{prefix}.previous_start_timezone: requires previous_start_date")
            if not isinstance(previous_start_timezone, str) or not previous_start_timezone.strip():
                errors.append(f"{prefix}.previous_start_timezone: must be a non-empty IANA timezone")
            else:
                try:
                    ZoneInfo(previous_start_timezone)
                except (ZoneInfoNotFoundError, ValueError):
                    errors.append(f"{prefix}.previous_start_timezone: unknown IANA timezone")

        # Named Ticketmaster presale windows (nightly field-sync, owner-approved
        # 2026-10-02): verbatim name/start/end only, never a code or a link.
        presales = event.get("presales")
        if presales is not None:
            if not isinstance(presales, list) or not presales:
                errors.append(f"{prefix}.presales: must be a non-empty list if present")
            elif len(presales) > 25:
                errors.append(f"{prefix}.presales: at most 25 windows")
            else:
                for index, window in enumerate(presales):
                    where = f"{prefix}.presales[{index}]"
                    if not isinstance(window, dict) or set(window.keys()) != {"name", "start", "end"}:
                        errors.append(f"{where}: must have exactly name, start and end")
                        continue
                    name = window.get("name")
                    if not isinstance(name, str) or not name.strip() or len(name) > 100:
                        errors.append(f"{where}.name: must be a non-empty string of at most 100 characters")
                    elif PRESALE_UNSAFE_NAME.search(name):
                        errors.append(f"{where}.name: must not carry a code, password or link")
                    start = window.get("start")
                    end = window.get("end")
                    start_dt = parse_iso_datetime(start)
                    end_dt = parse_iso_datetime(end)
                    if not start_dt or not end_dt:
                        errors.append(f"{where}: start and end must be ISO datetimes")
                    elif start_dt.tzinfo is None or end_dt.tzinfo is None:
                        errors.append(f"{where}: start and end must carry a timezone")
                    elif end_dt <= start_dt:
                        errors.append(f"{where}: end must be after start")

        ticketmaster_status_code = event.get("ticketmaster_status_code")
        if ticketmaster_status_code is not None and ticketmaster_status_code not in ALLOWED_TICKETMASTER_STATUS_CODES:
            allowed = ", ".join(sorted(ALLOWED_TICKETMASTER_STATUS_CODES))
            errors.append(
                f"{prefix}.ticketmaster_status_code: invalid '{ticketmaster_status_code}' (allowed: {allowed}; omit the field for a normal sale state)"
            )

        verification_status = event.get("verification_status")
        if verification_status is not None:
            if not isinstance(verification_status, str) or verification_status.strip() == "":
                errors.append(f"{prefix}.verification_status: must be a non-empty string if present")
            elif verification_status.strip() not in ALLOWED_VERIFICATION_STATUSES:
                allowed = ", ".join(sorted(ALLOWED_VERIFICATION_STATUSES))
                errors.append(
                    f"{prefix}.verification_status: invalid '{verification_status}' (allowed: {allowed})"
                )

        tz = event.get("timezone")
        if tz is not None:
            if not isinstance(tz, str) or tz.strip() == "":
                errors.append(f"{prefix}.timezone: must be a non-empty string if present")
            elif "/" not in tz.strip():
                errors.append(f"{prefix}.timezone: expected IANA-like value (e.g., Europe/London), got '{tz}'")

        provider_url_fields = (
            "ticketmaster_url", "seatgeek_url", "vividseats_url",
            *(field for _, field, _ in IMPACT_MARKETPLACE_EVENT_PROVIDERS),
        )
        for url_field in provider_url_fields:
            if not is_http_url(event.get(url_field)):
                errors.append(f"{prefix}.{url_field}: must be http(s) URL or empty")
            elif args.reject_placeholder_urls and is_placeholder_url(event.get(url_field)):
                errors.append(f"{prefix}.{url_field}: placeholder/example URL is not allowed")

        provider_field_pairs = (
            ("ticketmaster", "ticketmaster_url"),
            ("seatgeek", "seatgeek_url"),
            ("vividseats", "vividseats_url"),
            *((provider, field) for provider, field, _ in IMPACT_MARKETPLACE_EVENT_PROVIDERS),
        )
        for provider, url_field in provider_field_pairs:
            value = event.get(url_field)
            if not isinstance(value, str) or not value.strip():
                continue
            parsed = parse_url(value)
            if parsed is None:
                errors.append(f"{prefix}.{url_field}: must be a valid absolute URL")
                continue
            if parsed.scheme.lower() not in {"http", "https"}:
                errors.append(f"{prefix}.{url_field}: must use http or https")
            if not host_allowed_for_provider(parsed.hostname or "", provider):
                allowed = ", ".join(sorted(PROVIDER_URL_HOSTS[provider]))
                errors.append(f"{prefix}.{url_field}: host '{parsed.hostname or ''}' is not allowed for {provider} (allowed: {allowed})")
            if value.strip().startswith("//"):
                errors.append(f"{prefix}.{url_field}: protocol-relative URLs are not allowed")
            if is_placeholder_url(value):
                errors.append(f"{prefix}.{url_field}: placeholder/example URL is not allowed")

        seatgeek_url = event.get("seatgeek_url")
        seatgeek_ok, seatgeek_error = is_seatgeek_event_url(seatgeek_url)
        if not seatgeek_ok:
            errors.append(f"{prefix}.seatgeek_url: {seatgeek_error}")

        provider_seatgeek_url = provider_link_value(event, "seatgeek", "url")
        if provider_seatgeek_url not in (None, ""):
            provider_ok, provider_error = is_seatgeek_event_url(provider_seatgeek_url)
            if not provider_ok:
                errors.append(f"{prefix}.provider_links.seatgeek.url: {provider_error}")
            top_level = seatgeek_url.strip() if isinstance(seatgeek_url, str) else ""
            provider_level = provider_seatgeek_url.strip() if isinstance(provider_seatgeek_url, str) else ""
            if top_level and provider_level and top_level != provider_level:
                errors.append(f"{prefix}.provider_links.seatgeek.url: must match top-level seatgeek_url when both are present")
            elif provider_level and not top_level:
                errors.append(f"{prefix}.provider_links.seatgeek.url: must also be present in top-level seatgeek_url before public CTA use")

        provider_seatgeek_verified = provider_link_value(event, "seatgeek", "verified")
        if isinstance(seatgeek_url, str) and seatgeek_url.strip() and provider_seatgeek_url in (None, "") and provider_seatgeek_verified is True:
            errors.append(f"{prefix}.provider_links.seatgeek.verified: cannot be true when provider_links.seatgeek.url is empty and top-level seatgeek_url is used")
        if provider_seatgeek_url not in (None, "") and provider_seatgeek_verified is True and isinstance(seatgeek_url, str) and seatgeek_url.strip() and provider_seatgeek_url.strip() != seatgeek_url.strip():
            errors.append(f"{prefix}.provider_links.seatgeek.verified: cannot be true for a URL that differs from top-level seatgeek_url")

        vividseats_url = event.get("vividseats_url")
        vividseats_ok, vividseats_error = is_vividseats_event_url(vividseats_url)
        if not vividseats_ok:
            errors.append(f"{prefix}.vividseats_url: {vividseats_error}")

        provider_vividseats_url = provider_link_value(event, "vivid-seats", "url")
        if provider_vividseats_url not in (None, ""):
            provider_ok, provider_error = is_vividseats_event_url(provider_vividseats_url)
            if not provider_ok:
                errors.append(f"{prefix}.provider_links.vivid-seats.url: {provider_error}")
            top_level = vividseats_url.strip() if isinstance(vividseats_url, str) else ""
            provider_level = provider_vividseats_url.strip() if isinstance(provider_vividseats_url, str) else ""
            if top_level and provider_level and top_level != provider_level:
                errors.append(f"{prefix}.provider_links.vivid-seats.url: must match top-level vividseats_url when both are present")
            elif provider_level and not top_level:
                errors.append(f"{prefix}.provider_links.vivid-seats.url: must also be present in top-level vividseats_url before public CTA use")

        provider_vividseats_verified = provider_link_value(event, "vivid-seats", "verified")
        if isinstance(vividseats_url, str) and vividseats_url.strip() and provider_vividseats_url in (None, "") and provider_vividseats_verified is True:
            errors.append(f"{prefix}.provider_links.vivid-seats.verified: cannot be true when provider_links.vivid-seats.url is empty and top-level vividseats_url is used")
        if provider_vividseats_url not in (None, "") and provider_vividseats_verified is True and isinstance(vividseats_url, str) and vividseats_url.strip() and provider_vividseats_url.strip() != vividseats_url.strip():
            errors.append(f"{prefix}.provider_links.vivid-seats.verified: cannot be true for a URL that differs from top-level vividseats_url")

        for provider, url_field, link_key in IMPACT_MARKETPLACE_EVENT_PROVIDERS:
            top_value = event.get(url_field)
            top_ok, top_error = is_impact_marketplace_event_url(top_value, provider)
            if not top_ok:
                errors.append(f"{prefix}.{url_field}: {top_error}")

            link_value = provider_link_value(event, link_key, "url")
            link_verified = provider_link_value(event, link_key, "verified")
            if link_value not in (None, ""):
                link_ok, link_error = is_impact_marketplace_event_url(link_value, provider)
                if not link_ok:
                    errors.append(f"{prefix}.provider_links.{link_key}.url: {link_error}")
                top_url = top_value.strip() if isinstance(top_value, str) else ""
                provider_url = link_value.strip() if isinstance(link_value, str) else ""
                if top_url and provider_url and top_url != provider_url:
                    errors.append(
                        f"{prefix}.provider_links.{link_key}.url: must match top-level {url_field} when both are present"
                    )
                elif provider_url and not top_url:
                    errors.append(
                        f"{prefix}.provider_links.{link_key}.url: must also be present in top-level {url_field} before public CTA use"
                    )
            if link_verified is True:
                if not isinstance(top_value, str) or not top_value.strip():
                    errors.append(
                        f"{prefix}.provider_links.{link_key}.verified: cannot be true when top-level {url_field} is empty"
                    )
                if not isinstance(link_value, str) or not link_value.strip():
                    errors.append(
                        f"{prefix}.provider_links.{link_key}.verified: requires a non-empty provider URL"
                    )
                if not provider_link_value(event, link_key, "event_id"):
                    errors.append(
                        f"{prefix}.provider_links.{link_key}.verified: requires a provider event_id"
                    )

        provider_links = event.get("provider_links")
        event_last_verified_at = event.get("last_verified_at")
        if event_last_verified_at is not None:
            if not is_iso_date(event_last_verified_at):
                errors.append(f"{prefix}.last_verified_at: must be YYYY-MM-DD if present")
        if isinstance(provider_links, dict):
            for provider_key, provider_data in provider_links.items():
                if not isinstance(provider_data, dict):
                    continue
                provider_last_verified_at = provider_data.get("last_verified_at")
                if provider_last_verified_at is not None:
                    if not is_iso_date(provider_last_verified_at):
                        errors.append(
                            f"{prefix}.provider_links.{provider_key}.last_verified_at: must be YYYY-MM-DD if present"
                        )
                    provider_verified = provider_data.get("verified")
                    provider_url = provider_data.get("url")
                    if provider_verified is not True or not isinstance(provider_url, str) or not provider_url.strip():
                        errors.append(
                            f"{prefix}.provider_links.{provider_key}.last_verified_at: requires verified=true and a non-empty url"
                        )
                provider_url = provider_data.get("url")
                link_prefix = f"{prefix}.provider_links.{provider_key}.url"
                if provider_url in (None, ""):
                    continue
                if not isinstance(provider_url, str):
                    errors.append(f"{link_prefix}: must be a string URL when present")
                    continue
                if provider_url.strip().startswith("//"):
                    errors.append(f"{link_prefix}: protocol-relative URLs are not allowed")
                parsed_provider_url = parse_url(provider_url)
                if parsed_provider_url is None:
                    errors.append(f"{link_prefix}: must be a valid absolute URL")
                    continue
                if parsed_provider_url.scheme.lower() not in {"http", "https"}:
                    errors.append(f"{link_prefix}: must use http or https")
                if is_placeholder_url(provider_url):
                    errors.append(f"{link_prefix}: placeholder/example URL is not allowed")

                normalized_provider_key = str(provider_key).strip().lower()
                if normalized_provider_key == "vivid-seats":
                    normalized_provider_key = "vividseats"
                known_provider = normalized_provider_key in PROVIDER_URL_HOSTS
                if known_provider and not host_allowed_for_provider(parsed_provider_url.hostname or "", normalized_provider_key):
                    allowed = ", ".join(sorted(PROVIDER_URL_HOSTS[normalized_provider_key]))
                    errors.append(
                        f"{link_prefix}: host '{parsed_provider_url.hostname or ''}' is not allowed for provider '{provider_key}' "
                        f"(allowed: {allowed})"
                    )

        if args.for_production:
            ticketmaster_url = event.get("ticketmaster_url")
            ticketmaster_event_id = event.get("ticketmaster_event_id")
            if (
                isinstance(ticketmaster_url, str)
                and ticketmaster_url.strip()
                and isinstance(ticketmaster_event_id, str)
                and ticketmaster_event_id.strip()
            ):
                normalized_ticketmaster_url = ticketmaster_url.strip()
                normalized_ticketmaster_event_id = ticketmaster_event_id.strip()
                path_event_id = extract_ticketmaster_event_path_id(normalized_ticketmaster_url)
                # ticketmaster_event_id intentionally remains the public storefront
                # URL path id used by /api/out. A separate
                # ticketmaster_discovery_event_id may be present for Discovery API
                # sync and is not required to appear in the storefront URL.
                if path_event_id is not None:
                    if path_event_id != normalized_ticketmaster_event_id and normalized_ticketmaster_event_id not in normalized_ticketmaster_url:
                        errors.append(
                            f"{prefix}.ticketmaster_event_id: event id '{event_id if isinstance(event_id, str) and event_id.strip() else f'index {i}'}', "
                            f"artist_slug '{slug.strip() if isinstance(slug, str) else ''}', "
                            f"ticketmaster_event_id '{normalized_ticketmaster_event_id}' must match /event/ segment '{path_event_id}' "
                            f"or appear in ticketmaster_url '{normalized_ticketmaster_url}'"
                        )
                elif normalized_ticketmaster_event_id not in normalized_ticketmaster_url:
                    errors.append(
                        f"{prefix}.ticketmaster_event_id: event id '{event_id if isinstance(event_id, str) and event_id.strip() else f'index {i}'}', "
                        f"artist_slug '{slug.strip() if isinstance(slug, str) else ''}', "
                        f"ticketmaster_event_id '{normalized_ticketmaster_event_id}' must appear in ticketmaster_url '{normalized_ticketmaster_url}'"
                    )

        if args.require_affiliate_urls:
            for url_field in ("ticketmaster_url", "seatgeek_url", "vividseats_url"):
                value = event.get(url_field)
                if not isinstance(value, str) or value.strip() == "":
                    errors.append(f"{prefix}.{url_field}: required when --require-affiliate-urls is set")

    if transient_event_names:
        print(
            f"WARNING: transient status text in event_name ({len(transient_event_names)} event(s)). "
            "The page shows it as \"Billed as\"; a sold-out or rescheduled claim goes stale. "
            "Refresh from Ticketmaster or handle at render time; never edit the name by hand.",
            file=sys.stderr,
        )
        for line in transient_event_names[:20]:
            print(f"  - {line}", file=sys.stderr)
        if len(transient_event_names) > 20:
            print(f"  - +{len(transient_event_names) - 20} more", file=sys.stderr)

    if blank_tour_name_by_slug:
        total_blank = sum(len(v) for v in blank_tour_name_by_slug.values())
        print(
            f"WARNING: blank tour_name on indexed artist events "
            f"({total_blank} event(s) across {len(blank_tour_name_by_slug)} artist(s)). "
            "Populate from a verified source or retain the event's provenance status. "
            "Do not infer tour names from URL slugs.",
            file=sys.stderr,
        )
        for slug_value in sorted(blank_tour_name_by_slug):
            ids_for_slug = blank_tour_name_by_slug[slug_value]
            sample = ", ".join(ids_for_slug[:5])
            extra = "" if len(ids_for_slug) <= 5 else f", +{len(ids_for_slug) - 5} more"
            print(f"  - {slug_value}: {len(ids_for_slug)} event(s) (e.g. {sample}{extra})", file=sys.stderr)
        if args.strict_tour_name:
            print(
                "STRICT TOUR_NAME CHECK FAILED: --strict-tour-name requires non-blank tour_name "
                "for indexed artist events.",
                file=sys.stderr,
            )
            for slug_value in sorted(blank_tour_name_by_slug):
                print(f"  - {slug_value}: {len(blank_tour_name_by_slug[slug_value])} blank tour_name event(s)", file=sys.stderr)
            errors.append("indexed artists contain events with blank tour_name under --strict-tour-name")

    if errors:
        print("VALIDATION FAILED:", file=sys.stderr)
        for e in errors:
            print(f"- {e}", file=sys.stderr)
        return 1

    print(f"OK: {len(data)} events validated.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
