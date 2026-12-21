import { readShortLink, resolveShortLink } from "./map-link.js";
import { FlightQuota, personFromIp } from "./quota.js";
import { channelHash, cleanReminders, cleanSubscription, isChannelToken, isDeviceId, isTripKey, PushReminders } from "./rappels.js";

export { FlightQuota, PushReminders };

const MAX_BODY = 1000; // caractères : une vraie demande en fait moins de 100
const MAX_REMINDERS_BODY = 16000; // adresse d'envoi et 20 rappels au plus
const DAY_MS = 24 * 60 * 60 * 1000;
const REFUSALS = {
  person: "Tu as fait beaucoup de recherches de vol aujourd’hui. Réessaie demain, ou remplis le vol à la main.",
  day: "La recherche de vol a atteint sa limite du jour. Réessaie demain, ou remplis le vol à la main.",
  month: "La recherche de vol a atteint sa limite du mois. Remplis le vol à la main."
};

const jsonHeaders = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };

export default {
  // Toutes les 15 minutes (wrangler.toml, [triggers]) : les rappels arrivés à leur heure partent.
  async scheduled(controller, env, ctx) {
    if (!env.PUSH_REMINDERS) return;
    ctx.waitUntil(callReminders(env, { action: "due", now: Date.now() })
      .then(result => console.log("Rappels :", JSON.stringify(result)))
      .catch(error => console.error("Rappels non envoyés :", error instanceof Error ? error.message : String(error))));
  },

  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(value => value.trim()).filter(Boolean);
    const cors = allowed.includes(origin) ? {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    } : {};
    const respond = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...jsonHeaders, ...cors } });

    if (request.method === "OPTIONS") {
      if (!allowed.includes(origin)) return respond({ error: "Origine non autorisée." }, 403);
      return new Response(null, { status: 204, headers: cors });
    }
    if (!allowed.includes(origin)) return respond({ error: "Origine non autorisée." }, 403);
    const url = new URL(request.url);
    const isMapLink = url.pathname === "/api/map-link";
    const isReminders = url.pathname === "/api/reminders";
    if (request.method !== "POST" || (!isMapLink && !isReminders && url.pathname !== "/api/flight-search")) return respond({ error: "Adresse introuvable." }, 404);
    if (!isMapLink && !isReminders && !env.RAPIDAPI_KEY) return respond({ error: "Le service de recherche n’est pas encore configuré." }, 503);

    if (!env.FLIGHT_QUOTA) return respond({ error: "Le service de recherche n’est pas encore configuré." }, 503);

    let input;
    try {
      const body = await request.text();
      if (body.length > (isReminders ? MAX_REMINDERS_BODY : MAX_BODY)) return respond({ error: "Requête trop grosse." }, 413);
      input = JSON.parse(body);
      if (!input || typeof input !== "object") throw new Error("objet attendu");
    } catch { return respond({ error: "Requête invalide." }, 400); }
    if (isMapLink) return answerMapLink(input, request, env, respond);
    if (isReminders) return answerReminders(input, request, env, respond);
    const flightNumber = String(input.flightNumber || "").toUpperCase().replace(/[\s-]+/g, "");
    const date = String(input.date || "");
    if (!/^[A-Z0-9]{3,10}$/.test(flightNumber) || !isSearchableDate(date)) {
      return respond({ error: "Indique un numéro de vol et une date valides." }, 400);
    }

    // Compté avant d'appeler le fournisseur. Compteur injoignable : on refuse, plutôt que de chercher sans limite.
    const key = `${flightNumber}:${date}`;
    let quota;
    try {
      quota = await callQuota(env, "tous", { action: "ask", person: personFromIp(request.headers.get("CF-Connecting-IP")), key });
    } catch (error) {
      console.error("Flight quota unavailable:", error instanceof Error ? error.message : String(error));
      return respond({ error: "La recherche de vol n’est pas disponible pour le moment. Remplis le vol à la main." }, 503);
    }
    if (quota.answer) return respond(quota.answer);
    if (!quota.allowed) return respond({ error: REFUSALS[quota.refused] || REFUSALS.day }, 429);
    // Une bonne réponse resservie quelques minutes : refaire la même recherche ne consomme rien.
    const answerAndKeep = async answer => {
      await callQuota(env, "tous", { action: "keep", key, answer }).catch(() => {});
      return respond(answer);
    };

    try {
      const providerUrl = `https://aerodatabox.p.rapidapi.com/flights/number/${encodeURIComponent(flightNumber)}/${date}?dateLocalRole=Departure`;
      const upstream = await fetch(providerUrl, {
        headers: { "X-RapidAPI-Key": env.RAPIDAPI_KEY, "X-RapidAPI-Host": "aerodatabox.p.rapidapi.com", "Accept": "application/json" }
      });
      if (!upstream.ok) {
        const providerBody = (await upstream.text()).trim();
        let providerMessage = "";
        if (providerBody) {
          try {
            const parsedError = JSON.parse(providerBody);
            providerMessage = String(parsedError.message || parsedError.error || parsedError.detail || "");
          } catch {
            providerMessage = providerBody.slice(0, 240);
          }
        }
        if (env.RAPIDAPI_KEY && providerMessage) providerMessage = providerMessage.split(env.RAPIDAPI_KEY).join("[clé masquée]");
        const error = upstream.status === 401 || upstream.status === 403
          ? "RapidAPI refuse la requête : vérifie l’abonnement AeroDataBox et la clé enregistrée dans Cloudflare."
          : upstream.status === 429
            ? "La limite de recherches RapidAPI est atteinte."
            : upstream.status === 400
              ? "AeroDataBox refuse les paramètres de recherche."
              : "Le fournisseur n’a pas pu répondre à la recherche.";
        const detail = [`HTTP ${upstream.status}`, providerMessage].filter(Boolean).join(" · ");
        console.warn("AeroDataBox request returned an error:", detail);
        return respond({ error, detail }, upstream.status === 429 ? 429 : 502);
      }
      if (upstream.status === 204) {
        return answerAndKeep({
          results: [],
          message: "Aucune donnée de vol trouvée pour ce numéro à cette date. Vérifie le numéro et la date ; la disponibilité dépend aussi de la couverture et de l’offre AeroDataBox."
        });
      }
      const responseText = await upstream.text();
      if (!responseText.trim()) {
        console.warn("AeroDataBox returned an empty response:", upstream.status, upstream.headers.get("content-type") || "no content type");
        return respond({
          results: [],
          message: `AeroDataBox a renvoyé une réponse vide (HTTP ${upstream.status}). Vérifie que l’abonnement RapidAPI donne accès à l’endpoint Flight API utilisé.`
        });
      }

      let payload;
      try {
        payload = JSON.parse(responseText);
      } catch {
        const contentType = upstream.headers.get("content-type") || "type inconnu";
        console.warn("AeroDataBox returned a non-JSON response:", upstream.status, contentType, responseText.length);
        return respond({
          error: "AeroDataBox a renvoyé une réponse dans un format inattendu.",
          detail: `HTTP ${upstream.status} · ${contentType} · ${responseText.length} caractères`
        }, 502);
      }
      const flights = Array.isArray(payload) ? payload : Array.isArray(payload.flights) ? payload.flights : Array.isArray(payload.data) ? payload.data : [];
      const results = flights.map(flight => mapFlight(flight, flightNumber)).filter(Boolean);
      return answerAndKeep({ results, message: results.length ? undefined : "Aucun vol trouvé pour cette date." });
    } catch (error) {
      // Keep the provider key out of logs and responses; the error message is
      // useful for diagnosing network or response parsing failures.
      console.error("AeroDataBox lookup failed:", error instanceof Error ? error.message : String(error));
      return respond({
        error: "Impossible de joindre le fournisseur de vols pour le moment.",
        detail: error instanceof Error ? error.message : "Erreur réseau inconnue"
      }, 502);
    }
  }
};

// Une vraie date, à un an au plus (limite de l'offre gratuite) : le reste ne peut pas donner de vol et consommerait une recherche.
function isSearchableDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const time = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(date) && Math.abs(time - Date.now()) <= 365 * DAY_MS;
}

// Lieu d'un lien court. Compté à part : ces demandes ne prennent rien sur les recherches de vols.
async function answerMapLink(input, request, env, respond) {
  const key = readShortLink(input.link);
  if (!key) return respond({ error: "Ce n’est pas un lien court de Google Maps." }, 400);
  try {
    const quota = await callQuota(env, "liens", { action: "ask", kind: "link", person: personFromIp(request.headers.get("CF-Connecting-IP")), key });
    if (quota.answer) return respond(quota.answer);
    if (!quota.allowed) return respond({ error: "Trop de liens pour aujourd’hui." }, 429);
    const answer = { place: await resolveShortLink(key) };
    await callQuota(env, "liens", { action: "keep", key, answer }).catch(() => {});
    return respond(answer);
  } catch (error) {
    console.error("Map link lookup failed:", error instanceof Error ? error.message : String(error));
    return respond({ error: "Ce lien ne peut pas être lu pour le moment." }, 502);
  }
}

// Rappels du séjour (src/rappels.js) : enregistrer ceux d'un séjour pour cet appareil, ou oublier l'appareil.
async function answerReminders(input, request, env, respond) {
  if (!env.PUSH_REMINDERS || !env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return respond({ error: "Les rappels ne sont pas encore en service." }, 503);
  const now = Date.now();
  let message;
  if (input.action === "notify") {
    // Prévenir le groupe : le code du canal prouve qu'on en fait partie. L'appareil qui prévient (s'il est inscrit) est exclu.
    const title = typeof input.title === "string" ? input.title.replace(/\s+/g, " ").trim() : "";
    const body = typeof input.body === "string" ? input.body.replace(/\s+/g, " ").trim() : "";
    if (!isChannelToken(input.channelToken) || !title || title.length > 80 || body.length > 200 || (input.deviceId && !isDeviceId(input.deviceId))) {
      return respond({ error: "Message invalide." }, 400);
    }
    message = { action: "notify", channel: await channelHash(input.channelToken), from: input.deviceId || "", title, body, now };
  } else if (!isDeviceId(input.deviceId)) {
    return respond({ error: "Appareil inconnu." }, 400);
  } else if (input.action === "forget") {
    message = { action: "forget", deviceId: input.deviceId };
  } else if (input.action === "save") {
    const subscription = cleanSubscription(input.subscription);
    const reminders = cleanReminders(input.reminders, now);
    if (!subscription || !isTripKey(input.tripKey) || !reminders) return respond({ error: "Rappels invalides." }, 400);
    if (input.channelToken !== undefined && input.channelToken !== null && !isChannelToken(input.channelToken)) return respond({ error: "Rappels invalides." }, 400);
    const channel = input.channelToken ? await channelHash(input.channelToken) : null;
    message = { action: "save", deviceId: input.deviceId, subscription, tripKey: input.tripKey, reminders, channel, now };
  } else {
    return respond({ error: "Requête invalide." }, 400);
  }
  try {
    // Oublier un appareil n'est jamais refusé : sinon des rappels continueraient d'arriver.
    if (message.action !== "forget") {
      const quota = await callQuota(env, "rappels", { action: "ask", kind: "push", person: personFromIp(request.headers.get("CF-Connecting-IP")), key: `rappel:${crypto.randomUUID()}` });
      if (!quota.allowed) return respond({ error: "Trop de demandes aujourd’hui. Réessaie demain." }, 429);
    }
    const answer = await callReminders(env, message);
    if (answer.refused) {
      const refusals = { trips: "Trop de séjours avec des rappels sur cet appareil.", channel: "Le groupe a reçu beaucoup de messages aujourd’hui.", full: "Le service de rappels est complet pour le moment." };
      return respond({ error: refusals[answer.refused] || refusals.full }, 429);
    }
    return respond(answer);
  } catch (error) {
    console.error("Reminders unavailable:", error instanceof Error ? error.message : String(error));
    return respond({ error: "Le service de rappels est injoignable pour le moment." }, 502);
  }
}

async function callReminders(env, message) {
  const stub = env.PUSH_REMINDERS.get(env.PUSH_REMINDERS.idFromName("tous"));
  const response = await stub.fetch("https://rappels/", { method: "POST", body: JSON.stringify(message) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function callQuota(env, counter, message) {
  const stub = env.FLIGHT_QUOTA.get(env.FLIGHT_QUOTA.idFromName(counter));
  const response = await stub.fetch("https://quota/", { method: "POST", body: JSON.stringify(message) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function mapFlight(flight, requestedNumber) {
  const departure = flight.departure || {};
  const arrival = flight.arrival || {};
  const airport = side => {
    const data = side.airport || {};
    const scheduled = side.scheduledTime?.local || "";
    const revised = side.revisedTime?.local || "";
    return {
      code: data.iata || data.icao || "",
      city: data.municipalityName || data.shortName || "",
      name: data.name || data.shortName || "",
      terminal: side.terminal || "",
      gate: side.gate || "",
      checkInDesk: side.checkInDesk || "",
      baggageBelt: side.baggageBelt || "",
      time: localTime(revised || scheduled),
      scheduledTime: localTime(scheduled),
      revisedTime: localTime(revised),
      runwayTime: localTime(side.runwayTime?.local || ""),
      quality: Array.isArray(side.quality) ? side.quality : []
    };
  };
  return {
    number: flight.number || flight.callSign || requestedNumber,
    airline: flight.airline?.name || "",
    airlineCode: flight.airline?.iata || flight.airline?.icao || "",
    status: flight.status || "",
    lastUpdatedUtc: flight.lastUpdatedUtc || "",
    callSign: flight.callSign || "",
    codeshareStatus: flight.codeshareStatus || "",
    aircraft: flight.aircraft?.model || "",
    aircraftRegistration: flight.aircraft?.reg || "",
    departure: airport(departure),
    arrival: airport(arrival),
    quality: [...new Set([...(departure.quality || []), ...(arrival.quality || [])])]
  };
}

function localTime(value) {
  const match = String(value).match(/(?:T|\s)(\d{2}:\d{2})/);
  return match ? match[1] : "";
}
