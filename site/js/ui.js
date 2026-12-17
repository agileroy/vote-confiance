// Interface du vote de confiance : accueil (créer, rejoindre, Mes votes), vue participant et vue animateur.
// Aucune règle métier ici : elles sont dans confiance-core.js, et les accès à la base dans confiance-store.js.

import {
  LABELS, MAX_VOTE, MAX_ROUNDS, STATUS, COMMENT_MAX, SEUIL_ENGAGEMENT, LOW_MAX, labelFor, isValidVote, normalizeCode,
  isValidCode, valuesOf, verdict, verdictText, lowText, formatAverage, distribution, commentsOf, connectedCount, plural,
  parseMine, addMine, removeMine, formatDate, commentLength, summaryText, roundOf, revealedRounds, roundChipText,
} from './confiance-core.js?v=__VERSION__';
import { handSvg } from './hand.js?v=__VERSION__';

const $ = (id) => document.getElementById(id);
const UNREACHABLE = 'Service temps réel injoignable : vérifiez votre réseau, le VPN de l\'entreprise le bloque.';
const NOT_FOUND = 'Aucun vote avec ce code.';
const VALUES_DESC = Array.from({ length: MAX_VOTE }, (_, i) => MAX_VOTE - i);

/* ---------------------------------------------------------------- Outils */

function readStored(key, fallback = null) {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
function writeStored(key, value) {
  try { localStorage.setItem(key, value); } catch { /* stockage indisponible */ }
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) if (child !== null && child !== undefined) node.append(child);
  return node;
}

const SVG = 'http://www.w3.org/2000/svg';
function iconSvg(d) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}
const ICON_YES = 'M5 12.5l4.5 4.5L19 7.5';
const ICON_NO = 'M7 7l10 10M17 7L7 17';

function loadScript(src) {
  return new Promise((resolve) => {
    if (window.qrcode) { resolve(); return; }
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.append(script);
  });
}

function qrSvg(url) {
  try {
    const qr = window.qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true, alt: `QR code : ${url}` });
  } catch {
    return '';
  }
}

/** Copie dans le presse-papiers, avec repli par sélection d'un champ caché ; renvoie true si c'est copié. */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = el('textarea', { readonly: true, 'aria-hidden': 'true', class: 'visually-hidden' });
    field.value = text;
    document.body.append(field);
    field.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    field.remove();
    return ok;
  }
}

/** Boîte de confirmation ; renvoie true si l'utilisateur confirme. */
function confirmAction(title, message, okLabel) {
  const dialog = $('confirm-dialog');
  $('confirm-title').textContent = title;
  $('confirm-text').textContent = message;
  $('confirm-ok').textContent = okLabel;
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'ok'), { once: true });
    dialog.returnValue = 'cancel';
    dialog.showModal();
  });
}

function bump(node, value) {
  if (node.textContent === String(value)) return;
  node.textContent = String(value);
  const counter = node.closest('.counter');
  counter?.classList.remove('bump');
  void counter?.offsetWidth; // relance l'animation
  counter?.classList.add('bump');
}

/* ---------------------------------------------------------------- Résultats (partagés) */

/** Affiche verdict, votes à 1 ou 2, moyenne, répartition et commentaires d'un tour dans `container`. */
export function renderResults(container, { votes, comments }) {
  const values = valuesOf(votes);
  const v = verdict(values);
  const view = $('results-template').content.firstElementChild.cloneNode(true);
  const ref = (name) => view.querySelector(`[data-ref="${name}"]`);

  const box = ref('verdict');
  box.classList.add(v.engaged === null ? 'is-none' : v.engaged ? 'is-yes' : 'is-no');
  if (v.engaged !== null) ref('verdict-icon').append(iconSvg(v.engaged ? ICON_YES : ICON_NO));
  else ref('verdict-icon').remove();
  ref('verdict-text').textContent = verdictText(v.engaged);

  ref('low').hidden = !v.low;
  ref('low').textContent = lowText(v.low);

  ref('average').textContent = formatAverage(v.average);
  ref('meter').style.width = v.average === null ? '0%' : `${((v.average - 1) / (MAX_VOTE - 1)) * 100}%`;
  ref('average-count').textContent = v.count
    ? `sur ${plural(v.count, 'vote')} · seuil d'engagement : ${SEUIL_ENGAGEMENT}`
    : 'Aucun vote';
  view.querySelector('.average').setAttribute('aria-label',
    v.average === null ? 'Aucun vote' : `Moyenne ${formatAverage(v.average)} sur 5, ${plural(v.count, 'vote')}`);

  const bars = ref('bars');
  for (const row of distribution(values)) {
    const label = `${plural(row.value, 'doigt')} : ${plural(row.count, 'vote')} (${row.percent} %)`;
    bars.append(el('li', { class: `bar-row${row.value <= LOW_MAX ? ' is-low' : ''}`, 'aria-label': label },
      el('span', { class: 'bar-value', 'aria-hidden': 'true' }, String(row.value), handSvg(row.value)),
      el('span', { class: 'bar-track' }, el('span', { class: 'bar-fill', style: `width:${row.percent}%` })),
      el('span', { class: 'bar-count', 'aria-hidden': 'true' }, el('strong', { text: String(row.count) }), ` · ${row.percent} %`),
    ));
  }

  const list = commentsOf(comments);
  ref('comments-title').textContent = list.length ? `Commentaires (${list.length})` : 'Commentaires';
  for (const text of list) ref('comments').append(el('li', { text }));
  ref('no-comment').hidden = list.length > 0;

  container.replaceChildren(view);
}

/**
 * Frise des tours : une pastille par tour (moyenne et verdict s'il est révélé), cliquable pour afficher ses
 * résultats. `current` = numéro du tour en cours ; `shown` = tour affiché ; `onPick(n)`.
 */
function renderRounds(nav, meta, rounds, { shown, onPick, currentLabel }) {
  const current = roundOf(meta);
  const done = new Map(revealedRounds(meta, rounds).map((r) => [r.round, r]));
  const items = [];
  for (let n = 1; n <= current; n += 1) {
    const r = done.get(n);
    const isCurrent = n === current;
    const text = r ? roundChipText(r) : `Tour ${n} · ${currentLabel}`;
    const state = r ? (r.engaged === null ? '' : r.engaged ? ' is-yes' : ' is-no') : '';
    if (n > 1) items.push(el('span', { class: 'round-arrow', 'aria-hidden': 'true', text: '→' }));
    items.push(el('button', {
      type: 'button',
      class: `round-chip${state}${isCurrent ? ' is-current' : ''}${shown === n ? ' is-shown' : ''}`,
      'aria-pressed': String(shown === n),
      disabled: !r && !isCurrent,
      onclick: () => onPick(n),
    }, el('span', { class: 'dot', 'aria-hidden': 'true' }), text));
  }
  nav.replaceChildren(...items);
}

/**
 * Abonnements aux résultats des tours lisibles : tous pour l'animateur ; pour un participant, les tours
 * terminés et le tour en cours une fois révélé (la base refuse le reste). `onChange(rounds)`.
 */
function watchRounds(store, code, { host }, onChange) {
  const subs = new Map();
  const rounds = {};
  return {
    rounds,
    sync(meta) {
      const current = roundOf(meta);
      for (let n = 1; n <= current; n += 1) {
        const readable = host || n < current || meta.status === STATUS.revealed;
        if (readable && !subs.has(n)) {
          subs.set(n, store.watchResults(code, n, (value) => { rounds[String(n)] = value; onChange(rounds); }));
        } else if (!readable && subs.has(n)) {
          subs.get(n)();
          subs.delete(n);
          delete rounds[String(n)];
        }
      }
      onChange(rounds);
    },
    stop() { for (const stop of subs.values()) stop(); subs.clear(); },
  };
}

/* ---------------------------------------------------------------- Application */

export function showFatal(message) {
  $('loading').hidden = false;
  $('loading').textContent = message;
}

export async function startApp(store, { demo = false } = {}) {
  let offline = false;
  let everConnected = false;
  let teardown = null;

  $('demo-chip').hidden = !demo;
  $('brand-mark').append(handSvg(5));
  $('hero-scale').replaceChildren(...VALUES_DESC.map((value) => el('li', { class: value === SEUIL_ENGAGEMENT ? 'is-seuil' : null },
    el('span', { class: 'finger-num', text: String(value) }), handSvg(value), el('span', { text: labelFor(value) }))));

  try {
    await Promise.race([
      store.start(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('délai dépassé')), 15000)),
    ]);
  } catch (error) {
    console.error('Connexion refusée :', error?.code ?? error);
    offline = true;
  }

  // En démo, tous les onglets partagent le localStorage : la liste est propre à chaque onglet (utilisateur).
  const MINE_KEY = demo ? `confiance.demo-mine.${store.uid}` : 'confiance.mine';

  if (!offline) {
    store.onConnection((connected) => {
      everConnected ||= connected;
      $('banner').hidden = connected || !everConnected;
      $('banner').textContent = 'Connexion perdue, reconnexion…';
    });
  }

  /* ------------------------------------------------------------ Navigation */

  function urlFor(params = {}) {
    const parts = [];
    if (demo) parts.push('demo');
    for (const [key, value] of Object.entries(params)) parts.push(`${key}=${encodeURIComponent(value)}`);
    return `${location.pathname}${parts.length ? `?${parts.join('&')}` : ''}`;
  }
  function absoluteUrl(params) {
    return `${location.origin}${urlFor(params)}`;
  }

  function go(params, { replace = false, message = '' } = {}) {
    history[replace ? 'replaceState' : 'pushState'](null, '', urlFor(params));
    route(message);
  }

  function showScreen(id) {
    $('loading').hidden = true;
    for (const screen of document.querySelectorAll('.screen')) screen.hidden = screen.id !== id;
    window.scrollTo(0, 0);
  }

  async function route(message = '') {
    teardown?.();
    teardown = null;
    const params = new URLSearchParams(location.search);
    const hostCode = normalizeCode(params.get('animer'));
    const voteCode = normalizeCode(params.get('salle'));
    if (offline) { showHome(UNREACHABLE); return; }
    const code = hostCode || voteCode;
    if (!code) { showHome(message); return; }
    if (!isValidCode(code)) { history.replaceState(null, '', urlFor()); showHome(NOT_FOUND); return; }
    $('loading').hidden = false;
    $('loading').textContent = 'Connexion…';
    const meta = await store.getMeta(code).catch(() => undefined);
    if (meta === undefined) { showHome(UNREACHABLE); return; }
    if (!meta) { history.replaceState(null, '', urlFor()); forget(code); showHome(NOT_FOUND); return; }
    if (hostCode && meta.hostUid === store.uid) { showHost(code); return; }
    if (hostCode) history.replaceState(null, '', urlFor({ salle: code }));
    showVote(code);
  }

  window.addEventListener('popstate', () => route());
  $('brand-link').addEventListener('click', (event) => { event.preventDefault(); go({}); });
  $('brand-link').href = urlFor();
  $('host-home').addEventListener('click', (event) => { event.preventDefault(); go({}); });
  $('host-home').href = urlFor();

  /* ------------------------------------------------------------ Mes votes */

  const readMine = () => parseMine(readStored(MINE_KEY));
  const saveMine = (list) => writeStored(MINE_KEY, JSON.stringify(list));
  function forget(code) { saveMine(removeMine(readMine(), code)); }

  async function renderMine() {
    const list = readMine();
    $('mine-panel').hidden = !list.length;
    if (!list.length) return;
    const items = list.map((entry) => {
      const name = el('span', { class: 'mine-name', text: '…' });
      const meta = el('span', { class: 'mine-meta', text: formatDate(entry.createdAt) });
      const open = el('a', { class: 'button button-ghost button-small', href: urlFor({ animer: entry.code }), text: 'Ouvrir' });
      open.addEventListener('click', (event) => { event.preventDefault(); go({ animer: entry.code }); });
      const remove = el('button', { type: 'button', class: 'button button-ghost button-small button-danger', text: 'Supprimer' });
      const item = el('li', { class: 'mine-item' },
        el('div', { class: 'mine-main' }, name, meta),
        el('div', { class: 'mine-actions' }, open, remove));
      const drop = () => { forget(entry.code); item.remove(); $('mine-panel').hidden = !readMine().length; };
      remove.addEventListener('click', async () => {
        const title = name.dataset.title || 'ce vote';
        if (!(await confirmAction('Supprimer ce vote ?', `« ${title} » et tous ses tours seront effacés pour tout le monde.`, 'Supprimer'))) return;
        if (await store.deleteRoom(entry.code)) drop();
        else meta.textContent = 'Suppression impossible pour l\'instant.';
      });
      store.summary(entry.code).then((summary) => {
        if (summary === null) { drop(); return; }
        if (summary === undefined) { name.textContent = `Vote ${entry.code}`; return; }
        if (!summary.isHost) { drop(); return; }
        name.textContent = summary.title || 'Vote sans titre';
        name.dataset.title = summary.title || `Vote ${entry.code}`;
        const parts = [`${formatDate(summary.createdAt)} · ${plural(summary.round, 'tour')} · `];
        if (summary.status === STATUS.revealed && summary.last) {
          const r = summary.last;
          parts.push(el('span', {
            class: `status-pill ${r.engaged ? 'status-yes' : r.engaged === false ? 'status-no' : 'status-revealed'}`,
            text: r.engaged === null ? `Tour ${r.round} · aucun vote` : `Tour ${r.round} · ${formatAverage(r.average)} · ${r.engaged ? 'Engagement' : 'Pas d\'engagement'}`,
          }));
        } else {
          parts.push(el('span', { class: 'status-pill status-open', text: `Votes ouverts · ${plural(summary.votes ?? 0, 'vote')}` }));
        }
        meta.replaceChildren(...parts);
      });
      return item;
    });
    $('mine-list').replaceChildren(...items);
  }

  /* ------------------------------------------------------------ Accueil */

  function showHome(message = '') {
    document.title = 'Vote de confiance';
    showScreen('screen-home');
    $('home-error').hidden = !message;
    $('home-error').textContent = message;
    $('create-error').textContent = '';
    $('join-error').textContent = '';
    $('create-submit').disabled = offline;
    $('join-submit').disabled = offline;
    if (!offline) renderMine();
  }

  $('code-input').addEventListener('input', () => { $('code-input').value = normalizeCode($('code-input').value); });

  $('create-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (offline) return;
    $('create-submit').disabled = true;
    $('create-error').textContent = '';
    try {
      const { code, createdAt } = await store.createRoom($('title-input').value, { mine: readMine().map((entry) => entry.code) });
      saveMine(addMine(readMine(), code, createdAt));
      $('title-input').value = '';
      go({ animer: code });
    } catch (error) {
      console.error(error);
      $('create-error').textContent = /caractères/.test(error?.message ?? '')
        ? error.message
        : 'Création impossible : vérifiez votre connexion, puis réessayez.';
    } finally {
      $('create-submit').disabled = false;
    }
  });

  $('join-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (offline) return;
    const code = normalizeCode($('code-input').value);
    if (!isValidCode(code)) { $('join-error').textContent = 'Le code fait 4 lettres.'; return; }
    $('join-submit').disabled = true;
    $('join-error').textContent = '';
    const meta = await store.getMeta(code).catch(() => undefined);
    $('join-submit').disabled = false;
    if (meta === undefined) { $('join-error').textContent = UNREACHABLE; return; }
    if (!meta) { $('join-error').textContent = NOT_FOUND; return; }
    $('code-input').value = '';
    go({ salle: code });
  });

  /* ------------------------------------------------------------ Vue participant */

  const fingerButtons = VALUES_DESC.map((value) => el('button', {
    type: 'button', class: 'finger-button', role: 'radio', 'aria-checked': 'false',
    'aria-label': `${plural(value, 'doigt')} : ${LABELS[value - 1]}`, 'data-value': String(value),
  }, el('span', { class: 'finger-num', 'aria-hidden': 'true', text: String(value) }), handSvg(value),
  el('span', { class: 'finger-label', 'aria-hidden': 'true', text: LABELS[value - 1] })));
  $('fingers').replaceChildren(...fingerButtons);
  const buttonFor = (value) => fingerButtons[MAX_VOTE - value];

  const vote = { code: null, round: 1, value: null, open: true, saved: null };

  function paintFingers() {
    for (const button of fingerButtons) {
      const value = Number(button.dataset.value);
      button.classList.toggle('is-selected', vote.value === value);
      button.setAttribute('aria-checked', String(vote.value === value));
      button.tabIndex = (vote.value ?? MAX_VOTE) === value ? 0 : -1;
      button.disabled = !vote.open;
    }
  }

  async function castVote(value) {
    if (!vote.open || !isValidVote(value) || !vote.code) return;
    const previous = vote.value;
    vote.value = value;
    paintFingers();
    $('vote-status').className = 'hint';
    $('vote-status').textContent = 'Enregistrement…';
    const ok = await store.vote(vote.code, vote.round, value);
    if (ok) {
      $('vote-status').className = 'hint is-ok';
      $('vote-status').textContent = 'Vote enregistré, merci ! Le commentaire ci-dessous est facultatif.';
    } else {
      vote.value = previous;
      paintFingers();
      $('vote-status').className = 'hint is-error';
      $('vote-status').textContent = 'Vote refusé : les votes sont peut-être clos.';
    }
  }

  for (const button of fingerButtons) {
    button.addEventListener('click', () => castVote(Number(button.dataset.value)));
    button.addEventListener('keydown', (event) => {
      const step = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = Math.min(MAX_VOTE, Math.max(1, (vote.value ?? 3) + step));
      castVote(next);
      buttonFor(next).focus();
    });
  }

  function updateCount() {
    const left = COMMENT_MAX - commentLength($('comment-input').value);
    $('comment-count').textContent = left >= 0 ? `${plural(left, 'caractère restant', 'caractères restants')}` : `${-left} caractères en trop`;
    $('comment-count').classList.toggle('is-error', left < 0);
    const dirty = $('comment-input').value.trim() !== (vote.saved ?? '');
    $('comment-submit').disabled = !vote.open || !$('comment-input').value.trim() || !dirty;
  }
  $('comment-input').addEventListener('input', () => { $('comment-status').textContent = ''; updateCount(); });

  $('comment-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!vote.code || !vote.open) return;
    $('comment-submit').disabled = true;
    $('comment-status').className = 'hint';
    $('comment-status').textContent = 'Envoi…';
    const error = await store.saveComment(vote.code, vote.round, $('comment-input').value);
    $('comment-status').className = error ? 'hint is-error' : 'hint is-ok';
    $('comment-status').textContent = error ?? 'Commentaire envoyé';
    updateCount();
  });

  $('comment-remove').addEventListener('click', async () => {
    if (!vote.code || !vote.open) return;
    const ok = await store.removeComment(vote.code, vote.round);
    if (ok) $('comment-input').value = '';
    $('comment-status').className = ok ? 'hint is-ok' : 'hint is-error';
    $('comment-status').textContent = ok ? 'Commentaire retiré' : 'Retrait refusé : les votes sont peut-être clos.';
    updateCount();
  });

  function showVote(code) {
    showScreen('screen-vote');
    Object.assign(vote, { code, round: null, value: null, open: true, saved: null });
    $('vote-code').textContent = code;
    $('vote-title').textContent = '';
    $('vote-status').textContent = '';
    $('comment-status').textContent = '';
    $('comment-input').value = '';
    $('vote-results-box').hidden = true;
    paintFingers();
    updateCount();
    store.openPresence(code);

    let meta = null;
    let status = null;
    let shown = null; // tour affiché dans les résultats (null : le plus récent disponible)
    let stopMine = null;

    function renderResultsBox(rounds) {
      if (!meta) return;
      const current = roundOf(meta);
      const available = revealedRounds(meta, rounds).map((r) => r.round);
      $('vote-results-box').hidden = !available.length;
      if (!available.length) return;
      const pick = available.includes(shown) ? shown : available.at(-1);
      const nav = $('vote-rounds');
      nav.hidden = current < 2;
      renderRounds(nav, meta, rounds, { shown: pick, onPick: (n) => { shown = n; renderResultsBox(watcher.rounds); }, currentLabel: 'votes ouverts' });
      const data = rounds[String(pick)];
      if (data) renderResults($('vote-results'), data);
    }

    const watcher = watchRounds(store, code, { host: false }, renderResultsBox);

    function subscribeMine(round) {
      stopMine?.();
      stopMine = store.watchMine(code, round, ({ value, comment }) => {
        if (round !== vote.round) return;
        vote.value = value;
        const typing = document.activeElement === $('comment-input') || $('comment-input').value.trim() !== (vote.saved ?? '');
        vote.saved = comment;
        if (!typing) $('comment-input').value = comment ?? '';
        paintFingers();
        setCommentState();
      });
    }

    const stopMeta = store.watchMeta(code, (value) => {
      if (!value) { cleanup(); history.replaceState(null, '', urlFor()); showHome('Ce vote a été supprimé par son animateur.'); return; }
      meta = value;
      const round = roundOf(meta);
      $('vote-title').textContent = meta.title || 'Croyez-vous en ce plan ?';
      $('vote-round').textContent = `Tour ${round}`;
      document.title = `Vote de confiance · ${meta.title || code}`;
      if (round !== vote.round) {
        // Nouveau tour : tout repart de zéro.
        const fresh = vote.round !== null;
        vote.round = round;
        vote.value = null;
        vote.saved = null;
        shown = null;
        $('comment-input').value = '';
        $('comment-status').textContent = '';
        $('vote-status').className = 'hint';
        $('vote-status').textContent = fresh ? `Tour ${round} : nouveau vote, votre vote précédent n'est pas reporté.` : '';
        subscribeMine(round);
      }
      vote.open = meta.status !== STATUS.revealed;
      if (meta.status !== status) {
        status = meta.status;
        shown = null;
        if (status === STATUS.revealed) {
          $('comment-status').textContent = '';
          $('vote-status').className = 'hint';
          $('vote-status').textContent = vote.value ? 'Votes clos : votre vote est figé.' : 'Votes clos.';
        } else if (/clos/.test($('vote-status').textContent)) {
          $('vote-status').textContent = '';
        }
      }
      paintFingers();
      setCommentState();
      watcher.sync(meta);
    });

    function setCommentState() {
      $('comment-input').disabled = !vote.open;
      $('comment-remove').hidden = !vote.open || !vote.saved;
      $('comment-submit').hidden = !vote.open;
      $('comment-form').hidden = !vote.open && !vote.saved;
      updateCount();
    }

    function cleanup() {
      stopMeta();
      stopMine?.();
      watcher.stop();
      store.closePresence();
    }
    teardown = cleanup;
  }

  /* ------------------------------------------------------------ Vue animateur */

  const qrReady = loadScript('vendor/qrcode-generator-1.4.4.js?v=__VERSION__');
  const hostActions = { code: null, joinUrl: '', title: () => '', summary: () => '' };

  // Copier le lien du vote en un clic, depuis le pictogramme à côté de l'adresse.
  let copyTimer;
  $('join-copy').addEventListener('click', async () => {
    const copied = await copyText(hostActions.joinUrl);
    $('join-copy').classList.toggle('is-done', copied);
    $('copy-status').textContent = copied ? 'Lien copié' : `Copie impossible : ${hostActions.joinUrl}`;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      $('join-copy').classList.remove('is-done');
      $('copy-status').textContent = '';
    }, 2500);
  });

  function showHost(code) {
    showScreen('screen-host');
    const joinUrl = absoluteUrl({ salle: code });
    $('join-code').textContent = code;
    $('join-url').textContent = joinUrl.replace(/^https?:\/\//, '');
    hostActions.joinUrl = joinUrl;
    $('join-copy').classList.remove('is-done');
    $('copy-status').textContent = '';
    $('qr').innerHTML = '';
    qrReady.then(() => { $('qr').innerHTML = qrSvg(joinUrl); });
    $('host-results').hidden = true;

    let meta = null;
    let participants = null;
    let viewing = null; // tour passé affiché, null pour le tour en cours

    function render() {
      if (!meta) return;
      const rounds = watcher.rounds;
      const current = roundOf(meta);
      const revealed = meta.status === STATUS.revealed;
      const data = rounds[String(current)] ?? {};
      const values = valuesOf(data.votes);
      const comments = commentsOf(data.comments);
      const online = connectedCount(participants);
      const done = revealedRounds(meta, rounds);
      if (viewing !== null && (viewing >= current || !done.some((r) => r.round === viewing))) viewing = null;
      const past = viewing !== null;

      $('live-title').textContent = `Tour ${current}`;
      bump($('count-votes'), values.length);
      $('count-votes-label').textContent = values.length > 1 ? 'votes' : 'vote';
      bump($('count-comments'), comments.length);
      $('count-comments-label').textContent = comments.length > 1 ? 'commentaires' : 'commentaire';
      bump($('count-online'), online);
      $('count-online-label').textContent = online > 1 ? 'connectés' : 'connecté';

      $('reveal').hidden = revealed;
      $('reveal').disabled = !values.length;
      $('new-round').hidden = !revealed || current >= MAX_ROUNDS;
      $('reopen').hidden = !revealed;
      $('copy-summary').hidden = !done.length;
      $('live-hint').textContent = revealed
        ? (current >= MAX_ROUNDS
          ? `Votes clos. ${MAX_ROUNDS} tours au plus : rouvrez les votes pour un retardataire.`
          : 'Votes clos. Écoutez les réserves, puis lancez un nouveau tour si besoin, ou rouvrez les votes pour un retardataire.')
        : (values.length ? 'Les votes et les commentaires restent cachés jusqu\'à la révélation.' : 'En attente des premiers votes…');

      const nav = $('host-rounds');
      nav.hidden = current < 2;
      renderRounds(nav, meta, rounds, {
        shown: past ? viewing : current,
        onPick: (n) => { viewing = n === current ? null : n; render(); },
        currentLabel: 'en cours',
      });

      for (const id of ['live-title', 'counters', 'live-hint', 'live-actions']) $(id).hidden = past;
      if (!past) {
        $('reveal').hidden = revealed;
        $('copy-summary').hidden = !done.length;
      }
      $('past-head').hidden = !past;
      if (past) {
        const r = done.find((item) => item.round === viewing);
        $('past-title').textContent = `Tour ${viewing} · terminé · ${plural(r?.count ?? 0, 'vote')}`;
      }
      const showResults = past || revealed;
      document.querySelector('.host-grid').classList.toggle('is-revealed', showResults);
      $('host-results').hidden = !showResults;
      if (showResults) renderResults($('host-results'), rounds[String(past ? viewing : current)] ?? {});
    }

    const watcher = watchRounds(store, code, { host: true }, () => render());
    const stopMeta = store.watchMeta(code, (value) => {
      if (!value) { cleanup(); forget(code); history.replaceState(null, '', urlFor()); showHome('Ce vote a été supprimé.'); return; }
      meta = value;
      $('host-title').textContent = meta.title || 'Vote sans titre';
      $('host-date').textContent = `Vote de confiance · ${formatDate(meta.createdAt)}`;
      document.title = `Vote de confiance · ${meta.title || code} (animateur)`;
      watcher.sync(meta);
      render();
    });
    const stopParticipants = store.watchParticipants(code, (value) => { participants = value; render(); });

    $('back-current').onclick = () => { viewing = null; render(); };

    function cleanup() { stopMeta(); stopParticipants(); watcher.stop(); }
    teardown = cleanup;
    hostActions.code = code;
    hostActions.title = () => meta?.title || `Vote ${code}`;
    hostActions.summary = () => summaryText(meta, watcher.rounds);
  }

  $('copy-summary').addEventListener('click', async () => {
    const button = $('copy-summary');
    try { await navigator.clipboard.writeText(hostActions.summary()); button.textContent = 'Synthèse copiée'; }
    catch { button.textContent = 'Copie impossible ici'; }
    setTimeout(() => { button.textContent = 'Copier la synthèse'; }, 1800);
  });

  $('reveal').addEventListener('click', async () => {
    $('reveal').disabled = true;
    if (!(await store.reveal(hostActions.code))) $('live-hint').textContent = 'Révélation impossible pour l\'instant : réessayez.';
  });
  $('new-round').addEventListener('click', async () => {
    $('new-round').disabled = true;
    if (!(await store.newRound(hostActions.code))) $('live-hint').textContent = 'Nouveau tour impossible pour l\'instant : réessayez.';
    $('new-round').disabled = false;
  });
  $('reopen').addEventListener('click', async () => {
    $('reopen').disabled = true;
    await store.reopen(hostActions.code);
    $('reopen').disabled = false;
  });
  $('host-delete').addEventListener('click', async () => {
    const code = hostActions.code;
    if (!(await confirmAction('Supprimer ce vote ?', `« ${hostActions.title()} » et tous ses tours seront effacés pour tout le monde.`, 'Supprimer'))) return;
    if (await store.deleteRoom(code)) {
      teardown?.();
      teardown = null;
      forget(code);
      go({});
    } else {
      $('live-hint').textContent = 'Suppression impossible pour l\'instant : réessayez.';
    }
  });

  route();
}
