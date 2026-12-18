// Focus clavier (T18). Les listes sont réécrites par innerHTML : l'élément actif disparaît, et le focus retombait sur
// la page. On le décrit avant l'action, puis on retrouve son équivalent dans le nouvel affichage.

const CONTROLS = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [tabindex]';
const REGIONS = '.modal, .page';

// Contenu d'une ligne repliée : il a encore une taille pour le navigateur, mais ne peut pas recevoir le focus.
function isFolded(element) {
    const details = element.closest('details:not([open])');
    return Boolean(details) && element !== details.querySelector('summary');
}

// Peut recevoir le focus maintenant : dans la page, visible, actif, et pas dans une fenêtre qui se ferme.
export function isReachable(element) {
    return Boolean(element?.isConnected)
        && element !== document.body
        && !element.disabled
        && element.getClientRects().length > 0
        && getComputedStyle(element).visibility !== 'hidden'
        && !element.closest('.modal.is-closing, [inert]')
        && !isFolded(element);
}

const controlsIn = container => [...container.querySelectorAll(CONTROLS)].filter(isReachable);
const sameAction = (element, action) => element.dataset.action === action;

export function describeFocus(element) {
    if (!element || element === document.body || !element.isConnected) return null;
    const region = element.closest(REGIONS);
    const action = element.dataset.action || '';
    const trail = [];
    for (let node = element.parentElement; node && node !== region && node !== document.body; node = node.parentElement) {
        if (node.id) trail.push({ id: node.id, position: controlsIn(node).indexOf(element) });
    }
    return {
        element, id: element.id, regionId: region?.id || '', action, args: element.dataset.actionArgs || '', trail,
        position: action && region ? controlsIn(region).filter(item => sameAction(item, action)).indexOf(element) : -1
    };
}

// Titre de la fenêtre ouverte, sinon de la page affichée : dernier recours, jamais la page entière.
export function regionHeading() {
    const region = document.querySelector('.modal.active:not(.is-closing)') || document.querySelector('.page.active');
    const heading = region?.querySelector('h1, h2, h3');
    if (heading && !heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    return heading || null;
}

// Dans une ligne repliée (<details>), c'est le titre de la ligne qui reçoit le focus.
function reachableOrRow(element) {
    if (!element || isReachable(element)) return element || null;
    const summary = element.closest('details')?.querySelector('summary');
    return isReachable(summary) ? summary : null;
}

// Du plus proche au plus lointain : le même élément, le même bouton redessiné, le bouton de la ligne suivante
// (ou de la dernière), un élément voisin de la même liste, puis le titre.
export function findFocus(place) {
    if (!place) return null;
    if (isReachable(place.element)) return place.element;
    const sameId = place.id ? document.getElementById(place.id) : null;
    if (isReachable(sameId)) return sameId;
    const region = place.regionId ? document.getElementById(place.regionId) : null;
    if (region && place.action) {
        const twin = [...region.querySelectorAll(CONTROLS)]
            .filter(item => sameAction(item, place.action) && (item.dataset.actionArgs || '') === place.args)
            .map(reachableOrRow).find(Boolean);
        if (twin) return twin;
        const peers = controlsIn(region).filter(item => sameAction(item, place.action));
        if (peers.length) return peers[Math.min(Math.max(place.position, 0), peers.length - 1)];
    }
    for (const { id, position } of place.trail) {
        const container = document.getElementById(id);
        const controls = container ? controlsIn(container) : [];
        if (controls.length) return controls[Math.min(Math.max(position, 0), controls.length - 1)];
    }
    return regionHeading();
}

export function isFocusLost() {
    return !isReachable(document.activeElement);
}

// Exécute un nouvel affichage et remet le focus s'il a été perdu. Rend la description de l'élément actif d'avant.
export function keepFocus(render) {
    const place = describeFocus(document.activeElement);
    render();
    if (place && isFocusLost()) findFocus(place)?.focus({ preventScroll: true });
    return place;
}
