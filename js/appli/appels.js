// Appels : ce qu'une page (js/pages/) demande au reste de l'appli, sans dépendre d'app.js. Au démarrage, app.js donne ici ses
// fonctions (brancher) ; une page les importe comme si elles étaient écrites ici.
const fonctions = {};
export function brancher(nouvelles) {
    Object.assign(fonctions, nouvelles);
}

export const closeModal = (...args) => fonctions.closeModal(...args);
export const deleteWithUndo = (...args) => fonctions.deleteWithUndo(...args);
export const openModal = (...args) => fonctions.openModal(...args);
export const renderDashboardSummary = (...args) => fonctions.renderDashboardSummary(...args);
export const requireEditor = (...args) => fonctions.requireEditor(...args);
export const saveToLocalStorage = (...args) => fonctions.saveToLocalStorage(...args);
export const setEditModalDeleteVisible = (...args) => fonctions.setEditModalDeleteVisible(...args);
export const syncFilterToggle = (...args) => fonctions.syncFilterToggle(...args);
export const updateCountdown = (...args) => fonctions.updateCountdown(...args);
export const hideImportNote = (...args) => fonctions.hideImportNote(...args);
export const refreshAfterCategoryChange = (...args) => fonctions.refreshAfterCategoryChange(...args);
export const addWithUndo = (...args) => fonctions.addWithUndo(...args);
export const deletedLabel = (...args) => fonctions.deletedLabel(...args);
export const renderProgramme = (...args) => fonctions.renderProgramme(...args);
export const renderTodayCard = (...args) => fonctions.renderTodayCard(...args);
export const shouldReduceMotion = (...args) => fonctions.shouldReduceMotion(...args);
export const commentBadgeHtml = (...args) => fonctions.commentBadgeHtml(...args);
export const isTripReadOnly = (...args) => fonctions.isTripReadOnly(...args);
export const placeWishOn = (...args) => fonctions.placeWishOn(...args);
export const refreshItineraryViews = (...args) => fonctions.refreshItineraryViews(...args);
export const showMessageAfterModal = (...args) => fonctions.showMessageAfterModal(...args);
export const applyAppearancePreferences = (...args) => fonctions.applyAppearancePreferences(...args);
export const usualDeparture = (...args) => fonctions.usualDeparture(...args);
export const replaceModal = (...args) => fonctions.replaceModal(...args);
export const switchDashboardTab = (...args) => fonctions.switchDashboardTab(...args);
export const switchNotebookTab = (...args) => fonctions.switchNotebookTab(...args);
export const commentAuthor = (...args) => fonctions.commentAuthor(...args);
export const currentVoter = (...args) => fonctions.currentVoter(...args);
export const renderVotes = (...args) => fonctions.renderVotes(...args);
export const renderWishlist = (...args) => fonctions.renderWishlist(...args);
