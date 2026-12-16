// Calculs de dates à l'heure de Paris, quel que soit le fuseau du navigateur.

export const FUSEAU = 'Europe/Paris';
export const HEURE_ECHEANCE = 18;

const FORMAT_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

// Découpe "AAAA-MM-JJ" en nombres ; renvoie null si la date n'existe pas (ex. 2026-02-30).
export function lireDate(texte) {
  const m = FORMAT_ISO.exec(texte);
  if (!m) return null;
  const annee = Number(m[1]);
  const mois = Number(m[2]);
  const jour = Number(m[3]);
  const d = new Date(Date.UTC(annee, mois - 1, jour));
  if (d.getUTCFullYear() !== annee || d.getUTCMonth() !== mois - 1 || d.getUTCDate() !== jour) {
    return null;
  }
  return { annee, mois, jour };
}

// Heure murale à Paris pour un instant donné.
function partiesParis(instant) {
  const parties = new Intl.DateTimeFormat('en-GB', {
    timeZone: FUSEAU,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const v = {};
  for (const p of parties) v[p.type] = p.value;
  return {
    annee: Number(v.year),
    mois: Number(v.month),
    jour: Number(v.day),
    heure: Number(v.hour) % 24,
    minute: Number(v.minute),
    seconde: Number(v.second),
  };
}

// Date du jour à Paris, au format "AAAA-MM-JJ".
export function aujourdhuiParis(maintenant = new Date()) {
  const p = partiesParis(maintenant);
  return `${p.annee}-${String(p.mois).padStart(2, '0')}-${String(p.jour).padStart(2, '0')}`;
}

// "AAAA-MM-JJ" -> instant ISO (UTC) correspondant à 18 h, heure de Paris.
export function echeanceParis(texte) {
  const d = lireDate(texte);
  if (!d) throw new Error(`Date invalide : ${texte}`);
  const supposition = Date.UTC(d.annee, d.mois - 1, d.jour, HEURE_ECHEANCE);
  const p = partiesParis(new Date(supposition));
  const murale = Date.UTC(p.annee, p.mois - 1, p.jour, p.heure, p.minute, p.seconde);
  const decalage = murale - supposition; // +1 h en hiver, +2 h en été
  return new Date(supposition - decalage).toISOString();
}
