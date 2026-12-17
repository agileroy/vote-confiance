// Parcours complets sur un serveur en mémoire soumis aux règles (copie de database.rules.json du dépôt roti,
// seul éditeur des règles du projet roti-vleroy), évaluées par le simulateur de tests/rules-sim.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createMemoryServer } from '../site/js/memory-db.js';
import { createConfianceStore, ROOT } from '../site/js/confiance-store.js';
import { valuesOf, commentsOf, verdict, ROOM_TTL_MS, revealedRounds, roundChipText } from '../site/js/confiance-core.js';
import { createRulesChecker } from './rules-sim.mjs';

const rulesText = await readFile(new URL('./database.rules.json', import.meta.url), 'utf8');
const checker = createRulesChecker(JSON.parse(rulesText));

function setup() {
  let clock = 1_800_000_000_000;
  const server = createMemoryServer({ now: () => clock, rules: checker });
  const make = (uid) => {
    const db = server.client(uid);
    return { db, store: createConfianceStore(db) };
  };
  return { server, make, tick: (ms) => { clock += ms; }, now: () => clock };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));
const room = (code) => `${ROOT}/rooms/${code}`;
const once = (subscribe) => new Promise((resolve) => { const stop = subscribe((v) => { resolve(v); queueMicrotask(() => stop?.()); }); });
const rejects = (promise) => assert.rejects(promise, /PERMISSION_DENIED/);

test('copie des règles : identique au format du dépôt roti, avec la branche confiance', () => {
  const rules = JSON.parse(rulesText).rules;
  assert.equal(rulesText, `${JSON.stringify(JSON.parse(rulesText), null, 2)}\n`);
  assert.ok(rules.confiance?.rooms?.$code?.rounds, 'branche confiance présente');
  assert.ok(rules.roti && rules.meteo && rules.quizz, 'copie complète du fichier partagé');
});

test('création : tour 1, code réservé, titre normalisé', async () => {
  const { server, make, now } = setup();
  const host = make('host');
  const { code, createdAt } = await host.store.createRoom('  Objectifs   du PI 4 ');
  assert.match(code, /^[A-HJKMNP-Z]{4}$/);
  assert.equal(createdAt, now());
  assert.deepEqual(server.read(`${room(code)}/meta`), { hostUid: 'host', createdAt, title: 'Objectifs du PI 4', status: 'open', round: '1' });
  await assert.rejects(host.store.createRoom('x'.repeat(81)), /80 caractères/);
});

test('un participant ne peut ni révéler, ni rouvrir, ni ouvrir un tour, ni supprimer', async () => {
  const { make } = setup();
  const host = make('host');
  const { code } = await host.store.createRoom('');
  const alice = make('alice');
  assert.equal(await alice.store.reveal(code), false);
  assert.ok(await host.store.reveal(code));
  assert.equal(await alice.store.reopen(code), false);
  assert.equal(await alice.store.newRound(code), false);
  assert.equal(await alice.store.deleteRoom(code), false);
});

test('vote : un par participant et par tour, modifiable, caché aux autres avant la révélation', async () => {
  const { server, make } = setup();
  const host = make('host');
  const { code } = await host.store.createRoom('');
  const alice = make('alice');
  const bob = make('bob');
  assert.ok(await alice.store.vote(code, 1, 4));
  assert.ok(await alice.store.vote(code, 1, 2));
  assert.ok(await bob.store.vote(code, 1, 5));
  assert.deepEqual(server.read(`${room(code)}/rounds/1/votes`), { alice: 2, bob: 5 });
  assert.equal(await alice.store.vote(code, 1, 6), false);
  assert.equal(await alice.store.vote(code, 2, 4), false, 'tour à venir');
  await rejects(alice.db.get(`${room(code)}/rounds/1/votes`));
  await rejects(alice.db.get(room(code)));
  const seen = await once((cb) => host.store.watchHost(code, 1, cb));
  assert.deepEqual(seen.votes, { alice: 2, bob: 5 });
});

test('révélation : 5, 4, 4, 4, 1 donne 3,6, engagement et un vote à écouter, pour tous ; vote figé', async () => {
  const { make } = setup();
  const host = make('host');
  const { code } = await host.store.createRoom('PI 4');
  const voters = ['a', 'b', 'c', 'd', 'e'].map(make);
  for (const [i, v] of voters.entries()) assert.ok(await v.store.vote(code, 1, [5, 4, 4, 4, 1][i]));
  await voters[4].store.saveComment(code, 1, '<img src=x onerror=alert(1)>');
  assert.ok(await host.store.reveal(code));
  const results = await once((cb) => voters[1].store.watchResults(code, 1, cb));
  assert.deepEqual(verdict(valuesOf(results.votes)), { engaged: true, average: 3.6, count: 5, low: 1 });
  assert.deepEqual(commentsOf(results.comments), ['<img src=x onerror=alert(1)>']);
  assert.equal(await voters[0].store.vote(code, 1, 1), false);
  assert.match(await voters[4].store.saveComment(code, 1, 'Trop tard'), /refusé/);
});

test('commentaire : un par tour, modifiable, retirable, dissocié du vote', async () => {
  const { server, make } = setup();
  const host = make('host');
  const { code } = await host.store.createRoom('');
  const alice = make('alice');
  await alice.store.vote(code, 1, 2);
  assert.equal(await alice.store.saveComment(code, 1, 'Capacité floue'), null);
  const cid = server.read(`${room(code)}/rounds/1/mine/alice`);
  assert.match(cid, /^[a-z0-9]{20}$/);
  assert.equal(await alice.store.saveComment(code, 1, 'Capacité floue, dépendances'), null);
  assert.deepEqual(server.read(`${room(code)}/rounds/1/comments`), { [cid]: 'Capacité floue, dépendances' });
  assert.match(await alice.store.saveComment(code, 1, '  '), /Écrivez/);
  assert.ok(await alice.store.removeComment(code, 1));
  assert.equal(server.read(`${room(code)}/rounds/1/comments`), null);

  // L'animateur ne lit jamais le lien entre participant et commentaire.
  await alice.store.saveComment(code, 1, 'Finalement');
  await host.store.reveal(code);
  await once((cb) => host.store.watchHost(code, 1, cb));
  await host.store.summary(code);
  const hostReads = server.reads.filter((r) => r.uid === 'host').map((r) => r.path);
  assert.ok(hostReads.every((p) => !p.includes('/mine') && !p.includes('/claimed')), hostReads.join(', '));
  await rejects(host.db.get(`${room(code)}/rounds/1/mine/alice`));
});

test('nouveau tour : vierge, les tours passés restent lisibles, vote et commentaire repartent de zéro', async () => {
  const { make } = setup();
  const host = make('host');
  const { code } = await host.store.createRoom('PI 4');
  const voters = ['a', 'b', 'c', 'd', 'e'].map(make);
  for (const [i, v] of voters.entries()) await v.store.vote(code, 1, [4, 3, 2, 2, 2][i]);
  await voters[2].store.saveComment(code, 1, 'Trop de dépendances');

  assert.equal(await host.store.newRound(code), false, 'pas avant la révélation');
  await host.store.reveal(code);
  assert.ok(await host.store.newRound(code));
  const meta = await host.store.getMeta(code);
  assert.deepEqual([meta.round, meta.status], ['2', 'open']);

  // Tour 2 vierge pour chacun ; tour 1 lisible par tous, figé.
  assert.deepEqual(await once((cb) => voters[2].store.watchMine(code, 2, cb)), { value: null, comment: null });
  assert.deepEqual(await once((cb) => voters[2].store.watchMine(code, 1, cb)), { value: 2, comment: 'Trop de dépendances' });
  const past = await once((cb) => voters[0].store.watchResults(code, 1, cb));
  assert.equal(valuesOf(past.votes).length, 5);
  assert.equal(await voters[0].store.vote(code, 1, 5), false);
  await rejects(voters[0].db.get(`${room(code)}/rounds/2/votes`));

  for (const [i, v] of voters.entries()) await v.store.vote(code, 2, [4, 4, 3, 3, 3][i]);
  await host.store.reveal(code);
  const rounds = await host.store.readRounds(code, await host.store.getMeta(code));
  assert.deepEqual(revealedRounds(await host.store.getMeta(code), rounds).map(roundChipText),
    ['Tour 1 · 2,6 · Pas d\'engagement', 'Tour 2 · 3,4 · Engagement']);
});

test('rouvrir les votes : un retardataire vote dans le même tour', async () => {
  const { make } = setup();
  const host = make('host');
  const { code } = await host.store.createRoom('');
  await host.store.reveal(code);
  await host.store.newRound(code);
  for (const uid of ['a', 'b', 'c', 'd', 'e']) await make(uid).store.vote(code, 2, 4);
  await host.store.reveal(code);
  let lastSeen = 'pas encore';
  make('a').store.watchResults(code, 2, (v) => { lastSeen = v; });
  assert.ok(await host.store.reopen(code));
  await flush();
  await rejects(make('b').db.get(`${room(code)}/rounds/2/votes`));
  assert.ok(await make('late').store.vote(code, 2, 3));
  await host.store.reveal(code);
  const again = await once((cb) => make('a').store.watchResults(code, 2, cb));
  assert.equal(valuesOf(again.votes).length, 6);
  assert.equal((await host.store.getMeta(code)).round, '2');
  assert.notEqual(lastSeen, 'pas encore');
});

test('20 tours au plus', async () => {
  const { server, make } = setup();
  const host = make('host');
  const { code } = await host.store.createRoom('');
  server.seed(`${room(code)}/meta/round`, '20');
  await host.store.reveal(code);
  assert.equal(await host.store.newRound(code), false);
});

test('Mes votes : résumé avec le dernier tour révélé, suppression', async () => {
  const { server, make } = setup();
  const host = make('host');
  const { code, createdAt } = await host.store.createRoom('Démo');
  await make('a').store.vote(code, 1, 2);
  let summary = await host.store.summary(code);
  assert.deepEqual(summary, { code, title: 'Démo', createdAt, status: 'open', round: 1, isHost: true, last: null, votes: 1 });
  await host.store.reveal(code);
  summary = await host.store.summary(code);
  assert.equal(summary.last.round, 1);
  assert.equal(summary.last.engaged, false);
  assert.equal((await make('a').store.summary(code)).last, null);
  assert.ok(await host.store.deleteRoom(code));
  assert.equal(server.read(room(code)), null);
  assert.equal(await host.store.summary(code), null);
});

test('présence et purge à 30 jours', async () => {
  const { server, make, tick } = setup();
  const host = make('host');
  const { code: oldCode } = await host.store.createRoom('Ancien');
  const alice = make('alice');
  alice.store.openPresence(oldCode);
  const seen = await once((cb) => host.store.watchParticipants(oldCode, cb));
  assert.equal(Object.keys(seen).length, 1);
  await alice.store.closePresence();
  tick(ROOM_TTL_MS + 1000);
  await host.store.createRoom('Nouveau', { mine: [oldCode] });
  assert.equal(server.read(room(oldCode)), null);
  assert.equal(server.read(`${ROOT}/expiry/${oldCode}`), null);
});
