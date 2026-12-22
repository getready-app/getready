// Démonstration publique : le séjour fictif « Printemps au Japon ».

// Seule démonstration publique (demande de Mohamed, 06/12/2026) : un séjour FICTIF au Japon, inspiré de son
// propre voyage (Osaka, Kyoto, Tokyo) mais sans aucune donnée personnelle. Voyageurs, hébergements, vols et
// montants sont inventés ; les lieux cités sont publics. Rien n'est réservé.
export const japanDemoData = {
    tripTitle: "Printemps au Japon 🌸",
    tripStart: "2027-03-29",
    tripEnd: "2027-04-09",
    tripType: "Vacances",
    tripGroup: "Amis",
    budgetCurrency: "EUR",
    budgetPeople: ["Léa", "Yanis"],
    vols: [],
    programme: [
        {
            id: 2701, ville: "Osaka", hotel: "Namba · hébergement à choisir", dateStart: "29 mars", dateEnd: "31 mars",
            maps: "https://maps.google.com/?q=Namba+Osaka", jours: ["29 mars", "30 mars", "31 mars"],
            activites: [
                { id: 27101, date: "29 mars", heure: "17:00", texte: "Arrivée à l’aéroport du Kansai · transfert vers Namba à organiser", lien: "https://maps.google.com/?q=Kansai+International+Airport" },
                { id: 27102, date: "29 mars", heure: "19:30", texte: "Première balade le long du canal de Dōtonbori", lien: "https://maps.google.com/?q=Dotonbori+Osaka" },
                { id: 27103, date: "30 mars", heure: "09:30", texte: "Château d’Osaka et parc Nishinomaru · cerisiers selon la floraison", lien: "https://maps.google.com/?q=Osaka+Castle" },
                { id: 27104, date: "30 mars", heure: "13:00", texte: "Déjeuner au marché Kuromon", lien: "https://maps.google.com/?q=Kuromon+Market+Osaka" },
                { id: 27105, date: "31 mars", heure: "09:00", texte: "Excursion à Nara : parc aux daims et temple Tōdai-ji · trajet en train à vérifier", lien: "https://maps.google.com/?q=Todai-ji+Nara" }
            ]
        },
        {
            id: 2702, ville: "Kyoto", hotel: "Gion · ryokan à choisir", dateStart: "1 avr.", dateEnd: "4 avr.",
            maps: "https://maps.google.com/?q=Gion+Kyoto", jours: ["1 avr.", "2 avr.", "3 avr.", "4 avr."],
            activites: [
                { id: 27201, date: "1 avr.", heure: "10:00", texte: "Trajet Osaka → Kyoto en train · environ 15 min en Shinkansen, ou train local", lien: "https://maps.google.com/?q=Kyoto+Station" },
                { id: 27202, date: "1 avr.", heure: "17:00", texte: "Quartier de Gion et ruelle Hanamikōji en fin de journée", lien: "https://maps.google.com/?q=Hanamikoji+Kyoto" },
                { id: 27203, date: "2 avr.", heure: "07:30", texte: "Sanctuaire Fushimi Inari tôt le matin, pour éviter la foule", lien: "https://maps.google.com/?q=Fushimi+Inari+Taisha" },
                { id: 27204, date: "2 avr.", heure: "14:00", texte: "Temple Kiyomizu-dera et ruelles de Higashiyama", lien: "https://maps.google.com/?q=Kiyomizu-dera" },
                { id: 27205, date: "3 avr.", heure: "08:30", texte: "Forêt de bambous d’Arashiyama et pont Togetsukyō", lien: "https://maps.google.com/?q=Arashiyama+Bamboo+Grove" },
                { id: 27206, date: "3 avr.", heure: "16:00", texte: "Chemin de la Philosophie sous les cerisiers", lien: "https://maps.google.com/?q=Philosopher%27s+Path+Kyoto" },
                { id: 27207, date: "4 avr.", heure: "10:00", texte: "Pavillon d’or (Kinkaku-ji) · horaires à vérifier", lien: "https://maps.google.com/?q=Kinkaku-ji" }
            ]
        },
        {
            id: 2703, ville: "Tokyo", hotel: "Shinjuku · hôtel à choisir", dateStart: "5 avr.", dateEnd: "9 avr.",
            maps: "https://maps.google.com/?q=Shinjuku+Tokyo", jours: ["5 avr.", "6 avr.", "7 avr.", "8 avr.", "9 avr."],
            activites: [
                { id: 27301, date: "5 avr.", heure: "10:00", texte: "Trajet Kyoto → Tokyo en Shinkansen · environ 2 h 15, places à réserver", lien: "https://maps.google.com/?q=Tokyo+Station" },
                { id: 27302, date: "5 avr.", heure: "17:30", texte: "Carrefour de Shibuya à la tombée de la nuit", lien: "https://maps.google.com/?q=Shibuya+Crossing" },
                { id: 27303, date: "6 avr.", heure: "09:00", texte: "Temple Sensō-ji et quartier d’Asakusa", lien: "https://maps.google.com/?q=Senso-ji+Asakusa" },
                { id: 27304, date: "6 avr.", heure: "15:00", texte: "Hanami au parc d’Ueno · selon la floraison", lien: "https://maps.google.com/?q=Ueno+Park+Tokyo" },
                { id: 27305, date: "7 avr.", heure: "10:00", texte: "Sanctuaire Meiji-jingū puis rue Takeshita à Harajuku", lien: "https://maps.google.com/?q=Meiji+Jingu" },
                { id: 27306, date: "7 avr.", heure: "15:30", texte: "Jardin national Shinjuku Gyoen · entrée payante, horaires à vérifier", lien: "https://maps.google.com/?q=Shinjuku+Gyoen" },
                { id: 27307, date: "8 avr.", heure: "10:00", texte: "Journée libre : Akihabara, un musée ou une excursion à choisir", lien: "https://maps.google.com/?q=Akihabara+Tokyo" },
                { id: 27308, date: "9 avr.", heure: "11:00", texte: "Départ de Tokyo · vol et transfert vers l’aéroport à confirmer", lien: "https://maps.google.com/?q=Haneda+Airport" }
            ]
        }
    ],
    checklist: [
        { id: 1, categorie: "PAPIERS & RÉSERVATIONS", texte: "Vérifier la validité du passeport et les formalités pour sa nationalité", checked: true },
        { id: 2, categorie: "PAPIERS & RÉSERVATIONS", texte: "Comparer puis réserver les vols aller-retour", checked: false },
        { id: 3, categorie: "PAPIERS & RÉSERVATIONS", texte: "Réserver les hébergements : Osaka, Kyoto (ryokan), Tokyo", checked: false },
        { id: 4, categorie: "PAPIERS & RÉSERVATIONS", texte: "Choisir entre JR Pass et billets à l’unité selon les trajets", checked: false },
        { id: 5, categorie: "PAPIERS & RÉSERVATIONS", texte: "Souscrire une assurance voyage", checked: false },
        { id: 6, categorie: "À GLISSER DANS LE SAC", texte: "Adaptateur de prise type A (100 V)", checked: true },
        { id: 7, categorie: "À GLISSER DANS LE SAC", texte: "Batterie externe", checked: false },
        { id: 8, categorie: "À GLISSER DANS LE SAC", texte: "Chaussures confortables pour marcher toute la journée", checked: false },
        { id: 9, categorie: "SUR PLACE", texte: "Carte IC (Suica, ICOCA) ou équivalent sur téléphone · disponibilité à vérifier", checked: false },
        { id: 10, categorie: "SUR PLACE", texte: "eSIM ou Pocket Wi-Fi", checked: false },
        { id: 11, categorie: "SUR PLACE", texte: "Un peu d’espèces en yens : certains lieux n’acceptent pas la carte", checked: false },
        { id: 12, categorie: "PETITS PLAISIRS", texte: "Liste des spécialités à goûter : okonomiyaki, takoyaki, matcha…", checked: true }
    ],
    checklistsJour: {
        2701: [{ id: 1, texte: "Vérifier les prévisions de floraison des cerisiers", checked: false }],
        2702: [{ id: 2, texte: "Demander au ryokan si le dîner est compris", checked: false }],
        2703: [{ id: 3, texte: "Réserver les places du Shinkansen Kyoto → Tokyo", checked: false }]
    },
    budget: [
        { id: 27801, nom: "Vols aller-retour · estimation pour deux", amount: 1800, currency: "EUR", eur: 1800, categorie: "Transport", payeurs: [], methode: "", paid: false },
        { id: 27802, nom: "Hébergements · 11 nuits · estimation", amount: 1900, currency: "EUR", eur: 1900, categorie: "Hébergement", payeurs: [], methode: "", paid: false },
        { id: 27803, nom: "Trains (Shinkansen et lignes locales) · estimation", amount: 550, currency: "EUR", eur: 550, categorie: "Transport", payeurs: [], methode: "", paid: false },
        { id: 27804, nom: "Repas et pauses · estimation", amount: 650, currency: "EUR", eur: 650, categorie: "Nourriture", payeurs: [], methode: "", paid: false },
        { id: 27805, nom: "Visites et activités · estimation", amount: 200, currency: "EUR", eur: 200, categorie: "Activités & Billets", payeurs: [], methode: "", paid: false },
        { id: 27806, nom: "Marge pour imprévus · estimation", amount: 100, currency: "EUR", eur: 100, categorie: "Autre", payeurs: [], methode: "", paid: false }
    ],
    infos: [
        {
            id: 27901,
            titre: "Japon au printemps · repères",
            desc: "Séjour fictif du 29 mars au 9 avril 2027 pour deux voyageurs. Les créneaux sont des suggestions, pas des horaires confirmés : ouvertures, prix et trajets restent à vérifier avant le départ. La floraison des cerisiers change chaque année.",
            sources: [
                { label: "Office national du tourisme japonais (JNTO)", url: "https://www.japan.travel/fr/" },
                { label: "France Diplomatie · conseils aux voyageurs", url: "https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/" },
                { label: "Ambassade de France au Japon", url: "https://jp.ambafrance.org/" },
                { label: "Japan Rail Pass · site officiel", url: "https://japanrailpass.net/" }
            ]
        },
        { id: 27902, titre: "Numéros utiles", desc: "Police : 110\nAmbulance et pompiers : 119\nAmbassade de France à Tokyo : coordonnées sur jp.ambafrance.org" },
        { id: 27903, titre: "Hébergements · à réserver", desc: "Namba (Osaka), Gion (Kyoto) et Shinjuku (Tokyo) servent seulement de quartiers repères. Aucun établissement ni aucune nuit ne sont réservés." },
        { id: 27904, titre: "Budget · 5 200 € indicatifs", desc: "Les lignes totalisent 5 200 € pour deux personnes : ce sont des enveloppes fictives, pas des devis ni des achats. Remplace-les par les tarifs réellement trouvés." },
        { id: 27905, titre: "Voyageurs 🌸", desc: "Léa et Yanis sont les voyageurs fictifs de cette démonstration. Les dates, le programme et les montants peuvent être modifiés dans les pages GetReady." }
    ],
    transports: [
        { id: 27701, type: "Train", train: "Shin-Osaka → Kyoto · Shinkansen ou train local", date: "1 avr.", depStation: "Shin-Osaka", depTime: "", depPlatform: "À vérifier", arrStation: "Kyoto", arrTime: "", arrPlatform: "À vérifier", seat: "—", notes: "Trajet court. Billet à l’unité ou JR Pass à décider. Aucun billet n’est acheté." },
        { id: 27702, type: "Train", train: "Kyoto → Tokyo · Shinkansen", date: "5 avr.", depStation: "Kyoto", depTime: "", depPlatform: "À vérifier", arrStation: "Tokyo", arrTime: "", arrPlatform: "À vérifier", seat: "À réserver", notes: "Environ 2 h 15 selon le train. Réserver les places, surtout pendant la floraison. Aucun billet n’est acheté." }
    ],
    billets: [
        { id: 27911, nom: "Vols aller-retour · à choisir", date: "29 mars 2027", statut: "a-reserver", lien: "", notes: "Arrivée prévue à Osaka (Kansai), retour depuis Tokyo le 9 avril 2027. Aucune compagnie, aucun horaire ni tarif n’est renseigné." },
        { id: 27912, nom: "Nuit en ryokan à Kyoto · à réserver", date: "1 avr. 2027", statut: "a-reserver", lien: "", notes: "Auberge traditionnelle, souvent avec dîner et petit-déjeuner. Établissement à choisir." },
        { id: 27913, nom: "Musée Ghibli · optionnel", date: "8 avr. 2027", statut: "a-reserver", lien: "https://www.ghibli-museum.jp/en/", notes: "Billets à horaire fixe, mis en vente longtemps à l’avance. Vérifier les conditions sur le site officiel." }
    ]
};
