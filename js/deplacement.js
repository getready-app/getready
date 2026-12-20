// Déplacer une activité d'un jour à l'autre : calcul, et geste de glisser-déposer (souris et doigt).

// Change la journée, et l'étape si besoin. L'heure, le lien et la position restent. false : rien à faire.
export function moveActivityTo(programme, { fromStageId, activityId, toStageId, date }) {
    const same = (a, b) => String(a) === String(b);
    const from = (programme || []).find(stage => same(stage.id, fromStageId));
    const to = (programme || []).find(stage => same(stage.id, toStageId));
    const activity = from?.activites?.find(item => same(item.id, activityId));
    if (!activity || !(to?.jours || []).includes(date) || (from === to && activity.date === date)) return false;
    activity.date = date;
    if (from !== to) {
        from.activites = from.activites.filter(item => item !== activity);
        to.activites = [...(to.activites || []), activity];
    }
    return true;
}

const START_DISTANCE = 6;  // en dessous, c'est un toucher
const EDGE = 110;          // près du haut ou du bas de l'écran, la page défile, sauf si le doigt est déjà sur une date

// handle : la poignée touchée. findTarget(x, y) : la journée sous le doigt, ou null. onDrop(target) : lâché dessus.
export function startActivityDrag(event, { label, findTarget, onStart, onDrop }) {
    if (event.button || event.isPrimary === false) return;
    const { clientX: startX, clientY: startY, pointerId } = event;
    const listening = new AbortController();
    const options = { signal: listening.signal };
    let ghost = null;
    let target = null;
    let x = startX;
    let y = startY;

    const mark = next => {
        if (next === target) return;
        target?.classList.remove('is-drop-target');
        target = next;
        target?.classList.add('is-drop-target');
    };
    const follow = () => {
        ghost.style.transform = `translate(${Math.max(8, Math.min(x - 24, window.innerWidth - ghost.offsetWidth - 8))}px, ${y - ghost.offsetHeight - 14}px)`;
        mark(findTarget(x, y));
    };
    const scroll = () => {
        if (listening.signal.aborted) return;
        const speed = target ? 0 : y < EDGE ? -(EDGE - y) / 8 : y > window.innerHeight - EDGE ? (y - window.innerHeight + EDGE) / 8 : 0;
        if (speed) { window.scrollBy(0, speed); follow(); }
        requestAnimationFrame(scroll);
    };
    const stop = () => {
        listening.abort();
        mark(null);
        ghost?.remove();
        document.body.classList.remove('is-dragging-activity');
    };

    window.addEventListener('pointermove', move => {
        if (move.pointerId !== pointerId) return;
        ({ clientX: x, clientY: y } = move);
        if (!ghost) {
            if (Math.hypot(x - startX, y - startY) < START_DISTANCE) return;
            ghost = Object.assign(document.createElement('div'), { className: 'activity-ghost', textContent: label });
            ghost.setAttribute('aria-hidden', 'true');
            document.body.append(ghost);
            document.body.classList.add('is-dragging-activity');
            onStart?.();
            requestAnimationFrame(scroll);
        }
        follow();
    }, options);
    window.addEventListener('pointerup', up => {
        if (up.pointerId !== pointerId) return;
        const dropped = ghost && findTarget(up.clientX, up.clientY);
        if (ghost) {
            // Le clic qui suit un glissement n'ouvre pas la fenêtre.
            const swallow = click => { click.preventDefault(); click.stopImmediatePropagation(); };
            window.addEventListener('click', swallow, { capture: true, once: true });
            window.setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 0);
        }
        stop();
        if (dropped) onDrop(dropped);
    }, options);
    window.addEventListener('pointercancel', cancel => { if (cancel.pointerId === pointerId) stop(); }, options);
    window.addEventListener('blur', stop, options);
    window.addEventListener('keydown', key => { if (key.key === 'Escape' && ghost) { key.preventDefault(); key.stopPropagation(); stop(); } }, { ...options, capture: true });
}
