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

// Barre des journées, en bas de l'écran pendant le geste (essai Android du 21/12 : sur un petit écran, les journées
// arrivaient au ras de la barre d'adresse). days : [{ args, weekday, day, month }] ; args : data-action-args de la journée.
function dropBar(days) {
    if (!days?.length) return null;
    const bar = document.createElement('div');
    bar.className = 'drop-bar';
    bar.setAttribute('aria-hidden', 'true'); // au clavier et au lecteur d'écran : le bouton « Placer » ou « Déplacer »
    const title = Object.assign(document.createElement('div'), { className: 'drop-bar-title', textContent: 'Lâche sur une journée' });
    const list = Object.assign(document.createElement('div'), { className: 'drop-bar-days' });
    for (const item of days) {
        const chip = Object.assign(document.createElement('div'), { className: 'drop-bar-day' });
        chip.dataset.actionArgs = item.args;
        for (const [className, text] of [['drop-bar-weekday', item.weekday], ['drop-bar-number', item.day], ['drop-bar-month', item.month]]) {
            chip.append(Object.assign(document.createElement('span'), { className, textContent: text || '' }));
        }
        list.append(chip);
    }
    bar.append(title, list);
    return bar;
}

// handle : la poignée touchée. findTarget(x, y) : la journée sous le doigt, ou null. onDrop(target) : lâché dessus.
// dropDays() : journées de la barre du bas (facultatif).
export function startActivityDrag(event, { label, findTarget, onStart, onDrop, dropDays }) {
    if (event.button || event.isPrimary === false) return;
    const { clientX: startX, clientY: startY, pointerId } = event;
    const listening = new AbortController();
    const options = { signal: listening.signal };
    let ghost = null;
    let bar = null;
    let target = null;
    // Une journée de la barre du bas, ou à défaut une carte de la page.
    const pick = (px, py) => document.elementFromPoint(px, py)?.closest('.drop-bar-day') || findTarget(px, py);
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
        mark(pick(x, y));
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
        bar?.remove();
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
            bar = dropBar(dropDays?.());
            if (bar) document.body.append(bar);
            requestAnimationFrame(scroll);
        }
        follow();
    }, options);
    window.addEventListener('pointerup', up => {
        if (up.pointerId !== pointerId) return;
        const dropped = ghost && pick(up.clientX, up.clientY);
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
