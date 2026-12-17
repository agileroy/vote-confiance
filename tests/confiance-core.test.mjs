import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LABELS, labelFor, isValidVote, valuesOf, average, formatAverage, verdict, verdictText, lowText, distribution,
  commentsOf, normalizeCode, isValidCode, generateCode, CODE_ALPHABET, validateTitle, validateComment, isValidRoundKey,
  roundOf, nextRoundKey, roundNumbers, revealedRounds, roundChipText, summaryText, parseMine, addMine, removeMine,
  connectedCount, generateCommentId, isValidCommentId, VERDICT_YES, VERDICT_NO,
} from '../site/js/confiance-core.js';

test('libellés de 1 à 5 doigts', () => {
  assert.equal(LABELS.length, 5);
  assert.equal(labelFor(1), 'Je ne m\'engage pas : c\'est bloquant');
  assert.equal(labelFor(3), 'J\'ai des réserves, mais je m\'engage');
  assert.equal(labelFor(5), 'Je suis très confiant');
  assert.equal(labelFor(0), '');
  assert.equal(labelFor(6), '');
  assert.ok(isValidVote(1) && isValidVote(5));
  assert.ok(!isValidVote(2.5) && !isValidVote('3') && !isValidVote(null));
});

test('révélation : 5, 4, 4, 4, 1 donne 3,6, engagement et un vote à écouter', () => {
  const v = verdict(valuesOf({ a: 5, b: 4, c: 4, d: 4, e: 1 }));
  assert.deepEqual(v, { engaged: true, average: 3.6, count: 5, low: 1 });
  assert.equal(formatAverage(v.average), '3,6');
  assert.equal(verdictText(v.engaged), VERDICT_YES);
  assert.equal(lowText(v.low), '1 vote à 1 ou 2 : à écouter avant de conclure');
});

test('moyenne sous le seuil : 4, 3, 2, 2, 2 donne 2,6 et pas d\'engagement', () => {
  const v = verdict([4, 3, 2, 2, 2]);
  assert.equal(formatAverage(v.average), '2,6');
  assert.equal(v.engaged, false);
  assert.equal(verdictText(v.engaged), VERDICT_NO);
  assert.equal(lowText(v.low), '3 votes à 1 ou 2 : à écouter avant de conclure');
});

test('moyenne exactement à 3 : engagement', () => {
  assert.equal(verdict([4, 2]).engaged, true);
});

test('engagement avec un vote bloquant : 5, 5, 5, 1', () => {
  const v = verdict([5, 5, 5, 1]);
  assert.equal(v.engaged, true);
  assert.equal(v.low, 1);
});

test('la moyenne exacte décide, pas l\'arrondi', () => {
  // 2,96 s'affiche 3,0 mais reste sous le seuil.
  const values = [...Array(24).fill(3), 2];
  const v = verdict(values);
  assert.equal(formatAverage(v.average), '3,0');
  assert.equal(v.engaged, false);
});

test('aucun vote', () => {
  assert.deepEqual(verdict([]), { engaged: null, average: null, count: 0, low: 0 });
  assert.equal(verdictText(null), 'Aucun vote');
  assert.equal(lowText(0), '');
  assert.equal(average([]), null);
  assert.equal(formatAverage(null), '–');
});

test('répartition de 5 à 1, valeurs absentes comprises', () => {
  assert.deepEqual(distribution([5, 4, 4]), [
    { value: 5, count: 1, percent: 33 }, { value: 4, count: 2, percent: 67 },
    { value: 3, count: 0, percent: 0 }, { value: 2, count: 0, percent: 0 }, { value: 1, count: 0, percent: 0 },
  ]);
  assert.ok(distribution([]).every((row) => row.count === 0 && row.percent === 0));
});

test('commentaires triés par identifiant, vides ignorés', () => {
  assert.deepEqual(commentsOf({ zz: 'B', aa: 'A', mm: '  ', nn: 3 }), ['A', 'B']);
});

test('codes de salle', () => {
  assert.equal(normalizeCode(' ab cd '), 'ABCD');
  assert.ok(isValidCode('ABCD'));
  assert.ok(!isValidCode('ABCI') && !isValidCode('ABC') && !isValidCode('abcd'));
  for (let i = 0; i < 50; i += 1) assert.ok(isValidCode(generateCode()));
  assert.ok(!/[ILO]/.test(CODE_ALPHABET));
  assert.ok(isValidCommentId(generateCommentId()));
});

test('titre de 80 caractères au plus, commentaire de 1 à 500', () => {
  assert.equal(validateTitle('x'.repeat(80)), null);
  assert.match(validateTitle('x'.repeat(81)), /80/);
  assert.match(validateComment('   '), /Écrivez/);
  assert.equal(validateComment('x'.repeat(500)), null);
  assert.match(validateComment('x'.repeat(501)), /500/);
});

test('tours : clé en chaîne, de 1 à 20', () => {
  assert.ok(isValidRoundKey('1') && isValidRoundKey('20'));
  assert.ok(!isValidRoundKey('0') && !isValidRoundKey('21') && !isValidRoundKey(1) && !isValidRoundKey('01'));
  assert.equal(roundOf({ round: '3' }), 3);
  assert.equal(roundOf({}), 1);
  assert.equal(nextRoundKey({ round: '2' }), '3');
  assert.equal(nextRoundKey({ round: '20' }), null, 'pas de tour 21');
  assert.deepEqual(roundNumbers({ round: '3' }), [1, 2, 3]);
});

test('tours révélés : le tour en cours ne compte qu\'une fois révélé', () => {
  const rounds = { 1: { votes: { a: 4, b: 2, c: 2, d: 3, e: 2 } }, 2: { votes: { a: 4, b: 3 } } };
  const open = revealedRounds({ round: '2', status: 'open' }, rounds);
  assert.deepEqual(open.map((r) => r.round), [1]);
  const done = revealedRounds({ round: '2', status: 'revealed' }, rounds);
  assert.deepEqual(done.map((r) => roundChipText(r)), ['Tour 1 · 2,6 · Pas d\'engagement', 'Tour 2 · 3,5 · Engagement']);
});

test('synthèse : chaque tour révélé avec moyenne, verdict, répartition et commentaires', () => {
  const text = summaryText(
    { title: 'Objectifs du PI 4', createdAt: Date.UTC(2026, 11, 17, 10), round: '2', status: 'revealed' },
    {
      1: { votes: { a: 4, b: 3, c: 2, d: 2, e: 2 }, comments: { k2: 'Trop de dépendances', k1: 'Capacité floue' } },
      2: { votes: { a: 4, b: 4, c: 3, d: 3, e: 3 } },
    },
  );
  const lines = text.split('\n');
  assert.match(lines[0], /^Vote de confiance · Objectifs du PI 4 · .*2026/);
  assert.deepEqual(lines.slice(1), [
    '',
    'Tour 1 : 2,6 / 5, pas d\'engagement (5 votes)',
    '3 votes à 1 ou 2 : à écouter avant de conclure',
    '5 : 0 · 4 : 1 · 3 : 1 · 2 : 3 · 1 : 0',
    'Commentaires :', '- Capacité floue', '- Trop de dépendances',
    '',
    'Tour 2 : 3,4 / 5, l\'équipe s\'engage (5 votes)',
    '5 : 0 · 4 : 2 · 3 : 3 · 2 : 0 · 1 : 0',
  ]);
});

test('synthèse sans tour révélé', () => {
  assert.equal(summaryText({ round: '1', status: 'open' }, {}), 'Vote de confiance · sans titre\nAucun tour révélé.');
});

test('Mes votes : tri, doublons, retrait', () => {
  let list = parseMine('pas du json');
  assert.deepEqual(list, []);
  list = addMine(list, 'ABCD', 1);
  list = addMine(list, 'EFGH', 2);
  list = addMine(list, 'ABCD', 3);
  assert.deepEqual(list.map((e) => e.code), ['ABCD', 'EFGH']);
  assert.deepEqual(removeMine(list, 'ABCD').map((e) => e.code), ['EFGH']);
});

test('participants connectés', () => {
  assert.equal(connectedCount({ a: { connections: { x: true, y: true } }, b: { connections: {} }, c: null }), 1);
});
