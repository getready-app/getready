// Renseigner l'URL de base du Worker Cloudflare qui sert de relais sécurisé.
// Exemple : https://cap-commun-flight-search.<ton-compte>.workers.dev
// La clé RapidAPI reste côté Worker et ne doit jamais être ajoutée ici.
window.CAP_COMMUN_FLIGHT_API_URL = 'https://cap-commun-flight-search.cap-commun-flight-search.workers.dev';
// Rappels du séjour (notifications) : clé PUBLIQUE du relais, la même que VAPID_PUBLIC_KEY dans flight-api/wrangler.toml.
// Vide tant que les rappels ne sont pas en service. La clé privée reste un secret du Worker.
window.GETREADY_PUSH_PUBLIC_KEY = 'BFDkyOFCMr_40PNPGwCRPXDwZrZNmJFzGYK8v4PYLroD1RoaY1qSthCCzB6R3PW-DFbtpuzmYOGss1m-ACnyBYo';
