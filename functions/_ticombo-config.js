// Ticombo (Partnerize) runtime gate shared by the page renderers, /api/shows
// and /api/out. Dark unless TICOMBO_PUBLIC_ENABLED=true AND a camref is set.
// The camref identifies our Partnerize campaign; it is not a secret.
export function ticomboCamref(env = {}) {
  const value = String(env?.TICOMBO_CAMREF || "").trim().slice(0, 40);
  return /^[A-Za-z0-9]{6,30}$/.test(value) ? value : "";
}

export function ticomboEnabled(env = {}) {
  return String(env?.TICOMBO_PUBLIC_ENABLED || "").trim().toLowerCase() === "true" && Boolean(ticomboCamref(env));
}
