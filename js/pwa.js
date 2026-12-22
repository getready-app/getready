if ('serviceWorker' in navigator) {
    // Première visite avec un mauvais réseau : si l'installation échoue, on réessaie plus tard ou dès que le réseau
    // revient, au lieu d'attendre la prochaine ouverture. Trois fois au plus : elle télécharge environ 3 Mo. Une version
    // déjà installée n'est pas concernée : elle continue de servir.
    const RETRY_DELAYS = [15000, 60000, 180000];
    const prepareOffline = (attempt = 0) => {
        let ended = false;
        const retry = () => {
            if (ended || attempt >= RETRY_DELAYS.length) return;
            ended = true;
            const again = () => prepareOffline(attempt + 1);
            if (navigator.onLine === false) window.addEventListener('online', again, { once: true });
            else setTimeout(again, RETRY_DELAYS[attempt]);
        };
        navigator.serviceWorker.register('sw.js').then(registration => {
            const worker = registration.installing;
            if (!worker || registration.active) return;
            worker.addEventListener('statechange', () => {
                if (worker.state === 'installed') ended = true;
                else if (worker.state === 'redundant') retry();
            });
        }).catch(retry);
    };
    window.addEventListener('load', () => {
        prepareOffline();
        // Page rechargée pendant l'installation : encore en route quand le service worker s'active, elle est oubliée par
        // clients.claim() et resterait sans mode hors connexion jusqu'à la prochaine ouverture. Elle demande à y être reliée.
        navigator.serviceWorker.ready.then(registration => {
            if (!navigator.serviceWorker.controller) registration.active?.postMessage('relier');
        }).catch(() => {});
    });
}

// Ouverture animée de l'appli installée (css/epure.css) : elle commence quand le logo est vraiment affiché. Sinon le temps
// comptait déjà pendant l'écran blanc du démarrage, et on n'en voyait que la fin. Sans ce signal, le CSS l'efface seul.
(() => {
    const start = () => requestAnimationFrame(() => document.documentElement.classList.add('opening-started'));
    if (!window.PerformanceObserver?.supportedEntryTypes?.includes('paint')) return start();
    new PerformanceObserver((list, observer) => {
        if (!list.getEntriesByName('first-contentful-paint').length) return;
        observer.disconnect();
        start();
    }).observe({ type: 'paint', buffered: true });
})();

// Site ajouté à l'écran d'accueil d'un iPhone ou d'un iPad : sans image d'ouverture, iOS montre un écran noir au
// lancement. Il en faut une à la taille exacte de l'appareil, une par sens et par mode : on les dessine ici (fond de
// l'appli et logo) au lieu de garder des dizaines de fichiers. iOS les lit au moment de l'ajout à l'écran d'accueil.
(() => {
    const isAppleTouch = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isInstalled = navigator.standalone === true;
    if (!isAppleTouch || isInstalled) return;

    function drawLaunchScreen(logo, width, height, ratio, dark) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        const context = canvas.getContext('2d');
        context.scale(ratio, ratio);
        context.fillStyle = dark ? '#0B0B0F' : '#F5F5FA';
        context.fillRect(0, 0, width, height);
        const size = 104;
        const left = (width - size) / 2;
        const top = (height - size) / 2 - 24;
        context.save();
        context.beginPath();
        context.roundRect(left, top, size, size, 24);
        context.clip();
        context.drawImage(logo, left, top, size, size);
        context.restore();
        context.fillStyle = dark ? '#FFFFFF' : '#1C1C1E';
        context.font = '700 24px -apple-system, system-ui, sans-serif';
        context.textAlign = 'center';
        context.fillText('GetReady', width / 2, top + size + 42);
        return canvas.toDataURL('image/png');
    }

    window.addEventListener('load', async () => {
        try {
            const logo = new Image();
            logo.src = 'images/icon-512-maskable.png?v=3';
            await logo.decode();
            const short = Math.min(screen.width, screen.height);
            const long = Math.max(screen.width, screen.height);
            const ratio = window.devicePixelRatio || 1;
            for (const orientation of ['portrait', 'landscape']) {
                for (const scheme of ['light', 'dark']) {
                    const [width, height] = orientation === 'portrait' ? [short, long] : [long, short];
                    const link = document.createElement('link');
                    link.rel = 'apple-touch-startup-image';
                    link.media = `(device-width: ${short}px) and (device-height: ${long}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: ${orientation}) and (prefers-color-scheme: ${scheme})`;
                    link.href = drawLaunchScreen(logo, width, height, ratio, scheme === 'dark');
                    document.head.append(link);
                    // Une image à la fois : l'appli reste fluide pendant ce temps.
                    await new Promise(resolve => setTimeout(resolve, 50));
                }
            }
        } catch {
            // Sans image d'ouverture, l'appli s'ouvre quand même.
        }
    }, { once: true });
})();
