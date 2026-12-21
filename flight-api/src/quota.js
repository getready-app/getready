// Plafond de recherches (M4). Sans lui, un script pouvait lancer des recherches en boucle et épuiser le quota gratuit du
// fournisseur : l'en-tête Origin se falsifie. Un seul compteur pour tout le monde (Durable Object), donc exact.
// Il garde : le nombre de recherches du jour et du mois, et pour chaque personne une empreinte de son adresse IP, illisible
// et effacée le lendemain. Il garde aussi les dernières réponses quelques minutes, en mémoire seulement.

const CACHE_MS = 10 * 60 * 1000;
const CACHE_SIZE = 50;
const DEFAULTS = { person: 8, day: 20, month: 180 };
// Liens Google Maps courts : gratuits, mais jamais sans limite.
export const LINK_LIMITS = { person: 40, day: 400, month: 6000 };
// Rappels du séjour (src/rappels.js) : un appareil les envoie à chaque modification du séjour ouvert.
export const PUSH_LIMITS = { person: 120, day: 5000, month: 100000 };

// Réglage absent ou mal écrit : la valeur par défaut, jamais « sans limite ».
export function readLimits(env) {
  const read = (value, fallback) => (/^\d{1,6}$/.test(String(value ?? "").trim()) ? Number(value) : fallback);
  return {
    person: read(env.MAX_PER_PERSON_PER_DAY, DEFAULTS.person),
    day: read(env.MAX_PER_DAY, DEFAULTS.day),
    month: read(env.MAX_PER_MONTH, DEFAULTS.month)
  };
}

// Une connexion IPv6 dispose de milliards d'adresses : on compte son réseau (les quatre premiers groupes).
export function personFromIp(ip) {
  const value = String(ip || "").trim().toLowerCase();
  if (!value.includes(":")) return value || "inconnue";
  const [start, end] = value.split("::");
  const groups = start ? start.split(":") : [];
  if (end !== undefined) {
    const last = end ? end.split(":") : [];
    while (groups.length + last.length < 8) groups.push("0");
    groups.push(...last);
  }
  return groups.slice(0, 4).map(group => group.replace(/^0+(?=.)/, "")).join(":");
}

async function fingerprint(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...bytes.slice(0, 16)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export class FlightQuota {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.limits = readLimits(env);
    this.answers = new Map();
    this.ready = ctx.blockConcurrencyWhile(async () => { this.counts = (await ctx.storage.get("counts")) || {}; });
  }

  async fetch(request) {
    await this.ready;
    const { action, kind, person, key, answer } = await request.json();
    const limits = kind === "link" ? LINK_LIMITS : kind === "push" ? PUSH_LIMITS : this.limits;
    return Response.json(action === "keep" ? this.keep(key, answer) : await this.ask(person, key, limits));
  }

  // Nouveau jour : compteurs à zéro, et nouvelles empreintes, impossibles à relier à celles de la veille.
  renew() {
    const day = new Date().toISOString().slice(0, 10);
    const month = day.slice(0, 7);
    if (this.counts.month !== month) this.counts = { month, monthTotal: 0 };
    if (this.counts.day !== day) {
      this.counts = { month, monthTotal: this.counts.monthTotal, day, dayTotal: 0, people: {}, salt: crypto.randomUUID() };
    }
    return this.counts;
  }

  async ask(person, key, limits) {
    const kept = this.answers.get(key);
    if (kept && Date.now() - kept.at < CACHE_MS) return { answer: kept.answer };
    const { day, salt } = this.renew();
    const id = await fingerprint(`${salt}:${person}`);
    if (this.renew().day !== day) return this.ask(person, key, limits); // minuit vient de passer
    // À partir d'ici, aucune attente avant d'avoir compté : deux demandes simultanées ne passent pas ensemble.
    const { counts } = this;
    if (counts.monthTotal >= limits.month) return { refused: "month" };
    if (counts.dayTotal >= limits.day) return { refused: "day" };
    if ((counts.people[id] || 0) >= limits.person) return { refused: "person" };
    counts.monthTotal += 1;
    counts.dayTotal += 1;
    counts.people[id] = (counts.people[id] || 0) + 1;
    await this.ctx.storage.put("counts", counts);
    return { allowed: true };
  }

  keep(key, answer) {
    this.answers.delete(key);
    this.answers.set(key, { at: Date.now(), answer });
    if (this.answers.size > CACHE_SIZE) this.answers.delete(this.answers.keys().next().value);
    return { kept: true };
  }
}
