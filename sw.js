// Service worker : rend le site utilisable hors-ligne (wifi/data limités en voyage).
// Stratégie volontairement simple :
//  - index.html (la coquille de l'appli) : réseau d'abord, secours sur le cache
//    si hors-ligne, pour toujours servir la dernière version en priorité.
//  - images/manifest : cache d'abord, car ils changent rarement.
//  - les fichiers du site (scripts, styles, icônes Font Awesome et SDK
//    Firebase hébergés dans vendor/, images appelées par la page, les styles ou les scripts) : précachés
//    à l'installation, sous l'adresse exacte demandée (paramètre ?v= compris),
//    puis servis depuis le cache. tests/service-worker.test.mjs le vérifie.
//  - les autres origines (serveurs de Firebase, APIs météo/change/maps) : on ne touche pas,
//    laissé au réseau normal.
// CACHE_VERSION doit être incrémenté à chaque modification de ce fichier pour
// forcer le nettoyage de l'ancien cache.
const CACHE_VERSION = 'v377';
const CACHE_NAME = `cap-commun-cache-${CACHE_VERSION}`;

const PRECACHE_URLS = [
    './',
    './index.html',
    './manifest.json',
    './confidentialite.html',
    './css/confidentialite.css',
    './css/app.css?v=317',
    './css/base.css?v=317',
    './css/epure.css?v=317',
    './css/epure-force.css?v=317',
    // Icônes (E1) : Font Awesome Free réduit aux icônes utilisées (script reduire-icones.py, 21/12/2026) ;
    // une icône ajoutée sans relancer l'outil fait échouer tests/icones-reduites.test.mjs.
    './vendor/icones-getready/icones.css',
    './vendor/icones-getready/icones-pleines.woff2',
    './vendor/icones-getready/icones-contour.woff2',
    // Connexion et enregistrement en ligne : sans ces trois fichiers, l'appli ne s'ouvrirait pas tout de suite hors ligne.
    './vendor/firebase-13.4.0/firebase-app.js',
    './vendor/firebase-13.4.0/firebase-auth.js',
    './vendor/firebase-13.4.0/firebase-firestore.js',
    // Même adresse que dans index.html : sans le ?v=, le cache ne la retrouvait pas (M6).
    './js/app.js?v=317',
    './js/pages/budget.js?v=317',
    './js/pages/reservations.js?v=317',
    './js/pages/itineraire.js?v=317',
    './js/pages/carte-sejour.js?v=317',
    './js/pages/adresses.js?v=317',
    './js/pages/vols-trajets.js?v=317',
    './js/pages/import-email.js?v=317',
    './js/pages/infos.js?v=317',
    './js/pages/fil-commentaires.js?v=317',
    './js/pages/votes-groupe.js?v=317',
    './js/pages/liste-envies.js?v=317',
    './js/pages/documents.js?v=317',
    './js/pages/preparatifs.js?v=317',
    './js/appli/appels.js?v=317',
    './js/appli/textes.js?v=317',
    './js/appli/etat.js?v=317',
    './js/appli/dates.js?v=317',
    './js/appli/champs.js?v=317',
    './js/appli/trajets.js?v=317',
    './js/appli/reservations-statut.js?v=317',
    './js/appli/exports.js?v=317',
    './js/appli/calculs-budget.js?v=317',
    './js/appli/lecture-vol.js?v=317',
    './js/appli/liens-cartes.js?v=317',
    './js/appli/dates-etapes.js?v=317',
    './js/appli/demo-japon.js?v=317',
    './js/aujourdhui.js?v=317',
    './js/carte.js?v=317',
    './js/alertes.js?v=317',
    './js/carnet-pdf.js?v=317',
    './js/mes-sejours.js?v=317',
    './js/documents-voyage.js?v=317',
    './js/idees-preparatifs.js?v=317',
    './js/bilan.js?v=317',
    './js/pays.js?v=317',
    './js/modeles-sejour.js?v=317',
    './js/profil.js?v=317',
    './js/fuseaux.js?v=317',
    './js/rappels.js?v=317',
    './js/votes.js?v=317',
    './js/ancienne-demo.js?v=317',
    './js/dates-itineraire.js?v=317',
    './js/envies.js?v=317',
    './js/commentaires.js?v=317',
    './js/lien-lecture.js?v=317',
    './js/notifications.js?v=317',
    './js/plafonds.js?v=317',
    './js/nouveau-sejour.js?v=317',
    './js/deplacement.js?v=317',
    './js/dialogs.js?v=317',
    './js/firebase-sync.js?v=317',
    './js/focus.js?v=317',
    './js/pieces.js?v=317',
    './js/photo-connexion.js?v=317',
    './js/import-reservation.js?v=317',
    './js/etat-service.js?v=317',
    './js/flight-api-config.js?v=317',
    './js/currency.js?v=317',
    './js/pwa.js?v=317',
    './images/cap-commun.svg?v=3',
    './images/getready-maskable.svg?v=3',
    './images/icon-192.png?v=3',
    './images/icon-512.png?v=3',
    './images/icon-512-maskable.png?v=3',
    './images/travel/lisbon.webp',
    './images/travel/lisbon-moyen.webp',
    './images/travel/lisbon-mini.webp',
    './images/travel/tokyo.webp',
    './images/travel/tokyo-moyen.webp',
    './images/travel/tokyo-mini.webp',
    './images/travel/coast.webp',
    './images/travel/coast-moyen.webp',
    './images/travel/coast-mini.webp',
    './images/travel/journey.webp',
    './images/travel/journey-moyen.webp',
    './images/travel/journey-mini.webp',
    // Fond du bandeau de l'écran de connexion (css/epure.css).
    './images/fuji-sakura.webp'
];

// Un seul fichier raté annule toute l'installation : on le redemande deux fois avant d'abandonner (réseau faible en voyage).
const RETRY_DELAYS = [1000, 4000];

function precache(cache, url, attempt = 0) {
    // cache: 'reload' : chaque fichier vient du réseau, jamais d'une ancienne copie du cache HTTP du
    // navigateur (sinon une nouvelle version pouvait garder d'anciens styles ou scripts).
    return cache.add(new Request(url, { cache: 'reload' })).catch(error => {
        if (attempt >= RETRY_DELAYS.length) throw error;
        return new Promise(resolve => setTimeout(resolve, RETRY_DELAYS[attempt])).then(() => precache(cache, url, attempt + 1));
    });
}

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => Promise.all(PRECACHE_URLS.map(url => precache(cache, url))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

// Une page restée sans service worker demande à être reliée (js/pwa.js).
self.addEventListener('message', event => {
    if (event.data === 'relier') event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return; // Firebase/CDN/APIs externes : réseau normal

    const isShell = req.mode === 'navigate' || url.pathname.endsWith('index.html') || url.pathname.endsWith('/');

    if (isShell) {
        event.respondWith(
            // no-cache : GitHub laisse la page 10 minutes dans le cache du navigateur. Juste après une mise en ligne, l'ancienne
            // page y aurait demandé les nouveaux scripts.
            fetch(req, { cache: 'no-cache' })
                .then(res => {
                    // Seules les réponses réussies sont gardées (une page d'erreur ne remplace jamais la coquille, M6).
                    if (res.ok) {
                        const clone = res.clone();
                        caches.open(CACHE_NAME).then(cache => cache.put(req, clone));
                    }
                    return res;
                })
                .catch(() => caches.match(req).then(cached => cached || caches.match('./index.html')))
        );
        return;
    }

    event.respondWith(
        caches.match(req).then(cached => cached || fetch(req).then(res => {
            if (res.ok) {
                const clone = res.clone();
                caches.open(CACHE_NAME).then(cache => cache.put(req, clone));
            }
            return res;
        }))
    );
});

// Rappels du séjour (js/notifications.js, relais flight-api/src/rappels.js) : le message arrive chiffré, le navigateur le
// déchiffre et le donne ici. Chaque message est montré (exigé sur iPhone), avec des textes bornés.
self.addEventListener('push', event => {
    let message;
    try { message = event.data ? event.data.json() : {}; } catch { message = {}; }
    const title = String(message.title || 'GetReady').slice(0, 80);
    event.waitUntil(self.registration.showNotification(title, {
        body: String(message.body || '').slice(0, 200),
        tag: typeof message.tag === 'string' && message.tag ? message.tag : undefined,
        icon: './images/icon-192.png',
        badge: './images/icon-192.png',
        lang: 'fr'
    }));
});

// Toucher la notification : l'appli déjà ouverte revient devant, sinon elle s'ouvre.
self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil((async () => {
        const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        const scope = new URL(self.registration.scope).pathname;
        const open = windows.find(client => new URL(client.url).pathname.startsWith(scope));
        if (open) return open.focus();
        return self.clients.openWindow(self.registration.scope);
    })());
});
