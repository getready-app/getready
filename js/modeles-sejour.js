// Modèles pour « Nouveau séjour » : seulement des idées à garder ou à décocher. Aucun montant, aucune réservation inventée.
// type et group : mêmes valeurs que dans la fenêtre. Sans group, celui déjà choisi reste.
// Jamais de fiche qui demande une information de santé : le Carnet est visible par toutes les personnes du séjour.
export const MODELS = [
    {
        id: 'week-end', name: 'Week-end', type: 'Week-end',
        tasks: [['ADMINISTRATIF', 'Réserver une table pour le premier soir'], ['TRANSPORT', 'Vérifier l’heure du dernier trajet de retour']],
        expenses: [['Trajet aller-retour', 'Transport'], ['Hébergement', 'Hébergement'], ['Restaurants', 'Nourriture'], ['Sorties et visites', 'Activités & Billets']],
        notes: [['Arrivée à l’hébergement', 'À compléter : heure d’arrivée et façon de récupérer les clés.']]
    },
    {
        id: 'famille', name: 'Vacances en famille', type: 'Vacances', group: 'Famille',
        tasks: [['ADMINISTRATIF', 'Vérifier l’assurance scolaire ou familiale'], ['VÊTEMENTS', 'Doudou et affaires de nuit'], ['TRANSPORT', 'Siège auto ou poussette']],
        expenses: [['Trajet', 'Transport'], ['Hébergement', 'Hébergement'], ['Courses et repas', 'Nourriture'], ['Activités des enfants', 'Activités & Billets']],
        notes: [['Adresse de l’hébergement', 'À compléter : adresse et numéro de l’accueil.'], ['Pharmacie la plus proche', 'À compléter : nom, adresse et horaires.']]
    },
    {
        id: 'road-trip', name: 'Road trip', type: 'Road trip',
        tasks: [['ADMINISTRATIF', 'Vérifier l’assurance et l’assistance du véhicule'], ['ÉLECTRONIQUE', 'Support et câble de téléphone pour la voiture'], ['ÉLECTRONIQUE', 'Télécharger les cartes hors connexion']],
        expenses: [['Carburant ou recharge', 'Transport'], ['Péages et parkings', 'Transport'], ['Hébergements', 'Hébergement'], ['Repas', 'Nourriture']],
        notes: [['Assistance du véhicule', 'À compléter : numéro à appeler en cas de panne.']]
    },
    {
        id: 'pro', name: 'Séjour professionnel', type: 'Voyage professionnel', group: 'Solo',
        tasks: [['ADMINISTRATIF', 'Confirmer les rendez-vous et les adresses'], ['ÉLECTRONIQUE', 'Présentation et documents, aussi hors connexion']],
        expenses: [['Trajet', 'Transport'], ['Taxis et transports sur place', 'Transport'], ['Hôtel', 'Hébergement'], ['Repas', 'Nourriture']],
        notes: [['Contact sur place', 'À compléter : nom et numéro de la personne à prévenir.'], ['Remboursement des frais', 'À compléter : ce qui est remboursé et les justificatifs à garder.']]
    },
    {
        id: 'evenement', name: 'Événement (mariage, concert…)', type: 'Événement',
        tasks: [['ADMINISTRATIF', 'Confirmer ta présence'], ['TRANSPORT', 'Prévoir le retour de nuit']],
        expenses: [['Billet ou participation', 'Activités & Billets'], ['Trajet', 'Transport'], ['Hébergement', 'Hébergement'], ['Tenue et cadeau', 'Shopping']],
        notes: [['Lieu et heure', 'À compléter : adresse, heure d’arrivée et accès.'], ['Contact de l’organisation', 'À compléter : nom et numéro.']]
    },
    {
        id: 'scolaire', name: 'Séjour scolaire', type: 'Autre', group: 'Équipe',
        tasks: [['ADMINISTRATIF', 'Réunir les autorisations parentales'], ['ADMINISTRATIF', 'Vérifier les attestations d’assurance scolaire'], ['ADMINISTRATIF', 'Préparer la liste des accompagnateurs'], ['SANTÉ', 'Trousse de secours du groupe'], ['AUTRE', 'Prévoir les pique-niques du trajet']],
        expenses: [['Car ou train', 'Transport'], ['Hébergement', 'Hébergement'], ['Visites', 'Activités & Billets'], ['Repas', 'Nourriture']],
        notes: [['Rendez-vous de départ', 'À compléter : lieu et heure.'], ['Numéro de l’établissement', 'À compléter : numéro à appeler pendant le séjour.']]
    }
];

export const findModel = id => MODELS.find(model => model.id === id) || null;

// Préparatifs du type et du groupe, puis ceux du modèle, sans doublon.
export function modelTasks(model, suggested) {
    const texts = new Set(suggested.map(task => task.texte));
    return [...suggested, ...(model?.tasks || []).filter(([, texte]) => !texts.has(texte)).map(([categorie, texte]) => ({ categorie, texte }))];
}
export const modelExpenses = model => (model?.expenses || []).map(([nom, categorie]) => ({ nom, categorie }));
export const modelNotes = model => (model?.notes || []).map(([titre, desc]) => ({ titre, desc }));

const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`;
export const modelHint = model => (model ? `Propose en plus ${plural(model.tasks.length, 'préparatif')}, ${plural(model.expenses.length, 'dépense')} à chiffrer et ${plural(model.notes.length, 'fiche')} à remplir. Tu choisis tout à la fin.` : 'Tu peux aussi partir de zéro.');
