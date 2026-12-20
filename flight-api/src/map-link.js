// Liens courts de Google Maps (M5) : donne le lieu exact, sans passer par un service public inconnu.
// Le relais ne lit que l'adresse de redirection. Il ne contacte que les deux adresses de liens courts de Google, jamais une
// adresse choisie par la personne : sinon, n'importe qui pourrait s'en servir pour visiter d'autres sites à sa place.

const MAX_PLACE = 300;

// Le lien court nettoyé (sans paramètres de suivi), ou null si ce n'en est pas un.
export function readShortLink(value) {
  let url;
  try { url = new URL(String(value || "").trim()); } catch { return null; }
  if (!["https:", "http:"].includes(url.protocol) || url.port || url.username || url.password) return null;
  const isShort = (url.hostname === "maps.app.goo.gl" && /^\/[\w-]{6,40}$/.test(url.pathname))
    || (url.hostname === "goo.gl" && /^\/maps\/[\w-]{6,40}$/.test(url.pathname));
  return isShort ? `https://${url.hostname}${url.pathname}` : null;
}

function coordinates(latitude, longitude) {
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? `${latitude},${longitude}` : null;
}

// « 48.63,-1.51 » si la longue adresse contient le point exact, sinon l'adresse écrite ou le nom du lieu, sinon null.
export function placeFromUrl(value) {
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.hostname === "consent.google.com") {
    const next = url.searchParams.get("continue");
    return next ? placeFromUrl(next) : null;
  }
  if (url.protocol !== "https:" || !/^(?:www\.|maps\.)?google\.(?:com|[a-z]{2}|com?\.[a-z]{2})$/.test(url.hostname)) return null;
  const read = match => (match ? coordinates(Number(match[1]), Number(match[2])) : null);
  const text = (url.searchParams.get("q") || url.searchParams.get("query") || "").replace(/^loc:/, "").trim();
  let name = "";
  try { name = decodeURIComponent((url.pathname.match(/^\/maps\/(?:place|search)\/([^/@]+)/)?.[1] || "").replace(/\+/g, " ")).trim(); } catch { /* nom illisible */ }
  const number = "(-?\\d{1,3}(?:\\.\\d+)?)";
  // Le lieu (!3d… !4d…) avant « @ », qui n'est que le centre de l'écran au moment du partage.
  return read(url.href.match(new RegExp(`!3d${number}!4d${number}`)))
    || read(text.match(new RegExp(`^${number},\\s*${number}$`)))
    || read(name.match(new RegExp(`^${number},\\s*${number}$`)))
    || text.slice(0, MAX_PLACE)
    || read(url.pathname.match(new RegExp(`@${number},${number}`)))
    || name.slice(0, MAX_PLACE)
    || null;
}

export async function resolveShortLink(link) {
  let current = link;
  for (let hop = 0; hop < 3 && current; hop += 1) {
    // Avec l'identité d'un navigateur complet, Google renvoie une page au lieu d'une redirection.
    const response = await fetch(current, { redirect: "manual", headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(5000) });
    await response.body?.cancel();
    if (response.status >= 500 || response.status === 429) throw new Error(`HTTP ${response.status}`);
    const location = response.headers.get("Location");
    if (!location) return null;
    const next = new URL(location, current).href;
    current = readShortLink(next);
    if (!current) return placeFromUrl(next);
  }
  return null;
}
