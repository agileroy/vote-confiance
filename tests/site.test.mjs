// Page publiée : aucune ressource externe (ni police, ni CDN, ni traceur), seul Firebase est chargé par firebase-db.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { handShapes } from '../site/js/hand.js';

const site = new URL('../site/', import.meta.url);

test('aucune ressource externe dans le HTML et le CSS', () => {
  const html = readFileSync(new URL('index.html', site), 'utf8');
  const css = readFileSync(new URL('app.css', site), 'utf8');
  const urls = [...html.matchAll(/(?:src|href)="(https?:[^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(urls, ['https://agileroy.github.io/outils/'], 'seul lien sortant : la boîte à outils');
  assert.ok(!/url\(\s*['"]?https?:/.test(css) && !/@import/.test(css));
});

test('seul firebase-db.js parle à un service tiers (Firebase)', () => {
  for (const file of readdirSync(new URL('js/', site))) {
    const code = readFileSync(new URL(`js/${file}`, site), 'utf8');
    const hosts = [...code.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map((m) => m[1]);
    const allowed = file === 'firebase-db.js' ? ['www.gstatic.com']
      : file === 'firebase-config.js' ? ['roti-vleroy-default-rtdb.europe-west1.firebasedatabase.app'] : [];
    for (const host of hosts) assert.ok(allowed.includes(host), `${file} : ${host}`);
  }
});

test('la main a autant de doigts levés que la valeur', () => {
  for (let n = 1; n <= 5; n += 1) {
    const shapes = handShapes(n);
    assert.ok(shapes.every((s) => !('fill-opacity' in s.attrs)), 'une seule couleur pleine');
    const up = shapes.filter((s) => s.up).length;
    assert.equal(up, n);
  }
});
