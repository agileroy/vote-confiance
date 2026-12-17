// Main dessinée en SVG, de 1 à 5 doigts levés (index, majeur, annulaire, auriculaire, puis pouce).
// Une seule couleur pleine : les doigts repliés forment les jointures du poing, sans transparence.
// Ni police d'icônes ni emoji : le rendu est le même partout. La couleur suit `currentColor`.

const SVG = 'http://www.w3.org/2000/svg';

// Doigts de l'index à l'auriculaire : position, et hauteur du bout quand le doigt est levé.
const FINGERS = [
  { x: 9, top: 6 },
  { x: 15.5, top: 2.5 },
  { x: 22, top: 4.5 },
  { x: 28.5, top: 9 },
];
const WIDTH = 5.6;

/** Formes de la main pour `count` doigts levés : [{ tag, up, attrs }] (`up` : doigt levé). */
export function handShapes(count) {
  const n = Math.max(0, Math.min(5, Math.trunc(count)));
  const shapes = [{ tag: 'rect', up: false, attrs: { x: 8, y: 19, width: 26.6, height: 22, rx: 7.5 } }];
  FINGERS.forEach((finger, i) => {
    const up = i < n;
    shapes.push({
      tag: 'rect',
      up,
      attrs: up
        ? { x: finger.x, y: finger.top, width: WIDTH, height: 24 - finger.top, rx: WIDTH / 2 }
        : { x: finger.x, y: 15.5, width: WIDTH, height: 8, rx: WIDTH / 2 },
    });
  });
  shapes.push({
    tag: 'rect',
    up: n >= 5,
    attrs: n >= 5
      ? { x: 6.5, y: 16, width: WIDTH, height: 19, rx: WIDTH / 2, transform: 'rotate(-27 9.3 35)' }
      : { x: 5.5, y: 25, width: 8, height: 10, rx: 4 },
  });
  return shapes;
}

/** Élément SVG d'une main à `count` doigts levés (décoratif : aria-hidden). */
export function handSvg(count, className = 'hand') {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', '-2 0 42 44');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const { tag, attrs } of handShapes(count)) {
    const node = document.createElementNS(SVG, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
    svg.append(node);
  }
  return svg;
}

/** Même main en texte SVG (favicon, tests). */
export function handMarkup(count, fill = 'currentColor') {
  const body = handShapes(count).map(({ tag, attrs }) =>
    `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 0 42 44" fill="${fill}">${body}</svg>`;
}
