#!/usr/bin/env node
// The artist page's city and night list: which figure a closed row may state,
// how nights group and how the bars scale (functions/_tour-nights.js).
import assert from "node:assert/strict";
import { barScale, groupNights, lowestNight, nightPrice } from "../functions/_tour-nights.js";
import { derivePriceGauge } from "../functions/_event-price-range.js";
import { cheapestAcrossDates, deriveCityDatePrices } from "../functions/_artist-city-prices.js";

const show = (id, city, venue, prices, country = "United States") => ({ id, city, venue, country, dateTimeISO: `2027-04-${id.padStart(2, "0")}T20:00:00Z`, prices });
const specs = (item) => Object.entries(item.prices).map(([provider, [price, currency = "USD"]]) => ({ provider, name: provider, href: "/api/out?x", priceAmount: String(price), priceAsOf: "x", lane: { price, currency, fetchedAt: "2026-12-29T00:00:00Z" } }));
const rowsFor = (shows) => deriveCityDatePrices(shows, { ctaSpecsFor: specs, wasChecked: () => true, leaveOutVividNonUs: true }).rows;

const nights = [
  show("1", "Glendale", "Dome", { ticketnetwork: [19.55], "stubhub-international": [18.84] }),
  show("2", "Glendale", "Dome", { "stubhub-international": [18.06], "vivid-seats": [30] }),
  show("3", "Dallas", "Bowl", { "stubhub-international": [50], "ticket-liquidator": [55] }),
  show("4", "Glendale", "Dome", {}),
  show("5", "London", "Arena", { "vivid-seats": [20], ticketnetwork: [130] }, "United Kingdom"),
  show("6", "Glendale", "Theatre", { ticketnetwork: [900] })
];
const rows = rowsFor(nights);

const groups = groupNights(nights);
assert.deepEqual(groups.map((g) => [g.city, g.venue, g.shows.length]), [["Glendale", "Dome", 3], ["Dallas", "Bowl", 1], ["London", "Arena", 1], ["Glendale", "Theatre", 1]], "one group per venue, in date order");
assert.equal(groupNights([{ id: "a" }, { id: "b" }]).length, 2, "nights with no place on record are never merged");

assert.equal(nightPrice(rows[0])?.provider, "ticketnetwork", "StubHub's before-fee figure is not named over a cheaper total");
assert.equal(nightPrice(rows[2]), null, "no seller is named against one whose fees are unknown");
assert.equal(nightPrice(rows[4])?.price, 130, "Vivid Seats is not ranked outside the US and Canada");

assert.equal(lowestNight([rows[0], rows[1], rows[3]])?.price, 19.55, "the city's lowest allows for StubHub's fees across nights");
assert.equal(lowestNight([rows[0], rows[2]]), null, "a night that cannot be named leaves the city unnamed");
assert.equal(lowestNight([rows[3]]), null, "no price, no figure");
const euro = rowsFor([show("7", "Glendale", "Dome", { ticketnetwork: [10, "EUR"] })])[0];
assert.equal(lowestNight([rows[0], euro]), null, "currencies are never compared");

// Vivid Seats outside the US and Canada is not ranked against other sellers'
// nights, even where it is a night's only price (Erasure, 2 Jan 2027).
const vividOnly = [show("8", "London", "Arena", { "vivid-seats": [95] }, "United Kingdom"), show("9", "London", "Arena", { "vivid-seats": [90] }, "United Kingdom")];
const abroad = rowsFor([...vividOnly, show("10", "London", "Arena", { ticketnetwork: [130] }, "United Kingdom"), show("11", "Paris", "Hall", { ticketnetwork: [140] }, "France")]);
assert.equal(nightPrice(abroad[0])?.price, 95, "the one seller on a night is still shown");
assert.equal(lowestNight(abroad.slice(0, 3)), null, "a city mixing the two names no lowest");
assert.equal(lowestNight(abroad.slice(0, 2))?.price, 90, "Vivid Seats alone is ranked with itself");
assert.deepEqual(cheapestAcrossDates(abroad).map((pick) => [pick.lane.price, pick.pricedDates]), [[130, 2]], "the cheapest night comes from the prices that can be compared");
assert.equal(cheapestAcrossDates(rowsFor(vividOnly))[0].lane.price, 90, "a tour priced by Vivid Seats alone keeps its cheapest night");

const scale = barScale(rows);
assert.equal(scale.height(rows[5]), 1, "the dearest night fills the bar");
assert.equal(scale.caps.get("USD")?.cut, true, "a capped scale is reported so the page can say so");
assert.equal(scale.height(rows[2]), 0, "a night with no figure has no height");
assert.ok(scale.height(rows[0]) >= 0.06 && scale.height(rows[0]) < scale.height(rows[4]), "a cheaper night is a shorter bar");
assert.equal(barScale([]).caps.size, 0);

// The show page's gauge: today's price between that seller's own 30-day low and high.
const now = Date.parse("2026-12-29T12:00:00Z");
const day = (back) => new Date(now - back * 86400000).toISOString().slice(0, 10);
const history = (prices, currency = "USD") => ({ sites: [{ provider: "vivid-seats", currency, points: prices.map((price, i) => ({ day: day(prices.length - i), price })) }] });
const lane = { provider: "vivid-seats", price: 120, currency: "USD" };
const gauge = derivePriceGauge(lane, history([100, 110, 120, 130, 140, 150, 200]), now);
assert.deepEqual([gauge.low, gauge.high, gauge.position], [100, 200, 0.2]);
assert.equal(derivePriceGauge({ ...lane, price: 90 }, history([100, 110, 120, 130, 140, 150, 200]), now).position, 0, "a new low sits at the low end");
assert.equal(derivePriceGauge(lane, history([100, 110, 200]), now), null, "too few days, no gauge");
assert.equal(derivePriceGauge(lane, history(Array(9).fill(120)), now), null, "a price that never moved has no scale");
assert.equal(derivePriceGauge(lane, history([100, 110, 120, 130, 140, 150, 200], "GBP"), now), null, "another currency's history is not used");
assert.equal(derivePriceGauge(null, history([1, 2, 3, 4, 5, 6, 7]), now), null);
console.log("tour-nights: all assertions passed");
