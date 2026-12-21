// Rappels du séjour envoyés sur le téléphone (notifications web), même appli fermée. Choix de Mohamed (21/12/2026).
// Un seul objet durable garde, pour chaque appareil qui l'a demandé :
//   - son adresse d'envoi (donnée par le navigateur, avec ses clés de chiffrement) ;
//   - pour chaque séjour (désigné par une empreinte, jamais par son nom ou un compte), les rappels à venir : heure,
//     titre et texte. Rien d'autre : ni adresse e-mail, ni compte, ni séjour entier.
// Toutes les 15 minutes (Cron Trigger), les rappels arrivés à leur heure sont envoyés, puis effacés. Un appareil
// désabonné (réponse 404 ou 410 du service d'envoi) est oublié ; un appareil sans rappel depuis 120 jours aussi.
import { isPushEndpoint, sendPush, fromBase64Url } from "./webpush.js";

const DAY_MS = 24 * 60 * 60 * 1000;
export const REMINDER_LIMITS = Object.freeze({ devices: 5000, tripsPerDevice: 30, perTrip: 20, title: 80, body: 200, aheadDays: 400 });
// Un rappel en retard de plus de 12 heures (relais en panne) n'est plus envoyé : il ne dirait plus la vérité.
const TOO_LATE_MS = 12 * 60 * 60 * 1000;
// Échec passager (service d'envoi injoignable) : nouvel essai au passage suivant, pendant 2 heures au plus.
const RETRY_MS = 2 * 60 * 60 * 1000;
const FORGET_IDLE_MS = 120 * DAY_MS;

export const isDeviceId = value => /^[0-9a-f]{32}$/.test(String(value || ""));
// Code du canal du groupe (rangé dans le séjour, connu de ses seuls membres) : le relais n'en garde qu'une empreinte.
export const isChannelToken = value => /^[0-9a-f]{32}$/.test(String(value || ""));
export async function channelHash(token) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`canal:${token}`)));
  return [...bytes.slice(0, 16)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}
// Messages du groupe : 60 par jour et par canal au plus (un ancien membre qui garderait le code ne peut pas inonder).
export const CHANNEL_PER_DAY = 60;
export const isTripKey = value => /^[0-9a-f]{16,64}$/.test(String(value || ""));

function decodedLength(value) {
  try { return fromBase64Url(value).length; } catch { return -1; }
}

export function cleanSubscription(value) {
  const endpoint = value?.endpoint;
  const p256dh = value?.keys?.p256dh;
  const auth = value?.keys?.auth;
  if (!isPushEndpoint(endpoint) || typeof p256dh !== "string" || typeof auth !== "string") return null;
  if (p256dh.length > 120 || auth.length > 40 || decodedLength(p256dh) !== 65 || decodedLength(auth) !== 16) return null;
  return { endpoint, keys: { p256dh, auth } };
}

const text = (value, max) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

// null si la liste est refusée en entier (forme ou taille), sinon les rappels gardés, du plus proche au plus lointain.
export function cleanReminders(list, now) {
  if (!Array.isArray(list) || list.length > REMINDER_LIMITS.perTrip) return null;
  const kept = [];
  for (const item of list) {
    const at = Date.parse(item?.at);
    const title = text(item?.title);
    const body = text(item?.body);
    const tag = typeof item?.tag === "string" && /^[\w:-]{1,60}$/.test(item.tag) ? item.tag : "";
    if (!Number.isFinite(at) || !title || title.length > REMINDER_LIMITS.title || body.length > REMINDER_LIMITS.body) return null;
    if (at <= now || at > now + REMINDER_LIMITS.aheadDays * DAY_MS) continue; // déjà passé, ou trop lointain
    kept.push({ at, title, body, ...(tag ? { tag } : {}) });
  }
  return kept.sort((a, b) => a.at - b.at);
}

export class PushReminders {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async fetch(request) {
    const message = await request.json();
    const now = Number.isFinite(message.now) ? message.now : Date.now();
    if (message.action === "save") return Response.json(await this.save(message, now));
    if (message.action === "forget") return Response.json(await this.forget(message.deviceId));
    if (message.action === "notify") return Response.json(await this.notify(message, now));
    if (message.action === "due") return Response.json(await this.due(now));
    return Response.json({ error: "action inconnue" }, { status: 400 });
  }

  async save({ deviceId, subscription, tripKey, reminders, channel = null }, now) {
    const storage = this.ctx.storage;
    const key = `appareil:${deviceId}`;
    const device = await storage.get(key);
    const trips = { ...(device?.trips || {}) };
    const channels = { ...(device?.channels || {}) };
    if (reminders.length) trips[tripKey] = reminders;
    else delete trips[tripKey];
    if (channel) channels[tripKey] = channel;
    else delete channels[tripKey];
    if (new Set([...Object.keys(trips), ...Object.keys(channels)]).size > REMINDER_LIMITS.tripsPerDevice) return { refused: "trips" };
    if (!device) {
      const count = (await storage.get("nombre")) || 0;
      if (count >= REMINDER_LIMITS.devices) return { refused: "full" };
      await storage.put("nombre", count + 1);
    }
    await storage.put(key, { subscription, trips, channels, updatedAt: now });
    return { saved: reminders.length, group: Boolean(channel) };
  }

  async forget(deviceId) {
    const storage = this.ctx.storage;
    const key = `appareil:${deviceId}`;
    if (await storage.get(key)) {
      await storage.delete(key);
      await storage.put("nombre", Math.max(0, ((await storage.get("nombre")) || 1) - 1));
    }
    return { forgotten: true };
  }

  // Activité du groupe : envoyée tout de suite aux autres appareils du canal, jamais gardée.
  async notify({ channel, from = "", title, body }, now) {
    const vapid = { publicKey: this.env.VAPID_PUBLIC_KEY, privateKey: this.env.VAPID_PRIVATE_KEY, subject: this.env.VAPID_SUBJECT };
    if (!vapid.publicKey || !vapid.privateKey || !vapid.subject) return { skipped: "pas de clé" };
    const storage = this.ctx.storage;
    const day = new Date(now).toISOString().slice(0, 10);
    const counter = (await storage.get(`canal:${channel}`)) || {};
    const count = counter.day === day ? counter.count : 0;
    if (count >= CHANNEL_PER_DAY) return { refused: "channel" };
    await storage.put(`canal:${channel}`, { day, count: count + 1 });
    const devices = await storage.list({ prefix: "appareil:" });
    let sent = 0;
    for (const [key, device] of devices) {
      const deviceId = key.slice("appareil:".length);
      if (deviceId === from || !Object.values(device.channels || {}).includes(channel)) continue;
      let status = 0;
      try {
        status = await sendPush(device.subscription, { title, body, tag: `groupe-${channel.slice(0, 8)}` }, vapid, { now, ttl: 24 * 3600 });
      } catch (error) {
        console.error("Envoi au groupe impossible :", error instanceof Error ? error.message : String(error));
      }
      if (status === 404 || status === 410) await this.forget(deviceId);
      else if (status >= 200 && status < 300) sent += 1;
    }
    return { sent };
  }

  async due(now) {
    const vapid = { publicKey: this.env.VAPID_PUBLIC_KEY, privateKey: this.env.VAPID_PRIVATE_KEY, subject: this.env.VAPID_SUBJECT };
    if (!vapid.publicKey || !vapid.privateKey || !vapid.subject) return { skipped: "pas de clé" };
    const storage = this.ctx.storage;
    const devices = await storage.list({ prefix: "appareil:" });
    const result = { sent: 0, late: 0, failed: 0, forgotten: 0 };
    for (const [key, device] of devices) {
      let changed = false;
      let gone = false;
      for (const [tripKey, list] of Object.entries(device.trips || {})) {
        const keep = [];
        for (const reminder of list) {
          if (reminder.at > now) { keep.push(reminder); continue; }
          changed = true;
          if (gone) continue;
          if (now - reminder.at > TOO_LATE_MS) { result.late += 1; continue; }
          let status = 0;
          try {
            status = await sendPush(device.subscription, { title: reminder.title, body: reminder.body, tag: reminder.tag || "" }, vapid, {
              now, ttl: Math.max(60, Math.round((reminder.at + TOO_LATE_MS - now) / 1000))
            });
          } catch (error) {
            console.error("Envoi d’un rappel impossible :", error instanceof Error ? error.message : String(error));
          }
          if (status === 404 || status === 410) gone = true;
          else if (status >= 200 && status < 300) result.sent += 1;
          else {
            result.failed += 1;
            if (now - reminder.at < RETRY_MS) keep.push(reminder);
          }
        }
        if (keep.length) device.trips[tripKey] = keep;
        else delete device.trips[tripKey];
      }
      const idle = !Object.keys(device.trips || {}).length && !Object.keys(device.channels || {}).length && now - (device.updatedAt || 0) > FORGET_IDLE_MS;
      if (gone || idle) {
        await this.forget(key.slice("appareil:".length));
        result.forgotten += 1;
      } else if (changed) {
        await storage.put(key, device);
      }
    }
    return result;
  }
}
