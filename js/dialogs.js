// Fenêtres de l'appli à la place de confirm(), prompt() et alert() du navigateur (M9).
// Même style que les autres fenêtres (css/epure.css, « Fenêtres de l'appli ») ; élément <dialog> ouvert avec
// showModal() : le reste de la page devient inerte, Échap annule, le focus reste dans la fenêtre puis revient à
// l'élément d'origine. Une seule question à la fois : les suivantes attendent leur tour.
// Les textes sont posés avec textContent (jamais innerHTML) : un titre de séjour ne peut pas injecter de HTML.
// Le module s'expose aussi dans window.getReadyDialogs pour js/firebase-sync.js.

const queue = [];
let active = null;
let parts = null;

function element(tag, className, attributes = {}) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
}

function build() {
    if (parts) return parts;
    const dialog = element('dialog', 'app-dialog', { id: 'app-dialog', 'aria-labelledby': 'app-dialog-title' });
    const form = element('form', 'app-dialog-card', { method: 'dialog', novalidate: '' });
    const title = element('h2', 'app-dialog-title', { id: 'app-dialog-title' });
    const message = element('p', 'app-dialog-message', { id: 'app-dialog-message' });
    const field = element('div', 'app-dialog-field');
    const label = element('label', 'app-dialog-label', { for: 'app-dialog-input' });
    const input = element('input', 'app-dialog-input', { id: 'app-dialog-input', type: 'text', autocomplete: 'off', enterkeyhint: 'done' });
    // role="alert" : l'erreur est lue dès qu'elle apparaît, même si le focus est déjà dans le champ.
    const error = element('p', 'app-dialog-error', { id: 'app-dialog-error', role: 'alert' });
    // Case à cocher facultative d'une question (option checkbox), avec une aide.
    const check = element('div', 'app-dialog-check');
    const checkLabel = element('label', 'app-dialog-check-label', { for: 'app-dialog-checkbox' });
    const checkbox = element('input', 'app-dialog-checkbox', { id: 'app-dialog-checkbox', type: 'checkbox' });
    const checkText = element('span', '');
    const checkHint = element('p', 'app-dialog-check-hint', { id: 'app-dialog-check-hint' });
    checkLabel.append(checkbox, checkText);
    check.append(checkLabel, checkHint);
    const buttons = element('div', 'modal-buttons app-dialog-buttons');
    const cancel = element('button', 'btn-modal cancel app-dialog-cancel', { type: 'button' });
    const confirm = element('button', 'btn-modal save app-dialog-confirm', { type: 'submit' });
    field.append(label, input, error);
    buttons.append(cancel, confirm);
    form.append(title, message, field, check, buttons);
    dialog.append(form);
    document.body.append(dialog);
    parts = { dialog, form, title, message, field, label, input, error, check, checkbox, checkText, checkHint, cancel, confirm };
    return parts;
}

function supported() {
    const Dialog = window.HTMLDialogElement;
    return typeof Dialog === 'function' && typeof Dialog.prototype?.showModal === 'function';
}

// Navigateur sans <dialog> (très ancien) : on garde les fenêtres du navigateur plutôt que de bloquer l'appli.
function nativeAnswer(kind, options) {
    const text = [options.title, options.message].filter(Boolean).join('\n\n');
    if (kind === 'confirm') return window.confirm(text) && (options.checkbox ? { checked: false } : true);
    if (kind === 'text') {
        if (options.inputType === 'password') return null; // jamais de mot de passe en clair
        const value = window.prompt(text || options.label || '', options.value || '');
        return value === null ? null : (value.trim() || null);
    }
    window.alert(text);
    return undefined;
}

function show(request) {
    const p = build();
    const { kind } = request;
    const cancelValue = kind === 'confirm' ? false : kind === 'text' ? null : undefined;
    // Réponse pour Échap et un toucher sur le fond : comme « Annuler », sauf si l'appel donne dismissValue (quand
    // « Annuler » est un vrai choix, par exemple « Garder les journées », Échap veut dire « revenir en arrière »).
    const dismissValue = 'dismissValue' in request ? request.dismissValue : cancelValue;

    p.title.textContent = request.title || '';
    p.message.textContent = request.message || '';
    p.message.hidden = !request.message;
    if (request.message) p.dialog.setAttribute('aria-describedby', 'app-dialog-message');
    else p.dialog.removeAttribute('aria-describedby');

    p.field.hidden = kind !== 'text';
    p.input.value = kind === 'text' ? String(request.value || '') : '';
    p.input.removeAttribute('aria-invalid');
    p.input.removeAttribute('aria-describedby');
    p.error.textContent = '';
    p.error.hidden = true;
    if (kind === 'text') {
        p.label.textContent = request.label || request.title || '';
        p.input.placeholder = request.placeholder || '';
        // Mot de passe : masqué, et proposé par le gestionnaire de mots de passe.
        p.input.setAttribute('type', request.inputType || 'text');
        p.input.setAttribute('autocomplete', request.inputType === 'password' ? 'current-password' : 'off');
        if (request.maxLength) p.input.setAttribute('maxlength', String(request.maxLength));
        else p.input.removeAttribute('maxlength');
    }
    if (kind === 'text' && request.required !== false) p.input.setAttribute('aria-required', 'true');
    else p.input.removeAttribute('aria-required');

    p.check.hidden = !request.checkbox;
    p.checkbox.checked = false;
    p.checkText.textContent = request.checkbox || '';
    p.checkHint.textContent = request.checkboxHint || '';
    p.checkHint.hidden = !request.checkboxHint;
    if (request.checkboxHint) p.checkbox.setAttribute('aria-describedby', 'app-dialog-check-hint');
    else p.checkbox.removeAttribute('aria-describedby');

    p.cancel.hidden = kind === 'message';
    p.cancel.style.display = kind === 'message' ? 'none' : '';
    p.cancel.textContent = request.cancelLabel || 'Annuler';
    p.confirm.textContent = request.confirmLabel || (kind === 'message' ? 'Compris' : 'Confirmer');
    p.confirm.classList.toggle('danger', Boolean(request.danger));
    p.confirm.classList.toggle('save', !request.danger);

    const returnFocus = document.activeElement;
    const controller = new AbortController();
    const { signal } = controller;
    let settled = false;
    const finish = value => {
        if (settled) return;
        settled = true;
        controller.abort();
        if (p.dialog.open) p.dialog.close();
        if (request.inputType === 'password') p.input.value = ''; // ne reste pas dans la page
        if (returnFocus && returnFocus !== document.body && typeof returnFocus.focus === 'function' && returnFocus.isConnected !== false) {
            returnFocus.focus();
        }
        active = null;
        request.resolve(value);
        next();
    };

    p.cancel.addEventListener('click', () => finish(cancelValue), { signal });
    p.form.addEventListener('submit', event => {
        event.preventDefault();
        if (kind !== 'text') return finish(kind === 'confirm' ? (request.checkbox ? { checked: p.checkbox.checked } : true) : undefined);
        const value = request.inputType === 'password' ? p.input.value : p.input.value.trim();
        if (!value && request.required !== false) {
            p.input.setAttribute('aria-invalid', 'true');
            p.input.setAttribute('aria-describedby', 'app-dialog-error');
            p.error.hidden = false;
            p.error.textContent = request.requiredMessage || 'Ce champ ne peut pas rester vide.';
            p.input.focus();
            return undefined;
        }
        return finish(value || null);
    }, { signal });
    // Échap (événement « cancel » du <dialog>) : même effet qu'« Annuler » (ou dismissValue si l'appel le donne).
    p.dialog.addEventListener('cancel', event => {
        event.preventDefault();
        finish(dismissValue);
    }, { signal });
    // Toucher le fond, en dehors de la carte : annuler (la carte remplit toute la fenêtre). Seulement si l'appui a
    // commencé sur le fond : un glisser depuis la carte (sélection du texte du champ) envoie aussi un clic au <dialog>.
    // Et pas le 2e clic d'un double-clic : la fenêtre s'ouvre dès le 1er, le 2e tomberait sur le fond.
    let pressedOnBackdrop = false;
    p.dialog.addEventListener('pointerdown', event => { pressedOnBackdrop = event.target === p.dialog; }, { signal });
    p.dialog.addEventListener('click', event => {
        if (event.target === p.dialog && pressedOnBackdrop && event.detail <= 1) finish(dismissValue);
    }, { signal });

    try {
        p.dialog.showModal();
    } catch (error) {
        console.warn('Fenêtre de l’appli indisponible, fenêtre du navigateur à la place :', error);
        controller.abort();
        settled = true;
        active = null;
        request.resolve(nativeAnswer(kind, request));
        next();
        return;
    }
    const focusTarget = kind === 'text' ? p.input : (request.danger ? p.cancel : p.confirm);
    focusTarget.focus();
    if (kind === 'text') p.input.select?.();
}

function next() {
    if (active || !queue.length) return;
    active = queue.shift();
    show(active);
}

function open(kind, options = {}) {
    if (!supported()) return Promise.resolve(nativeAnswer(kind, options));
    return new Promise(resolve => {
        queue.push({ ...options, kind, resolve });
        next();
    });
}

// Question oui / non. Résout true (confirmer) ou false (annuler, Échap, fond). Option dismissValue : valeur rendue
// pour Échap et le fond seulement (par défaut false, comme « Annuler »). Avec l'option checkbox (libellé d'une case, et
// checkboxHint pour l'aide), « confirmer » résout { checked } au lieu de true.
export function askConfirm(options) { return open('confirm', options); }
// Question avec un champ texte. Résout le texte saisi, sans espaces autour, ou null (annuler). inputType: 'password' masque la
// saisie et la rend telle quelle.
export function askText(options) { return open('text', options); }
// Simple message. Résout quand la personne l'a fermé.
export function showMessage(options) { return open('message', options); }

window.getReadyDialogs = { askConfirm, askText, showMessage };
