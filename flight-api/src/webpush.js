// Notifications web (« push ») envoyées par le relais, sans bibliothèque : seulement l'API WebCrypto de Cloudflare.
// - Chiffrement du message pour un seul appareil : RFC 8291 (« aes128gcm ») ; le service d'envoi du navigateur (Google,
//   Apple, Mozilla…) ne peut pas le lire.
// - Signature du relais (VAPID) : RFC 8292 ; la clé privée est un secret du Worker (VAPID_PRIVATE_KEY), jamais dans le code.

const encoder = new TextEncoder();
const RECORD_SIZE = 4096;
// Un message tient dans un seul bloc : 4096 octets moins l'en-tête de chiffrement et le marqueur de fin.
export const MAX_PLAINTEXT = 3993;

export function toBase64Url(bytes) {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(value) {
  const text = atob(String(value).replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(String(value).length / 4) * 4, "="));
  return Uint8Array.from(text, char => char.charCodeAt(0));
}

function concat(...parts) {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

async function hmac(key, data) {
  const imported = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", imported, data));
}

// HKDF en deux temps (RFC 5869), pour une sortie de 32 octets au plus.
const extract = (salt, ikm) => hmac(salt, ikm);
const expand = async (prk, info, length) => (await hmac(prk, concat(info, Uint8Array.of(1)))).slice(0, length);

// Clé publique « brute » (65 octets, 0x04 | x | y) vers ses coordonnées JWK.
function publicCoordinates(raw) {
  if (raw.length !== 65 || raw[0] !== 4) throw new Error("clé publique P-256 attendue");
  return { x: toBase64Url(raw.slice(1, 33)), y: toBase64Url(raw.slice(33)) };
}

// options.senderKeys et options.salt : seulement pour les tests (exemple de la RFC 8291) ; sinon, tirés au hasard.
export async function encryptPush(keys, plaintext, options = {}) {
  const receiverPublic = fromBase64Url(keys?.p256dh);
  const authSecret = fromBase64Url(keys?.auth);
  if (authSecret.length !== 16) throw new Error("secret d’authentification de 16 octets attendu");
  if (plaintext.length > MAX_PLAINTEXT) throw new Error("message trop long");
  const senderKeys = options.senderKeys || await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const senderPublic = new Uint8Array(await crypto.subtle.exportKey("raw", senderKeys.publicKey));
  const receiverKey = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", ...publicCoordinates(receiverPublic) },
    { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: receiverKey }, senderKeys.privateKey, 256));
  const ikm = await expand(await extract(authSecret, shared), concat(encoder.encode("WebPush: info\0"), receiverPublic, senderPublic), 32);
  const salt = options.salt || crypto.getRandomValues(new Uint8Array(16));
  const prk = await extract(salt, ikm);
  const contentKey = await expand(prk, encoder.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await expand(prk, encoder.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", contentKey, { name: "AES-GCM" }, false, ["encrypt"]);
  // 0x02 : dernier (et seul) bloc, sans remplissage.
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce, tagLength: 128 }, key, concat(plaintext, Uint8Array.of(2))));
  const header = new Uint8Array(21);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE);
  header[20] = senderPublic.length;
  return concat(header, senderPublic, sealed);
}

// En-tête « Authorization » signé par le relais, valable 12 heures, pour le seul service d'envoi visé.
export async function vapidAuthorization(endpoint, { publicKey, privateKey, subject }, now = Date.now()) {
  const raw = fromBase64Url(publicKey);
  const key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", d: privateKey, ...publicCoordinates(raw) },
    { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const part = value => toBase64Url(encoder.encode(JSON.stringify(value)));
  const unsigned = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })}`;
  const signature = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, encoder.encode(unsigned)));
  return `vapid t=${unsigned}.${toBase64Url(signature)}, k=${publicKey}`;
}

// Services d'envoi des navigateurs : le relais n'écrit jamais ailleurs (sinon, n'importe qui pourrait s'en servir pour
// envoyer des requêtes à l'adresse de son choix).
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.notify\.windows\.com$/, /^push\.services\.mozilla\.com$/];
export function isPushEndpoint(value) {
  try {
    const url = new URL(String(value));
    return url.protocol === "https:" && !url.port && PUSH_HOSTS.some(host => host.test(url.hostname)) && String(value).length <= 1000;
  } catch {
    return false;
  }
}

// Renvoie le code HTTP du service d'envoi : 201 envoyé, 404 ou 410 appareil désabonné (à oublier).
export async function sendPush(subscription, message, vapid, { ttl = 12 * 3600, now = Date.now(), fetcher = fetch } = {}) {
  if (!isPushEndpoint(subscription?.endpoint)) throw new Error("adresse d’envoi refusée");
  const body = await encryptPush(subscription.keys, encoder.encode(JSON.stringify(message)));
  const response = await fetcher(subscription.endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapidAuthorization(subscription.endpoint, vapid, now),
      "Content-Encoding": "aes128gcm",
      "Content-Type": "application/octet-stream",
      TTL: String(ttl),
      Urgency: "normal"
    },
    body
  });
  return response.status;
}
