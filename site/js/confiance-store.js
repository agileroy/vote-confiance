// Actions du vote de confiance sur la base partagée (Firebase en production, mémoire pour les tests et la démo).
// database.rules.json (branche confiance, publiée depuis le dépôt roti) applique les mêmes contraintes côté
// base. La salle n'a pas de règle de lecture globale : chaque rôle ne lit que les nœuds qui lui sont permis
// (l'animateur ne lit jamais `mine`). Les votes sont rangés par tour : rounds/{tour}/votes, comments, mine, claimed.

import {
  ROOM_TTL_MS, STATUS, generateCode, generateCommentId, isValidCode, isValidCommentId, isValidVote,
  isValidRoundKey, nextRoundKey, roundNumbers, normalizeCode, normalizeComment, normalizeTitle, validateComment,
  validateTitle, revealedRounds, roundOf, valuesOf,
} from './confiance-core.js?v=__VERSION__';

export const ROOT = 'confiance';
const roomPath = (code) => `${ROOT}/rooms/${code}`;
const roundPath = (code, round) => `${roomPath(code)}/rounds/${round}`;
const key = (round) => String(round);

function cryptoRandom() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

export function createConfianceStore(db, { random = cryptoRandom } = {}) {
  let stopPresence = null;
  let presenceFor = null;

  /** Abonnement à plusieurs nœuds : `callback({ clé → valeur })` dès que tous ont répondu, puis à chaque changement. */
  function watchMany(paths, callback) {
    const values = {};
    const pending = new Set(Object.keys(paths));
    const stops = Object.entries(paths).map(([name, path]) => db.onValue(path, (value) => {
      values[name] = value;
      pending.delete(name);
      if (!pending.size) callback({ ...values });
    }));
    return () => stops.forEach((stop) => stop());
  }

  const store = {
    get uid() { return db.uid; },
    start: () => db.start(),
    serverNow: () => db.serverNow(),
    onConnection: (callback) => db.onConnection(callback),

    // ------------------------------------------------------------ Animateur

    /**
     * Supprime, parmi les codes donnés (les votes de cet appareil), ceux de plus de 30 jours (les règles
     * l'autorisent à tous au-delà de ce délai). La liste des codes n'est lisible par personne.
     */
    async sweepExpired(codes = []) {
      const limit = db.serverNow() - ROOM_TTL_MS;
      const entries = await Promise.all([...new Set(codes)].filter(isValidCode).map(async (code) =>
        [code, await db.get(`${ROOT}/expiry/${code}/createdAt`).catch(() => null)]));
      const old = entries.filter(([, createdAt]) => typeof createdAt === 'number' && createdAt < limit).map(([code]) => code);
      await Promise.all(old.map((code) =>
        db.update(ROOT, { [`rooms/${code}`]: null, [`expiry/${code}`]: null }).catch(() => {})));
      return old;
    },

    /** Crée un vote au tour 1 avec un code libre ; le navigateur appelant en devient l'animateur. */
    async createRoom(rawTitle = '', { mine = [] } = {}) {
      const error = validateTitle(rawTitle);
      if (error) throw new Error(error);
      const title = normalizeTitle(rawTitle);
      await store.sweepExpired(mine);
      for (let attempt = 0; attempt < 20; attempt += 1) {
        const code = generateCode(random);
        const reserved = await db.claim(`${ROOT}/expiry/${code}`, { createdAt: db.TIMESTAMP, hostUid: db.uid });
        if (!reserved) continue;
        const createdAt = (await db.get(`${ROOT}/expiry/${code}/createdAt`)) ?? db.serverNow();
        await db.set(`${roomPath(code)}/meta`, { hostUid: db.uid, createdAt, title, status: STATUS.open, round: '1' });
        return { code, createdAt };
      }
      throw new Error('Impossible de trouver un code de salle libre.');
    },

    /** Tous les tours d'une salle, lus par l'animateur : { "1": { votes, comments }, … }. */
    async readRounds(code, meta) {
      const entries = await Promise.all(roundNumbers(meta).map(async (n) => {
        const [votes, comments] = await Promise.all([
          db.get(`${roundPath(code, n)}/votes`).catch(() => null),
          db.get(`${roundPath(code, n)}/comments`).catch(() => null),
        ]);
        return [key(n), { votes, comments }];
      }));
      return Object.fromEntries(entries);
    },

    /**
     * Résumé d'un vote pour « Mes votes » : null s'il n'existe plus, undefined si la lecture est impossible.
     * `last` : dernier tour révélé (verdict), seulement pour l'animateur ; `votes` : votes du tour en cours.
     */
    async summary(code) {
      const meta = await db.get(`${roomPath(code)}/meta`).catch(() => undefined);
      if (meta === undefined) return undefined;
      if (!meta) return null;
      const isHost = meta.hostUid === db.uid;
      let last = null;
      let votes = null;
      if (isHost) {
        const rounds = await store.readRounds(code, meta);
        last = revealedRounds(meta, rounds).at(-1) ?? null;
        votes = valuesOf(rounds[key(roundOf(meta))]?.votes).length;
      }
      return {
        code, title: meta.title ?? '', createdAt: meta.createdAt, status: meta.status, round: roundOf(meta), isHost, last, votes,
      };
    },

    reveal(code) {
      return db.set(`${roomPath(code)}/meta/status`, STATUS.revealed).then(() => true, () => false);
    },

    /** Rouvre les votes du tour en cours (retardataire) : le tour ne change pas. */
    reopen(code) {
      return db.set(`${roomPath(code)}/meta/status`, STATUS.open).then(() => true, () => false);
    },

    /** Ouvre le tour suivant, vierge ; false au-delà de 20 tours, avant la révélation ou pour un participant. */
    async newRound(code) {
      const meta = await db.get(`${roomPath(code)}/meta`).catch(() => null);
      const next = nextRoundKey(meta);
      if (!meta || !next || meta.status !== STATUS.revealed) return false;
      return db.update(`${roomPath(code)}/meta`, { round: next, status: STATUS.open }).then(() => true, () => false);
    },

    deleteRoom(code) {
      return db.update(ROOT, { [`rooms/${code}`]: null, [`expiry/${code}`]: null }).then(() => true, () => false);
    },

    /** Vue animateur : votes et commentaires du tour, en temps réel. */
    watchHost(code, round, callback) {
      return watchMany({ votes: `${roundPath(code, round)}/votes`, comments: `${roundPath(code, round)}/comments` }, callback);
    },

    /** Vue animateur : participants connectés à la salle. */
    watchParticipants(code, callback) {
      return db.onValue(`${roomPath(code)}/participants`, callback);
    },

    // ------------------------------------------------------------ Tous

    /** En-tête de la salle (titre, état, tour, animateur) ; null si elle n'existe pas. */
    watchMeta(code, callback) {
      return db.onValue(`${roomPath(code)}/meta`, callback);
    },

    getMeta(code) {
      return db.get(`${roomPath(code)}/meta`);
    },

    /** Résultats d'un tour terminé ou révélé (refusés par la base pour le tour en cours avant la révélation). */
    watchResults(code, round, callback) {
      return watchMany({ votes: `${roundPath(code, round)}/votes`, comments: `${roundPath(code, round)}/comments` }, callback);
    },

    // ------------------------------------------------------------ Participant

    /** Mon vote et mon commentaire dans un tour : `callback({ value, comment })`. */
    watchMine(code, round, callback) {
      let value = null;
      let cid = null;
      let comment = null;
      let stopComment = null;
      let ready = { value: false, cid: false };
      const emit = () => { if (ready.value && ready.cid) callback({ value, comment }); };
      const stopValue = db.onValue(`${roundPath(code, round)}/votes/${db.uid}`, (v) => {
        value = isValidVote(v) ? v : null;
        ready.value = true;
        emit();
      });
      const stopCid = db.onValue(`${roundPath(code, round)}/mine/${db.uid}`, (v) => {
        const next = isValidCommentId(v) ? v : null;
        if (next === cid && ready.cid) return;
        cid = next;
        stopComment?.();
        stopComment = null;
        comment = null;
        if (!cid) { ready.cid = true; emit(); return; }
        stopComment = db.onValue(`${roundPath(code, round)}/comments/${cid}`, (text) => {
          comment = typeof text === 'string' ? text : null;
          ready.cid = true;
          emit();
        });
      });
      return () => { stopValue(); stopCid(); stopComment?.(); ready = { value: false, cid: false }; };
    },

    /** Donne ou change son vote dans le tour en cours ; false si refusé (tour révélé, terminé ou salle supprimée). */
    vote(code, round, value) {
      if (!isValidVote(value) || !isValidRoundKey(key(round))) return Promise.resolve(false);
      return db.set(`${roundPath(code, round)}/votes/${db.uid}`, value).then(() => true, () => false);
    },

    /** Envoie ou remplace son commentaire du tour ; renvoie null ou un message d'erreur. */
    async saveComment(code, round, text) {
      const error = validateComment(text);
      if (error) return error;
      const base = roundPath(code, round);
      const existing = await db.get(`${base}/mine/${db.uid}`).catch(() => null);
      const value = normalizeComment(text);
      try {
        if (isValidCommentId(existing)) {
          await db.set(`${base}/comments/${existing}`, value);
        } else {
          // Premier commentaire du tour : identifiant aléatoire réservé (claimed), relié à soi seul (mine), en une écriture.
          const cid = generateCommentId(random);
          await db.update(base, { [`mine/${db.uid}`]: cid, [`claimed/${cid}`]: true, [`comments/${cid}`]: value });
        }
        return null;
      } catch {
        return 'Commentaire refusé : les votes sont peut-être clos.';
      }
    },

    async removeComment(code, round) {
      const base = roundPath(code, round);
      const cid = await db.get(`${base}/mine/${db.uid}`).catch(() => null);
      if (!isValidCommentId(cid)) return true;
      return db.remove(`${base}/comments/${cid}`).then(() => true, () => false);
    },

    /** Présence dans la salle (une entrée par onglet, retirée à la déconnexion). */
    openPresence(code) {
      if (presenceFor === code) return;
      stopPresence?.();
      presenceFor = code;
      stopPresence = db.presence(`${roomPath(code)}/participants/${db.uid}/connections`);
    },

    async closePresence() {
      const stop = stopPresence;
      stopPresence = null;
      presenceFor = null;
      await stop?.();
    },
  };
  return store;
}

export { normalizeCode, isValidCode };
