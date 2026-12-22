// One layout for every Tour Ticket Compare email (price-drop alerts and their
// confirmation, artist date alerts, the weekly digest), so they look and read
// alike and the plain-text part always matches the HTML part.
//
// Built from launch/brand/brand-guide.md: Ink, Forest, Rust and Cream, a serif
// headline over plain sans body text, Rust only for the key number. Written for
// mail clients, not browsers: nested tables, inline styles, no images (so
// nothing is blocked, and there is nothing to load), a 560px column that goes
// full width on a phone, a bulletproof button with a 44px+ tap target, light and
// dark colour schemes (prefers-color-scheme for Apple Mail and most mobile
// clients, [data-ogsc]/[data-ogsb] for Outlook.com), and a Word-engine wrapper
// for desktop Outlook. Every value is escaped here, so callers pass plain text.
//
// renderEmail(spec) -> { html, text }. Spec:
//   subject, preheader       inbox text (preheader is hidden in the body)
//   kicker                   small label above the headline, e.g. "Price drop"
//   headline, sub            artist or title, then one muted line (place, date)
//   hero                     { value, caption, detail }: the one number to see
//   lines                    [paragraph]
//   items                    [{ title, detail, href, textLine }]
//   moreLine, moreText       line after the items, e.g. "and 3 more" (moreText: plain-text variant)
//   cta                      { label, href }: one button
//   notes                    [small muted caveat]
//   footer                   { why, links: [{ label, textLabel, href }],
//                              independence, postal }

export const BRAND = Object.freeze({
  ink: "#101411",
  forest: "#24483a",
  rust: "#d75b2f",
  deepRust: "#8f341e",
  cream: "#fffaf0",
  stone: "#ebe2d1",
  line: "#d8d0c0",
  muted: "#4a524a"
});

const DARK = Object.freeze({ page: "#0b0e0c", card: "#171d19", text: "#fffaf0", muted: "#b9c0b6", line: "#2f3a33", panel: "#1f2822", rust: "#f07a4c", link: "#9fd0b8", kicker: "#f0a98a" });

const SERIF = "Georgia,'Times New Roman',Times,serif";
const SANS = "Arial,Helvetica,sans-serif";
const SITE = "https://tourticketcompare.com";

const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const css = `
:root{color-scheme:light dark;supported-color-schemes:light dark}
body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
table,td{mso-table-lspace:0;mso-table-rspace:0}
img{border:0;outline:none}
a{text-decoration:underline}
@media only screen and (max-width:600px){
.outer{padding:0!important}
.wrap{width:100%!important;max-width:100%!important}
.pad{padding-left:20px!important;padding-right:20px!important}
.hero-value{font-size:44px!important}
.btn{width:100%!important}
.btn-a{display:block!important;text-align:center!important}
.h1{font-size:24px!important}
}
@media (prefers-color-scheme:dark){
.bg-page{background:${DARK.page}!important}
.bg-card{background:${DARK.card}!important;border-color:${DARK.line}!important}
.bg-panel{background:${DARK.panel}!important}
.t-ink{color:${DARK.text}!important}
.t-muted{color:${DARK.muted}!important}
.t-kicker{color:${DARK.kicker}!important}
.t-rust{color:${DARK.rust}!important}
.t-link{color:${DARK.link}!important}
.b-line{border-color:${DARK.line}!important}
.btn-td{background:${BRAND.cream}!important}
.btn-a{color:${BRAND.ink}!important}
}
[data-ogsc] .t-ink{color:${DARK.text}!important}
[data-ogsc] .t-muted{color:${DARK.muted}!important}
[data-ogsc] .t-kicker{color:${DARK.kicker}!important}
[data-ogsc] .t-rust{color:${DARK.rust}!important}
[data-ogsc] .t-link{color:${DARK.link}!important}
[data-ogsc] .btn-a{color:${BRAND.ink}!important}
[data-ogsb] .bg-page{background:${DARK.page}!important}
[data-ogsb] .bg-card{background:${DARK.card}!important}
[data-ogsb] .bg-panel{background:${DARK.panel}!important}
[data-ogsb] .btn-td{background:${BRAND.cream}!important}
`.replace(/\n/g, "");

const p = (text, { size = 16, color = BRAND.ink, cls = "t-ink", margin = "0 0 16px", weight = "normal" } = {}) =>
  `<p class="${cls}" style="margin:${margin};font-family:${SANS};font-size:${size}px;line-height:1.5;font-weight:${weight};color:${color}">${esc(text)}</p>`;

function heroHtml(hero) {
  if (!hero) return "";
  return `<table role="presentation" class="bg-panel" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BRAND.cream}" style="margin:0 0 20px;background:${BRAND.cream};border-left:4px solid ${BRAND.rust}"><tr><td style="padding:14px 18px">`
    + `<div class="hero-value t-rust" style="font-family:${SERIF};font-size:52px;line-height:1.05;font-weight:bold;color:${BRAND.rust}">${esc(hero.value)}</div>`
    + (hero.caption ? `<div class="t-ink" style="margin-top:6px;font-family:${SANS};font-size:16px;line-height:1.4;font-weight:bold;color:${BRAND.ink}">${esc(hero.caption)}</div>` : "")
    + (hero.detail ? `<div class="t-muted" style="margin-top:4px;font-family:${SANS};font-size:14px;line-height:1.4;color:${BRAND.muted}">${esc(hero.detail)}</div>` : "")
    + `</td></tr></table>`;
}

function itemsHtml(items, moreLine) {
  if (!items?.length && !moreLine) return "";
  const rows = (items || []).map((item) => {
    const title = item.href
      ? `<a class="t-link" href="${esc(item.href)}" style="color:${BRAND.forest};text-decoration:underline">${esc(item.title)}</a>`
      : esc(item.title);
    return `<tr><td class="b-line" style="padding:12px 0;border-top:1px solid ${BRAND.line}"><div class="t-ink" style="font-family:${SANS};font-size:16px;line-height:1.4;font-weight:bold;color:${BRAND.ink}">${title}</div>`
      + (item.detail ? `<div class="t-muted" style="margin-top:2px;font-family:${SANS};font-size:14px;line-height:1.4;color:${BRAND.muted}">${esc(item.detail)}</div>` : "")
      + `</td></tr>`;
  });
  if (moreLine) rows.push(`<tr><td class="b-line t-muted" style="padding:12px 0;border-top:1px solid ${BRAND.line};font-family:${SANS};font-size:14px;color:${BRAND.muted}">${esc(moreLine)}</td></tr>`);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px">${rows.join("")}</table>`;
}

function ctaHtml(cta) {
  if (!cta) return "";
  return `<table role="presentation" class="btn" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 20px"><tr><td class="btn-td" align="center" bgcolor="${BRAND.ink}" style="background:${BRAND.ink};border-radius:8px"><a class="btn-a" href="${esc(cta.href)}" style="display:inline-block;padding:15px 28px;font-family:${SANS};font-size:16px;line-height:1.2;font-weight:bold;color:${BRAND.cream};text-decoration:none;border-radius:8px">${esc(cta.label)}</a></td></tr></table>`;
}

function footerHtml(footer) {
  if (!footer) return "";
  const small = (text) => `<p class="t-muted" style="margin:0 0 8px;font-family:${SANS};font-size:12px;line-height:1.6;color:${BRAND.muted}">${text}</p>`;
  const links = (footer.links || []).map((l) => `<a class="t-link" href="${esc(l.href)}" style="color:${BRAND.forest};text-decoration:underline">${esc(l.label)}</a>`).join(" &nbsp;&middot;&nbsp; ");
  return [footer.why ? small(esc(footer.why)) : "", links ? small(links) : "", footer.independence ? small(esc(footer.independence)) : "", footer.postal ? small(esc(footer.postal)) : ""].join("");
}

export function renderEmail(spec) {
  const { subject, preheader = "", kicker, headline, sub, hero, lines = [], items, moreLine, moreText, cta, notes = [], footer } = spec;
  const filler = "&nbsp;&zwnj;".repeat(70);

  const body = [
    kicker ? `<p class="t-kicker" style="margin:0 0 8px;font-family:${SANS};font-size:12px;line-height:1.2;font-weight:bold;letter-spacing:0.08em;text-transform:uppercase;color:${BRAND.deepRust}">${esc(kicker)}</p>` : "",
    headline ? `<h1 class="h1 t-ink" style="margin:0 0 6px;font-family:${SERIF};font-size:28px;line-height:1.2;font-weight:bold;color:${BRAND.ink}">${esc(headline)}</h1>` : "",
    sub ? p(sub, { size: 15, color: BRAND.muted, cls: "t-muted", margin: "0 0 20px" }) : `<div style="height:12px;line-height:12px">&nbsp;</div>`,
    heroHtml(hero),
    lines.map((line) => p(line)).join(""),
    itemsHtml(items, moreLine),
    ctaHtml(cta),
    notes.map((note) => p(note, { size: 13, color: BRAND.muted, cls: "t-muted", margin: "0 0 12px" })).join("")
  ].join("");

  const html = `<!DOCTYPE html><html lang="en" xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><meta http-equiv="X-UA-Compatible" content="IE=edge" /><meta name="color-scheme" content="light dark" /><meta name="supported-color-schemes" content="light dark" /><title>${esc(subject)}</title><!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]--><style>${css}</style></head>`
    + `<body class="bg-page" style="margin:0;padding:0;background:${BRAND.cream};word-spacing:normal">`
    + `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${BRAND.cream};opacity:0">${esc(preheader)}${filler}</div>`
    + `<table role="presentation" class="bg-page" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BRAND.cream}" style="background:${BRAND.cream}"><tr><td class="outer" align="center" style="padding:24px 12px">`
    + `<!--[if mso]><table role="presentation" width="560" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->`
    + `<table role="presentation" class="wrap" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%">`
    + `<tr><td bgcolor="${BRAND.ink}" class="pad" style="background:${BRAND.ink};padding:16px 28px;border-top:4px solid ${BRAND.rust};border-radius:12px 12px 0 0"><a href="${SITE}" style="font-family:${SERIF};font-size:20px;line-height:1.2;font-weight:bold;color:${BRAND.cream};text-decoration:none">Tour <span style="color:${BRAND.rust}">Ticket</span> Compare</a></td></tr>`
    + `<tr><td class="bg-card pad" bgcolor="#ffffff" style="background:#ffffff;padding:28px 28px 8px;border:1px solid ${BRAND.line};border-top:0;border-radius:0 0 12px 12px">${body}</td></tr>`
    + `<tr><td class="pad" style="padding:20px 28px 0">${footerHtml(footer)}</td></tr>`
    + `</table><!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>`;

  const text = [
    kicker ? kicker.toUpperCase() : "",
    headline || "",
    sub || "",
    ...(hero ? ["", hero.value, hero.caption || "", hero.detail || ""].filter((l, i) => i === 0 || l) : []),
    ...lines.flatMap((line) => ["", line]),
    ...(items?.length ? [""] : []),
    ...(items || []).flatMap((item) => [`- ${item.textLine || [item.title, item.detail].filter(Boolean).join(": ")}`, ...(item.href ? [`  ${item.href}`] : [])]),
    ...(moreLine ? [`- ${moreText || moreLine}`] : []),
    ...(cta ? ["", `${cta.label}: ${cta.href}`] : []),
    ...notes.flatMap((note) => ["", note]),
    "",
    "--",
    ...(footer?.why ? [footer.why] : []),
    ...(footer?.links || []).map((l) => `${l.textLabel || l.label}: ${l.href}`),
    ...(footer?.independence ? [footer.independence] : []),
    ...(footer?.postal ? [footer.postal] : [])
  ].filter((line, i, all) => !(line === "" && (i === 0 || all[i - 1] === ""))).join("\n");

  return { html, text };
}
