# Method (run 2026-12-21 via the Cloudflare D1 API, database tourticketcompare-demand)

1. Country per event: `SELECT event_id, MAX(country) FROM event_price_timing_events GROUP BY event_id`. Keep `United States Of America`.
2. For each provider (`vivid-seats`, `ticketnetwork`, `stubhub-international`) and each window (base 2026-11-18..20, end 2026-12-18..20):
   `SELECT event_id, artist_slug, observed_date, low_price_last, event_date FROM provider_pricing_daily WHERE provider = ? AND currency = 'USD' AND observed_date BETWEEN ? AND ? AND low_price_last > 0 AND event_date >= '2026-12-27'`.
3. Per event and site, a window needs 2+ of its 3 days; the reading is the median of those days (mean of the middle two for an even count).
4. Keep a comparison only if both readings are under $1,000. Change = (end - base) / base. Within 2% counts as about the same.
5. Totals, site rows and artist rows come from those comparisons. An artist is named when it has 8+ dates, a median change of 5% or more in size, 2+ sites with 5+ dates, and the same sign on every such site.
Gates on 2026-12-21: 4,794 comparisons (1,000+ needed), 151 artists (50+), largest artist share 2.2% (20% max), newest snapshot 2026-12-21, all three providers present.
