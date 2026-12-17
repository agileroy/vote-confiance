// Logique pure du vote de confiance : libellés, code de salle, validations, moyenne, verdict, répartition,
// tours, synthèse et liste « Mes votes ». Ni DOM ni base : testée avec Node.js, utilisée par
// confiance-store.js et ui.js.

export const LABELS = Object.freeze([
  'Je ne m\'engage pas : c\'est bloquant',
  'J\'ai de fortes réserves',
  'J\'ai des réserves, mais je m\'engage',
  'Je suis confiant',
  'Je suis très confiant',
]);
export const MIN_VOTE = 1;
export const MAX_VOTE = 5;
/** Verdict (règle SAFe) : l'équipe s'engage si la moyenne est d'au moins 3. */
export const SEUIL_ENGAGEMENT = 3;
/** Votes « à écouter » : 1 ou 2 doigts. */
export const LOW_MAX = 2;
export const MAX_ROUNDS = 20;
export const TITLE_MAX = 80;
export const COMMENT_MAX = 500;
export const CODE_LENGTH = 4;
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const COMMENT_ID_LENGTH = 20;
export const COMMENT_ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
export const ROOM_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const MINE_MAX = 50;
export const STATUS = Object.freeze({ open: 'open', revealed: 'revealed' });

export const VERDICT_YES = 'L\'équipe s\'engage';
export const VERDICT_NO = 'Pas d\'engagement pour l\'instant';

/* ---------- Votes ---------- */

export function isValidVote(value) {
  return Number.isInteger(value) && value >= MIN_VOTE && value <= MAX_VOTE;
}

/** Libellé d'un vote (1 à 5), chaîne vide sinon. */
export function labelFor(value) {
  return isValidVote(value) ? LABELS[value - 1] : '';
}

/* ---------- Tours ---------- */

/**
 * Le tour est rangé en base sous forme de chaîne (« 1 » à « 20 ») : les règles de sécurité ne comparent
 * alors que des chaînes, sans conversion de nombre en texte.
 */
export function isValidRoundKey(key) {
  return typeof key === 'string' && /^([1-9]|1[0-9]|20)$/.test(key);
}

/** Numéro du tour en cours d'une salle (1 par défaut). */
export function roundOf(meta) {
  return isValidRoundKey(meta?.round) ? Number(meta.round) : 1;
}

/** Clé du tour suivant, ou null au-delà de 20 tours. */
export function nextRoundKey(meta) {
  const next = roundOf(meta) + 1;
  return next <= MAX_ROUNDS ? String(next) : null;
}

/** Numéros des tours de 1 au tour en cours. */
export function roundNumbers(meta) {
  return Array.from({ length: roundOf(meta) }, (_, i) => i + 1);
}

/* ---------- Code de salle ---------- */

/** Code saisi : majuscules, sans espaces. */
export function normalizeCode(code) {
  return String(code ?? '').replace(/\s+/g, '').toUpperCase();
}

export function isValidCode(code) {
  return new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`).test(code);
}

export function generateCode(random = Math.random) {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  return code;
}

/** Identifiant aléatoire d'un commentaire : sans lien avec l'heure ni avec l'auteur. */
export function generateCommentId(random = Math.random) {
  let id = '';
  for (let i = 0; i < COMMENT_ID_LENGTH; i += 1) id += COMMENT_ID_ALPHABET[Math.floor(random() * COMMENT_ID_ALPHABET.length)];
  return id;
}

export function isValidCommentId(id) {
  return new RegExp(`^[a-z0-9]{${COMMENT_ID_LENGTH}}$`).test(String(id ?? ''));
}

/* ---------- Titre et commentaire ---------- */

export function normalizeTitle(title) {
  return String(title ?? '').trim().replace(/\s+/g, ' ');
}

/** Message d'erreur pour un titre (facultatif), null s'il convient. */
export function validateTitle(title) {
  const value = normalizeTitle(title);
  if ([...value].length > TITLE_MAX) return `Le titre fait ${TITLE_MAX} caractères au plus.`;
  return null;
}

export function normalizeComment(text) {
  return String(text ?? '').replace(/\r\n?/g, '\n').trim();
}

/** Longueur comptée comme les règles de la base (unités UTF-16). */
export function commentLength(text) {
  return normalizeComment(text).length;
}

export function validateComment(text) {
  const length = commentLength(text);
  if (!length) return 'Écrivez votre commentaire.';
  if (length > COMMENT_MAX) return `Le commentaire fait ${COMMENT_MAX} caractères au plus.`;
  return null;
}

/* ---------- Résultats d'un tour ---------- */

/** Votes valides d'un tour, à partir du nœud `votes` ({ uid → valeur }). */
export function valuesOf(votes) {
  return Object.values(votes ?? {}).filter(isValidVote);
}

/** Moyenne arrondie à une décimale (null sans vote). */
export function average(values) {
  if (!values.length) return null;
  const sum = values.reduce((total, n) => total + n, 0);
  return Math.round((sum / values.length) * 10) / 10;
}

/** Moyenne écrite à la française : « 3,6 ». */
export function formatAverage(value) {
  if (value === null || value === undefined) return '–';
  return value.toFixed(1).replace('.', ',');
}

/** Nombre de votes à 1 ou 2 doigts. */
export function lowCount(values) {
  return values.filter((n) => n <= LOW_MAX).length;
}

/**
 * Verdict d'un tour : { engaged, average, count, low }. `engaged` est null sans vote ; il compare la
 * moyenne exacte (non arrondie) au seuil, pour qu'un 2,96 arrondi à 3,0 ne passe pas pour un engagement.
 */
export function verdict(values) {
  if (!values.length) return { engaged: null, average: null, count: 0, low: 0 };
  const sum = values.reduce((total, n) => total + n, 0);
  return {
    engaged: sum >= SEUIL_ENGAGEMENT * values.length,
    average: average(values),
    count: values.length,
    low: lowCount(values),
  };
}

export function verdictText(engaged) {
  if (engaged === null || engaged === undefined) return 'Aucun vote';
  return engaged ? VERDICT_YES : VERDICT_NO;
}

/** Encart des votes à 1 ou 2 : « 1 vote à 1 ou 2 : à écouter avant de conclure », chaîne vide sans tel vote. */
export function lowText(low) {
  if (!low) return '';
  return `${plural(low, 'vote')} à 1 ou 2 : à écouter avant de conclure`;
}

/** Répartition de 5 à 1 : [{ value, count, percent }], percent arrondi à l'entier. */
export function distribution(values) {
  const total = values.length;
  const rows = [];
  for (let value = MAX_VOTE; value >= MIN_VOTE; value -= 1) {
    const count = values.filter((n) => n === value).length;
    rows.push({ value, count, percent: total ? Math.round((count / total) * 100) : 0 });
  }
  return rows;
}

/** Commentaires à afficher, dans l'ordre de leurs identifiants aléatoires. */
export function commentsOf(comments) {
  return Object.entries(comments ?? {})
    .filter(([, text]) => typeof text === 'string' && text.trim())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([, text]) => text);
}

/** Participants connectés (au moins un onglet ouvert). */
export function connectedCount(participants) {
  return Object.values(participants ?? {})
    .filter((p) => p?.connections && Object.keys(p.connections).length > 0).length;
}

export function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count > 1 ? pluralForm : singular}`;
}

/**
 * Tours révélés d'une salle, pour la frise, « Mes votes » et la synthèse : [{ round, ...verdict, comments }].
 * `rounds` = { "1": { votes, comments }, … } ; le tour en cours n'est compté que s'il est révélé.
 */
export function revealedRounds(meta, rounds) {
  const current = roundOf(meta);
  return roundNumbers(meta)
    .filter((n) => n < current || meta?.status === STATUS.revealed)
    .map((n) => {
      const data = rounds?.[String(n)] ?? {};
      return { round: n, ...verdict(valuesOf(data.votes)), values: valuesOf(data.votes), comments: commentsOf(data.comments) };
    });
}

/** Étiquette d'un tour dans la frise : « Tour 2 · 3,4 · Engagement ». */
export function roundChipText({ round, engaged, average: avg }) {
  if (engaged === null) return `Tour ${round} · aucun vote`;
  return `Tour ${round} · ${formatAverage(avg)} · ${engaged ? 'Engagement' : 'Pas d\'engagement'}`;
}

/* ---------- Mes votes (mémorisés dans le navigateur) ---------- */

/** Lit la liste mémorisée : [{ code, createdAt }], valide, sans doublon, la plus récente d'abord. */
export function parseMine(raw) {
  let list;
  try { list = JSON.parse(raw ?? '[]'); } catch { list = []; }
  if (!Array.isArray(list)) list = [];
  const seen = new Set();
  return list
    .filter((e) => e && isValidCode(e.code) && typeof e.createdAt === 'number')
    .sort((a, b) => b.createdAt - a.createdAt)
    .filter((e) => (seen.has(e.code) ? false : seen.add(e.code)))
    .slice(0, MINE_MAX)
    .map(({ code, createdAt }) => ({ code, createdAt }));
}

export function addMine(list, code, createdAt) {
  return parseMine(JSON.stringify([{ code, createdAt }, ...list.filter((e) => e.code !== code)]));
}

export function removeMine(list, code) {
  return list.filter((e) => e.code !== code);
}

/** Date courte à la française : « 17 déc. 2026, 14:05 ». */
export function formatDate(ms) {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));
}

/**
 * Synthèse à coller dans un compte rendu : titre, date, puis pour chaque tour révélé la moyenne, le verdict,
 * les votes à 1 ou 2, la répartition et les commentaires. `meta` = { title, createdAt, round, status } ;
 * `rounds` = { "1": { votes, comments }, … }.
 */
export function summaryText(meta, rounds) {
  const when = Number.isFinite(meta?.createdAt) ? ` · ${formatDate(meta.createdAt)}` : '';
  const lines = [`Vote de confiance · ${meta?.title || 'sans titre'}${when}`];
  const done = revealedRounds(meta, rounds);
  if (!done.length) return [...lines, 'Aucun tour révélé.'].join('\n');
  for (const r of done) {
    lines.push('');
    if (r.engaged === null) { lines.push(`Tour ${r.round} : aucun vote`); continue; }
    lines.push(`Tour ${r.round} : ${formatAverage(r.average)} / ${MAX_VOTE}, ${r.engaged ? 'l\'équipe s\'engage' : 'pas d\'engagement'} (${plural(r.count, 'vote')})`);
    if (r.low) lines.push(lowText(r.low));
    lines.push(distribution(r.values).map((row) => `${row.value} : ${row.count}`).join(' · '));
    if (r.comments.length) lines.push('Commentaires :', ...r.comments.map((c) => `- ${c}`));
  }
  return lines.join('\n');
}
