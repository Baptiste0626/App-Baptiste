/**
 * Prospection des cabinets : constantes, 30 cabinets de départ autour de Nice
 * et règles de calcul (perte estimée, relances).
 * Les cabinets viennent d'annuaires publics (novembre 2026) : coordonnées à vérifier avant l'appel.
 */
import { addDays, todayISO } from './dates';
import { normalize, uid } from './format';

export const CABINET_STATUSES = [
  { key: 'a_appeler', label: 'À appeler', tone: 'neutral' },
  { key: 'pas_repondu', label: 'Pas de réponse', tone: 'warning' },
  { key: 'a_rappeler', label: 'À rappeler', tone: 'info' },
  { key: 'audit', label: 'Audit calé', tone: 'violet' },
  { key: 'essai', label: 'Essai en cours', tone: 'info' },
  { key: 'client', label: 'Client', tone: 'success' },
  { key: 'perdu', label: 'Pas intéressé', tone: 'danger' },
];
export const statusOf = (key) => CABINET_STATUSES.find((s) => s.key === key) ?? CABINET_STATUSES[0];

export const CABINET_TYPES = ['Cabinet médical', 'Médecin généraliste', 'Maison de santé', 'Centre médical', 'Cabinet paramédical', 'Artisan du bâtiment', 'Agence immobilière'];
export const LOGICIELS = ['', 'Doctolib', 'Maiia', 'Keldoc', 'Weda', 'Crossway', 'MLM', 'Doctolib + Maiia', 'Serveur vocal', 'Aucun', 'Autre'];

/** Boutons rapides à cliquer juste après un appel ou une visite. */
export const QUICK_RESULTS = [
  { statut: 'pas_repondu', label: 'Pas de réponse', log: 'Appel : pas de réponse', days: 2 },
  { statut: 'a_rappeler', label: 'À rappeler', log: 'Appel : à rappeler', days: 3 },
  { statut: 'audit', label: 'Audit calé', log: 'Audit gratuit calé', days: 0 },
  { statut: 'perdu', label: 'Pas intéressé', log: 'Pas intéressé', days: 90 },
];

export const WEEKLY_GOAL = 3;

const NOTE_MSP = 'Maison de santé : plusieurs professionnels libéraux, souvent un secrétariat partagé. Demander le coordinateur.';
const SRC_MSP = 'https://www.maisons-et-poles-de-sante.com/maison-de-sante-pluriprofessionnelle/provence-alpes-cote-d-azur/alpes-maritimes/';
const SRC_GARDE = 'https://118-418.medecinsdegarde.fr/medecin/06-Nice.html';
const SRC_BOTTIN_MENTON = 'https://www.bottin.fr/annuaire/medecin-generaliste-a-menton-06083.htm';

// [nom, type, adresse, cp, ville, distance depuis Nice (km), téléphone, logiciel, praticiens, notes, source]
const SEED = [
  ['Cabinet médical et paramédical de Nice Nord','Cabinet médical','93 avenue Cyrille Besset','06100','Nice',0,'04 93 84 99 63','','', 'Ouvert jusqu’à 20 h selon une fiche ancienne.','https://www.pagesjaunes.fr/pros/07603567'],
  ['Cabinet médical du Phoenix','Cabinet médical','282 avenue de la Californie','06200','Nice',0,'04 93 21 24 25','Doctolib','5', '5 généralistes, RDV Doctolib du lundi au vendredi. Cabinet créé et géré par BTOUBIB : le décideur est peut-être BTOUBIB.','https://btoubib.com/cabinet-medical-du-phoenix-medecin-generaliste-nice-ouest-californie-ferber/'],
  ['Cabinet des docteurs Lecoq et Groboz','Cabinet médical','341 chemin de la Ginestière','06200','Nice',0,'04 93 52 90 86','Doctolib + Maiia','2', '2 médecins, au-dessus d’une pharmacie. RDV en ligne.','https://www.doctolib.fr/cabinet-medical/nice/cabinet-de-medecins-generalistes'],
  ['C7 Santé','Cabinet médical','39 rue Lamartine','06000','Nice',0,'04 93 01 28 89','','', 'Ouvert le dimanche selon PagesJaunes.','https://www.pagesjaunes.fr/pros/56432535'],
  ['Cabinet de médecine générale Europole','Cabinet médical','Avenue Jean Médecin','06000','Nice',0,'','Doctolib','3', 'Plusieurs généralistes (Dr Rizea, Dr Grigoriu, Dr Lybaert…). Accepte de nouveaux patients. Téléphone à trouver.','https://www.doctolib.fr/cabinet-medical/nice/cabinet-de-medecine-generale-europole'],
  ['Dr Hervé Jolly','Médecin généraliste','38 boulevard Gorbella','06100','Nice',0,'04 93 44 07 71','','1', '',SRC_GARDE],
  ['Dr Michel Harquet','Médecin généraliste','1 rue Désirée Clary','06000','Nice',0,'04 93 80 07 75','','1', '',SRC_GARDE],
  ['Maison de santé Nice Les Moulins','Maison de santé','','06200','Nice',0,'','','', NOTE_MSP,SRC_MSP+'nice/'],
  ['Maison de santé Iris Azur','Maison de santé','','06000','Nice',0,'','','', NOTE_MSP,SRC_MSP+'nice/'],
  ['Maison de santé Saint-Roch','Maison de santé','','06300','Nice',0,'','','', NOTE_MSP,SRC_MSP+'nice/'],
  ['Maison de santé Magnan Madeleine','Maison de santé','','06200','Nice',0,'','','', NOTE_MSP,SRC_MSP+'nice/'],
  ['Maison de santé de l’Ariane','Maison de santé','','06300','Nice',0,'','','', NOTE_MSP,SRC_MSP+'nice/'],
  ['Maison de santé Nice Centre Est','Maison de santé','','06300','Nice',0,'','','', NOTE_MSP,SRC_MSP+'nice/'],
  ['Maison de santé Azur Nice Nord Las Planas','Maison de santé','','06100','Nice',0,'','','', NOTE_MSP,SRC_MSP+'nice/'],
  ['Maison de santé de l’Olivier','Maison de santé','','06340','La Trinité',8,'','','', NOTE_MSP,SRC_MSP],
  ['Maison de santé du Square','Maison de santé','','06700','Saint-Laurent-du-Var',10,'','','', NOTE_MSP,SRC_MSP],
  ['Cabinet du Dr Marine Burger','Médecin généraliste','105 avenue des Alpes','06800','Cagnes-sur-Mer',14,'04 22 13 52 54','Serveur vocal','1', 'A déjà un serveur vocal pour les RDV : insister sur les urgences, les messages et le 24 h/24.','https://www.docteur-burger.fr/'],
  ['Dr Laure Lobies','Médecin généraliste','Boulevard Kennedy','06800','Cagnes-sur-Mer',14,'04 93 22 88 44','','1', '','https://www.pagesjaunes.fr/pros/56070029'],
  ['Cabinet des docteurs Albergel et Amouyal','Cabinet médical','37 avenue de Cannes','06160','Antibes',24,'04 93 61 28 83','Doctolib','2', '','https://www.doctolib.fr/cabinet-medical/antibes/cabinet-du-dr-albergel-amouyal'],
  ['Sano Centre médical','Centre médical','44 avenue Robert Soleau','06600','Antibes',23,'04 83 65 19 73','','', 'Centre médical : vérifier qu’il reste sous 10 salariés.','https://www.centresano.com/'],
  ['Centre médical 84 rue d’Antibes','Centre médical','84 rue d’Antibes','06400','Cannes',33,'04 92 98 60 60','Doctolib','', '','https://www.doctolib.fr/cabinet-medical/cannes/centre-medical-84-rue-d-antibes'],
  ['Maison de santé du Plan de Grasse','Maison de santé','','06130','Grasse',40,'','','', NOTE_MSP,SRC_MSP+'grasse/'],
  ['Maison de santé Centifolia Pays de Grasse','Maison de santé','','06130','Grasse',40,'','','', NOTE_MSP,SRC_MSP+'grasse/'],
  ['Maison de santé Les Collines','Maison de santé','','06130','Grasse',40,'','','', NOTE_MSP,SRC_MSP+'grasse/'],
  ['Maison de santé Marie Curie','Maison de santé','','06130','Grasse',40,'','','', NOTE_MSP,SRC_MSP+'grasse/'],
  ['Dr Mickael Boyadjian','Médecin généraliste','67 avenue Paul Doumer','06190','Roquebrune-Cap-Martin',25,'04 93 78 08 97','','1', '','https://www.menton-riviera-merveilles.fr/offres/dr-boyadjian-mickael-roquebrune-cap-martin-fr-3157578/'],
  ['Cabinet du Dr Victor Guiot','Médecin généraliste','27 avenue Jean Monnet','06190','Roquebrune-Cap-Martin',25,'04 93 28 43 95','','1', 'Médecine générale et échographie.','https://docteurguiot.com/'],
  ['Maison de santé du Littoral','Maison de santé','2 rue Antoine Péglion','06500','Menton',31,'04 92 07 28 60','Doctolib','', 'Plusieurs généralistes (Dr Taquet, Dr de Hauteclocque…). Secrétariat sur place, sites à Roquebrune.','https://www.doctolib.fr/maison-de-sante/menton/maison-de-sante-du-littoral-msp'],
  ['Dr Franck Dalfin','Médecin généraliste','9 avenue Carnot','06500','Menton',31,'04 93 35 71 91','','1', '',SRC_BOTTIN_MENTON],
  ['Dr Riccardo Li Vigni','Médecin généraliste','15 rue de la République','06500','Menton',31,'04 93 35 77 35','','1', '',SRC_BOTTIN_MENTON],
];

export function newCabinet(extra = {}) {
  return {
    id: uid('c'), nom: '', type: 'Cabinet médical', adresse: '', cp: '', ville: '', distance: '', tel: '', web: '',
    praticiens: '', logiciel: '', decideur: '', appelsSem: '', rdvMois: '', valeur: 30, objection: '',
    statut: 'a_appeler', relance: '', notes: '', source: '', verifie: false, historique: [],
    createdAt: new Date().toISOString(),
    ...extra,
  };
}

export function seedCabinets() {
  return SEED.map(([nom, type, adresse, cp, ville, distance, tel, logiciel, praticiens, notes, source]) =>
    newCabinet({ nom, type, adresse, cp, ville, distance, tel, logiciel, praticiens, notes, source }));
}

export const isActive = (c) => !['client', 'perdu'].includes(c.statut);

/** Perte estimée par mois : RDV non honorés + 1 appel manqué sur 4 qui était un RDV. */
export function estimatedLoss(c) {
  const v = Number(c.valeur) || 0, r = Number(c.rdvMois) || 0, a = Number(c.appelsSem) || 0;
  if (!r && !a) return null;
  return Math.round(r * v + a * 4.33 * 0.25 * v);
}

export const distanceLabel = (c) => (c.distance === '' || c.distance == null || Number(c.distance) === 0 ? '' : `≈ ${c.distance} km`);

export function dueFollowUps(list) {
  const t = todayISO();
  return list.filter((c) => isActive(c) && c.relance && c.relance <= t);
}

/** Lundi de la semaine en cours, au format YYYY-MM-DD. */
function weekStart() {
  const d = new Date();
  return addDays(todayISO(), -((d.getDay() + 6) % 7));
}
export const contactedThisWeek = (list) => {
  const ws = weekStart();
  return list.filter((c) => c.historique.some((h) => h.date.slice(0, 10) >= ws)).length;
};

export function filterCabinets(list, { query, statut, ville, sort }) {
  const q = normalize(query.trim());
  const order = (k) => CABINET_STATUSES.findIndex((s) => s.key === k);
  const sorters = {
    relance: (a, b) => (isActive(b) - isActive(a)) || (a.relance || '9999').localeCompare(b.relance || '9999')
      || order(a.statut) - order(b.statut) || (Number(a.distance) || 0) - (Number(b.distance) || 0),
    distance: (a, b) => (Number(a.distance) || 0) - (Number(b.distance) || 0) || a.nom.localeCompare(b.nom, 'fr'),
    statut: (a, b) => order(a.statut) - order(b.statut) || a.nom.localeCompare(b.nom, 'fr'),
    nom: (a, b) => a.nom.localeCompare(b.nom, 'fr'),
  };
  return list
    .filter((c) => (!statut || c.statut === statut) && (!ville || c.ville === ville))
    .filter((c) => !q || normalize([c.nom, c.ville, c.adresse, c.tel, c.type, c.notes].join(' ')).includes(q))
    .sort(sorters[sort] || sorters.relance);
}

/** Applique un résultat rapide : statut, historique et date de relance. */
export function applyQuickResult(c, r) {
  return {
    ...c,
    statut: r.statut,
    historique: [...c.historique, { date: new Date().toISOString(), txt: r.log }],
    relance: r.days ? addDays(todayISO(), r.days) : c.relance,
  };
}

export function toCSV(list) {
  const cols = [['nom', 'Nom'], ['type', 'Type'], ['adresse', 'Adresse'], ['cp', 'Code postal'], ['ville', 'Ville'], ['distance', 'Distance (km)'],
    ['tel', 'Téléphone'], ['praticiens', 'Praticiens'], ['logiciel', 'Logiciel'], ['decideur', 'Décideur'], ['appelsSem', 'Appels manqués / sem.'],
    ['rdvMois', 'RDV non honorés / mois'], ['valeur', 'Valeur RDV'], ['objection', 'Objection'], ['statut', 'Statut'], ['relance', 'Prochaine action'],
    ['notes', 'Notes'], ['source', 'Source']];
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [cols.map((c) => cell(c[1])).join(';'),
    ...list.map((c) => cols.map(([k]) => cell(k === 'statut' ? statusOf(c.statut).label : c[k])).join(';'))].join('\r\n');
}
