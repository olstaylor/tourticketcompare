-- Shows by lowest listed price band, 15 tours, US 2027 shows. Run read-only against D1 on 2026-12-07.
-- Reading = latest observed_date >= 2026-12-05 for each show and site (USD); price = MIN(low_price_last) that day;
-- keep $10 <= price < $1000; US = event_price_timing_events.country 'United States Of America', lifecycle 'scheduled', event_start_at >= 2027-01-01.
-- Bands <75, 75-149, 150-249, 250+. Tours with 8+ priced shows on the site are reported. Same query for every tour.
WITH l AS (SELECT event_id, provider, MAX(observed_date) d FROM provider_pricing_daily WHERE observed_date>='2026-12-05' AND currency='USD' GROUP BY 1,2),
r AS (SELECT p.artist_slug a, p.provider prov, p.event_id, MIN(p.low_price_last) price FROM l JOIN provider_pricing_daily p ON p.event_id=l.event_id AND p.provider=l.provider AND p.observed_date=l.d AND p.currency='USD' GROUP BY 1,2,3),
e AS (SELECT r.a, r.prov, r.event_id, r.price FROM r JOIN event_price_timing_events t ON t.event_id=r.event_id WHERE t.country='United States Of America' AND t.lifecycle='scheduled' AND t.event_start_at>='2027-01-01' AND r.price>=10 AND r.price<1000)
SELECT a, prov, COUNT(*) shows, SUM(price<75) u75, SUM(price>=75 AND price<150) b75, SUM(price>=150 AND price<250) b150, SUM(price>=250) o250 FROM e GROUP BY 1,2 HAVING shows>=8 ORDER BY a, prov;
