// Import d'une réservation en collant l'e-mail de confirmation (js/import-reservation.js, 22/12/2026).
// E-mails inventés (compagnies et lieux réels, personnes et références fictives) : chaque type est reconnu et ses
// champs lus ; rien n'est envoyé (le module n'a ni fetch, ni import, ni accès à la page).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { alerteDate, datesDuTexte, heuresDuTexte, lireConfirmation, referenceDuTexte } from '../js/import-reservation.js';

const EMAILS = {
    vol: `Air France — Confirmation de votre réservation
Référence de réservation : QX7Z9K
Passager : Léa Exemple
Vol AF1234 — jeudi 16 avril 2027
Départ : Paris (CDG) 07:45, Terminal 2E
Arrivée : Lisbonne (LIS) 09:30, Terminal 1
Siège : 14C
Bon voyage !`,
    volEscale: `Your booking is confirmed — Qatar Airways
Booking reference: ABC123
Flight QR 40 Paris (CDG) 16:25 → Doha (DOH) 23:55
Flight QR 812 Doha (DOH) 02:10 → Tokyo (NRT) 18:20
Date: March 29, 2027
Seats: 32A and 32B`,
    train: `SNCF Connect — Votre voyage est confirmé
Référence dossier : WXYZAB
TGV INOUI 6201 — mardi 20 avril 2027
Départ : Paris Gare de Lyon à 08:07
Arrivée : Marseille Saint-Charles à 11:26
Voiture 12 — Place 45
Bon voyage !`,
    hotel: `Booking.com — Votre réservation est confirmée
Hôtel Les Mouettes
Adresse : 5 quai Duguay-Trouin, 35400 Saint-Malo, France
Numéro de confirmation : 4021.553.118
Arrivée : jeu. 21 janvier 2027 (à partir de 15:00)
Départ : dim. 24 janvier 2027 (jusqu'à 11:00)
3 nuits, 1 chambre double`,
    billet: `Merci pour votre achat !
Événement : Visite guidée du Mont-Saint-Michel
Lieu : Mont-Saint-Michel, 50170 Le Mont-Saint-Michel
Date : samedi 23 janvier 2027 à 10h30
2 billets adultes
Référence : MSM-88421`,
    rien: `Bonjour, voici les photos de samedi. À bientôt !`,
    airbnb: `Airbnb — Reservation confirmed
Cosy apartment near Alfama
Check-in: Fri, April 16, 2027 after 4:00 PM
Checkout: Mon, April 19, 2027 before 11:00 AM
Address: Rua dos Remédios 12, 1100-445 Lisboa, Portugal
Confirmation code: HMXK4Q2T9P
3 nights · 2 guests`,
    eurostar: `Eurostar booking confirmation
Booking reference: EQ4TZP
Train 9012 from London St Pancras International to Paris Gare du Nord
Departure: Saturday 3 July 2027 at 09:01
Arrival: 12:20
Coach 5, Seat 61`,
};

test('vol direct : compagnie, numéro, aéroports, horaires, terminaux, siège, référence, date', () => {
    const r = lireConfirmation(EMAILS.vol);
    assert.equal(r.type, 'vol');
    assert.deepEqual(r.champs, { compagnie: 'Air France', num1: 'AF1234', dep: 'CDG', depCity: 'Paris', arr: 'LIS', arrCity: 'Lisbonne', depTime: '07:45', arrTime: '09:30', depTerminal: '2E', arrTerminal: '1', seats: '14C', pnr: 'QX7Z9K', date: '16 avr.' });
    assert.deepEqual(r.aVerifier, []);
    assert.equal(r.resume, 'Air France · AF1234 · CDG → LIS · 16 avr.');
});

test('vol avec escale, en anglais : escale, deux numéros, quatre horaires, deux sièges', () => {
    const r = lireConfirmation(EMAILS.volEscale);
    assert.equal(r.type, 'vol');
    assert.equal(r.champs.layoverCode, 'DOH');
    assert.deepEqual([r.champs.num1, r.champs.num2], ['QR40', 'QR812']);
    assert.deepEqual([r.champs.depTime, r.champs.layoverArrTime, r.champs.layoverDepTime, r.champs.arrTime], ['16:25', '23:55', '02:10', '18:20']);
    assert.equal(r.champs.seats, '32A, 32B');
    assert.equal(r.champs.date, '29 mars');
});

test('train SNCF : numéro, gares (sans « à » ni heure), horaires, voiture et place, référence', () => {
    const r = lireConfirmation(EMAILS.train);
    assert.equal(r.type, 'train');
    assert.deepEqual(r.champs, { type: 'Train', train: 'TGV INOUI 6201', depStation: 'Paris Gare de Lyon', arrStation: 'Marseille Saint-Charles', depTime: '08:07', arrTime: '11:26', seat: 'Voiture 12, place 45', notes: 'Référence : WXYZAB', date: '20 avr.' });
});

test('Eurostar en anglais : gares lues dans « from … to … »', () => {
    const r = lireConfirmation(EMAILS.eurostar);
    assert.equal(r.type, 'train');
    assert.deepEqual([r.champs.train, r.champs.depStation, r.champs.arrStation, r.champs.date], ['Eurostar 9012', 'London St Pancras International', 'Paris Gare du Nord', '3 juil.']);
});

test('hôtel (Booking) et appartement (Airbnb, heure « 4:00 PM ») : réservation du carnet, départ dans les notes', () => {
    const hotel = lireConfirmation(EMAILS.hotel);
    assert.equal(hotel.type, 'hebergement');
    assert.deepEqual(hotel.champs, { statut: 'confirme', nom: 'Hôtel Les Mouettes', lieu: '5 quai Duguay-Trouin, 35400 Saint-Malo, France', date: '21 janv.', heure: '15:00', reference: '4021.553.118', notes: 'Départ : 24 janv. (avant 11:00) · 3 nuits' });
    const appart = lireConfirmation(EMAILS.airbnb);
    assert.equal(appart.type, 'hebergement');
    assert.deepEqual([appart.champs.nom, appart.champs.date, appart.champs.heure, appart.champs.reference], ['Cosy apartment near Alfama', '16 avr.', '16:00', 'HMXK4Q2T9P']);
});

test('billet : activité, lieu, date, heure « 10h30 », référence, nombre de billets', () => {
    const r = lireConfirmation(EMAILS.billet);
    assert.equal(r.type, 'billet');
    assert.deepEqual(r.champs, { statut: 'confirme', nom: 'Visite guidée du Mont-Saint-Michel', lieu: 'Mont-Saint-Michel, 50170 Le Mont-Saint-Michel', date: '23 janv.', heure: '10:30', reference: 'MSM-88421', notes: '2 billet(s)' });
});

// Même présentation que les billets Trip.com (étiquettes sous les valeurs, chinois, japonais, anglais) ; tout est inventé.
const BILINGUE = `電子票 E-Ticket
【2027NEW】京都塔(100m)成人票/Kyoto Tower
100m Adult
京都タワー 入場券
订单编号/注文番号
Order Number
客人姓名/お客様名前
Guest Name
Lea Exemple
10000000000001 使用日/利用日
2027-04-07
時
Date
2027040799 17:30-18:00
SYS D Order
Number
1-20000000000000002
Ticket Number
0a0a0a0a
Sale Price
1000.0 円
請於京都塔 3 樓出示QR Code後入場。地址：
Instructions:
Please present your QR code at the 3rd floor of
Kyoto Tower to gain entry.Address: 1-2-3
Quartier inventé, Kyoto
Trip.com/携程旅行网`;

test('billet bilingue (modèle Trip.com) : nom en lettres latines, adresse coupée en deux, date, créneau ; pas de référence devinée', () => {
    const r = lireConfirmation(BILINGUE);
    assert.equal(r.type, 'billet');
    assert.deepEqual(r.champs, { statut: 'confirme', nom: 'Kyoto Tower', lieu: '1-2-3 Quartier inventé, Kyoto', date: '7 avr.', heure: '17:30', notes: 'Entrée entre 17:30 et 18:00' });
    assert.equal(r.jour, '2027-04-07');
});

// Mail Trip.com imprimé depuis Gmail (même présentation, tout est inventé) : la date d'envoi et celle de l'impression
// passent avant celle de la visite, l'adresse est coupée en deux lignes.
const GMAIL = `Lea Exemple <lea@exemple.test>
Réservation Trip.com réussie (réservation nº 1000000000000001)
Trip.com <ne-pas-repondre@exemple.test> 11 octobre 2027 à 12:52
À : lea@exemple.test
N° réservation 1000000000000001
La réservation nº #1000000000000001 PIN:0000 a été confirmée avec succès.
Tour de Kyoto
Tour de Kyoto Billet d'entrée à la plateforme d'observation Adulte (Plus de 15 ans) -
17h30-17h59 Quantité et nombre des billets×2，Date d'utilisation :12 octobre 2027(heure locale)
Votre adresse e-mail anonyme : abc@exemple.test
22/12/2027 10:54 Gmail - Réservation Trip.com réussie (réservation nº 1000000000000001)
Adresse d'utilisation :Point de retrait des billets, 3ème étage, Tour de Kyoto, 1-2-3 Quartier inventé, Arrondissement de
Shimogyo, Kyoto 600-0000
Heure d'entrée : 17:30~17:59,créneau horaire
Informations supplémentaires : présentez votre QR code.`;

test('mail Trip.com imprimé depuis Gmail : date de la visite et non de l’envoi, nom, adresse entière, créneau, nombre, référence', () => {
    const r = lireConfirmation(GMAIL);
    assert.equal(r.type, 'billet');
    assert.deepEqual(r.champs, { statut: 'confirme', nom: 'Tour de Kyoto', lieu: 'Point de retrait des billets, 3ème étage, Tour de Kyoto, 1-2-3 Quartier inventé, Arrondissement de Shimogyo, Kyoto 600-0000', date: '12 oct.', heure: '17:30', reference: '1000000000000001', notes: '2 billet(s) · Entrée entre 17:30 et 17:59' });
    assert.equal(r.jour, '2027-10-12');
});

test('en-têtes de mail : la date d’envoi n’est jamais prise pour celle du voyage, pour tous les types', () => {
    const entetes = [
        'Service <info@exemple.test> 2 mars 2027 à 08:15',
        'De : Service <info@exemple.test>\nDate : 2 mars 2027 à 08:15\nObjet : Confirmation\nÀ : lea@exemple.test',
        'From: Service <info@exemple.test>\nSent: Tuesday, March 2, 2027 8:15 AM\nTo: lea@exemple.test\nSubject: Booking',
        'Le 2 mars 2027 à 08:15, Service <info@exemple.test> a écrit :',
        '02/03/2027 08:15 Gmail - Confirmation'
    ];
    for (const nom of ['vol', 'volEscale', 'train', 'hotel', 'billet', 'airbnb', 'eurostar']) {
        const seul = lireConfirmation(EMAILS[nom]);
        for (const entete of entetes) {
            const avec = lireConfirmation(`${entete}\n${EMAILS[nom]}`);
            assert.deepEqual([avec.type, avec.champs, avec.jour], [seul.type, seul.champs, seul.jour], `${nom} après « ${entete.slice(0, 40)} »`);
        }
    }
});

test('année : gardée dans tous les formats, et date hors du séjour signalée', () => {
    assert.deepEqual(datesDuTexte('16 avril 2027, April 7, 2028, 2026-10-12, 05/06/27, 3 mai').map(d => d.annee), [2027, 2028, 2026, 2027, 0]);
    assert.equal(lireConfirmation(EMAILS.vol).jour, '2027-04-16');
    assert.equal(alerteDate('2026-10-12', '2027-03-29', '2027-04-09'), 'Attention : la date lue, le 12 oct. 2026, est en dehors de ton séjour.');
    assert.equal(alerteDate('2027-03-29', '2027-03-29', '2027-04-09'), '');
    assert.equal(alerteDate('2027-04-09', '2027-03-29', '2027-04-09'), '');
    assert.equal(alerteDate('', '2027-03-29', '2027-04-09'), '');
    assert.equal(alerteDate('2026-10-12', '', ''), '', 'séjour sans dates : rien à comparer');
});

test('rien de reconnu : un message ordinaire, un texte vide ; le type peut être imposé par la personne', () => {
    assert.equal(lireConfirmation(EMAILS.rien).type, null);
    assert.equal(lireConfirmation('   ').type, null);
    assert.equal(lireConfirmation(undefined).type, null);
    const impose = lireConfirmation(EMAILS.hotel, 'billet');
    assert.equal(impose.type, 'billet');
    assert.equal(lireConfirmation(EMAILS.vol, 'inconnu').type, 'vol', 'un type inconnu est ignoré');
});

test('petits lecteurs : dates en plusieurs formats, heures 24 h et AM/PM, références en majuscules seulement', () => {
    assert.deepEqual(datesDuTexte('le 1er mars, le 2027-04-16, le 05/06/2027 et April 7, 2027').map(d => [d.jour, d.mois]), [[1, 2], [16, 3], [5, 5], [7, 3]]);
    assert.deepEqual(heuresDuTexte('à 9h, 14h30, 23:05, 12:15 AM et 1:30 pm, 45 min').map(h => h.heure), ['09:00', '14:30', '23:05', '00:15', '13:30']);
    assert.equal(referenceDuTexte('Référence dossier : merci'), '');
    assert.equal(referenceDuTexte('Booking reference: ab12cd'), '');
    assert.equal(referenceDuTexte('PNR : X7K2PQ'), 'X7K2PQ');
});

test('rien n’est envoyé : ni réseau, ni import, ni page ; texte coupé à 20 000 caractères', async () => {
    const source = await readFile(new URL('../js/import-reservation.js', import.meta.url), 'utf8');
    assert.doesNotMatch(source, /\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|\bimport\s*\(|^import\s|document\.|window\.|localStorage/m);
    assert.match(source, /slice\(0, 20000\)/);
    const long = `${EMAILS.vol}\n${'x'.repeat(50000)}`;
    assert.equal(lireConfirmation(long).type, 'vol');
});
