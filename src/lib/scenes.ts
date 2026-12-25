/*
 * Scene engine. The HTML is a stacked page. This adds `html.enhanced`, shows one scene at a time
 * from the scroll position, and tells the particle canvas where the free space is.
 */
import type { Formation, Particles } from './particles';

const root = document.documentElement;
const track = document.querySelector<HTMLElement>('[data-track]')!;
const stage = document.querySelector<HTMLElement>('[data-stage]')!;
const canvas = document.querySelector<HTMLCanvasElement>('[data-particles]')!;
const scenes = [...document.querySelectorAll<HTMLElement>('[data-scene]')];
const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-scene-nav] a')];
// The other language, at the same scene. Scene 0 needs no hash.
const languageLink = document.querySelector<HTMLAnchorElement>('[data-lang-link]')!;
const linkLanguage = () => (languageLink.hash = index ? scenes[index]!.id : '');
const ENHANCED = '(prefers-reduced-motion: no-preference) and (min-width: 20em) and (min-height: 30em)';
const modeChanges = matchMedia(ENHANCED); // only for the change event
// A new list for each read: Chromium sends no change event to a list whose `matches` was read first.
const wantsEnhanced = () => matchMedia(ENHANCED).matches;
const wideQuery = matchMedia('(min-width: 900px)');
const last = scenes.length - 1;

let enhanced = false;
let index = 0; // the scene the reader is at, in both modes
let progress = 0;
let size = ''; // stage size at the last layout
let pinned = NaN; // scroll position that leave() set
let particles: Particles | undefined;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const stageSize = () => `${stage.clientWidth}x${stage.offsetHeight}`;

function sceneFromHash(hash: string): number | undefined {
  const i = scenes.findIndex((s) => `#${s.id}` === hash);
  return i < 0 ? undefined : i;
}

function sceneFromState(): number | undefined {
  const i: unknown = history.state?.scene;
  return typeof i === 'number' && Number.isInteger(i) && i >= 0 && i <= last ? i : undefined;
}

// The scene of the current history entry. WebKit limits the calls (100 in 10 s), so fast scrolling is throttled.
const SAVE_GAP = 200; // ms
let unsaved = 0; // timer
let savedAt = -SAVE_GAP;
function save() {
  clearTimeout(unsaved);
  unsaved = 0;
  savedAt = performance.now();
  try {
    history.replaceState({ ...history.state, scene: index }, '');
  } catch (error) {
    console.info('History not written:', error);
  }
}

/** Gives the canvas the centre and the size of the space that the text of the active scene leaves free. */
function place() {
  const scene = scenes[index]!;
  const body = scene.querySelector<HTMLElement>('.scene__body')!;
  // The head, not the body: the static mark above it goes away when the canvas draws.
  const head = scene.querySelector<HTMLElement>('.scene__head')!;
  const { layout, formation } = scene.dataset;
  const width = stage.clientWidth;
  const height = stage.offsetHeight;
  const header = document.querySelector<HTMLElement>('.site-header')!.offsetHeight;
  const wide = wideQuery.matches;
  const edge = wide ? 56 : 16; // the side nav
  const gap = wide ? 48 : 8;

  let [left, right, top, bottom] = [edge, width - edge, header, height - 32];
  if (wide && layout === 'left') left = body.offsetLeft + body.offsetWidth + gap;
  else if (wide && layout === 'right') right = body.offsetLeft - gap;
  else bottom = head.offsetTop - gap;

  // No usable space: the formation goes behind the text, faint.
  const behind = bottom - top < 64;
  if (behind) bottom = height - 32;

  // Half extents of a formation in its own units. The mark is flat and wide.
  // `scatter` ignores the size, so its value only shapes the mark that assembles out of it.
  const tall = formation === 'mark' || formation === 'scatter' ? 1.1 : 1.85;
  const scale = Math.min((right - left) / (wide && (layout === 'left' || layout === 'right') ? 2.8 : 2.5), (bottom - top) / tall, height * 0.4, 440);
  // `scatter` fills the viewport and is always behind the hero text.
  const opacity = formation === 'scatter' ? 0.6 : behind ? 0.14 : 1;

  canvas.style.setProperty('--focus-x', String((left + right) / 2 / width));
  canvas.style.setProperty('--focus-y', String((top + bottom) / 2 / height));
  canvas.style.setProperty('--focus-scale', String(scale));
  canvas.style.setProperty('--particle-opacity', String(opacity));
  // The scattered field keeps clear of the small text and the header controls. The value stays for the way back.
  const detail = scene.querySelector<HTMLElement>('.scene__detail');
  if (formation === 'scatter' && detail) {
    const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = detail;
    const text = detail.querySelector<HTMLElement>('.scene__text');
    const links = document.querySelector('.site-header__tools')!.getBoundingClientRect();
    const boxes = [x, y, x + Math.min(w, text?.offsetWidth ?? w), y + h, links.left, links.top, links.right, links.bottom];
    canvas.style.setProperty('--quiet', boxes.join(' '));
  }
}

function show(next: number) {
  // Focus inside the scene that goes away would fall to the body.
  const held = next !== index && scenes[index]!.contains(document.activeElement);
  index = next;
  scenes.forEach((scene, i) => {
    scene.toggleAttribute('data-active', i === index);
    scene.inert = i !== index;
  });
  links.forEach((link, i) => {
    if (i === index) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
  linkLanguage();
  if (held) focusHeading(index);
  clearTimeout(unsaved);
  const wait = savedAt + SAVE_GAP - performance.now();
  if (wait > 0) unsaved = window.setTimeout(save, wait);
  else save();
  place();
}

function scrollToProgress(value: number) {
  window.scrollTo({ top: track.offsetTop + value * stage.offsetHeight, behavior: 'instant' });
}

function goTo(i: number) {
  progress = i;
  show(i);
  scrollToProgress(i);
  particles?.setProgress(i);
}

function focusHeading(i: number) {
  const heading = scenes[i]!.querySelector<HTMLElement>('h1, h2')!;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

async function startParticles() {
  // after first paint
  await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
  try {
    const [{ mountParticles }] = await Promise.all([import('./particles'), document.fonts.ready]);
    if (!enhanced || particles) return;
    place();
    particles = mountParticles(canvas, scenes.map((s) => s.dataset.formation as Formation));
    particles.setProgress(progress);
    // runs after the first frame of the module
    requestAnimationFrame(() => particles && root.classList.add('particles-ready'));
  } catch (error) {
    console.info('Particles are off:', error);
  }
}

function enter() {
  enhanced = true;
  root.classList.remove('stacked');
  root.classList.add('enhanced');
  history.scrollRestoration = 'manual';
  size = stageSize();
  goTo(index);
  // no cross-fade from the stacked page
  track.getAnimations({ subtree: true }).forEach((animation) => animation.finish());
  void startParticles();
}

function leave() {
  enhanced = false;
  particles?.destroy();
  particles = undefined;
  root.classList.remove('enhanced', 'particles-ready');
  root.classList.add('stacked');
  history.scrollRestoration = 'auto';
  for (const scene of scenes) {
    scene.removeAttribute('data-active');
    scene.inert = false;
  }
  for (const link of links) link.removeAttribute('aria-current');
  if (index === 0) window.scrollTo({ top: 0, behavior: 'instant' });
  else scenes[index]!.scrollIntoView({ behavior: 'instant' });
  pinned = window.scrollY;
}

/** The scene under the header. At the end of the page the last scenes cannot get there. */
function stackedScene(): number {
  if (window.scrollY + innerHeight >= root.scrollHeight - 2) {
    // A jump to one of them stops here too: the hash tells which scene the reader asked for.
    const asked = sceneFromHash(location.hash);
    return asked !== undefined && scenes[asked]!.getBoundingClientRect().top >= 0 ? asked : last;
  }
  const line = document.querySelector<HTMLElement>('.site-header')!.offsetHeight + 1;
  return Math.max(0, scenes.findLastIndex((s) => s.getBoundingClientRect().top <= line));
}

function followStacked() {
  index = stackedScene();
  linkLanguage();
}
// a jump from the end of the page to a scene that is already on screen does not scroll
window.addEventListener('hashchange', () => enhanced || followStacked());

window.addEventListener(
  'scroll',
  () => {
    // A mode change is pending: the scroll position belongs to the old layout.
    if (enhanced !== wantsEnhanced()) return;
    if (!enhanced) {
      if (Math.abs(window.scrollY - pinned) < 2) return;
      pinned = NaN;
      followStacked();
      return;
    }
    if (stageSize() !== size) return; // the resize observer restores the position
    progress = clamp(-track.getBoundingClientRect().top / stage.offsetHeight, 0, last);
    const next = Math.round(progress);
    if (next !== index) show(next);
    particles?.setProgress(progress);
  },
  { passive: true },
);

// The stage is 100svh: a mobile address bar does not change its size, so progress does not move.
// An observer, not `resize`: the size can also settle after the start, and scrolling waits for this.
new ResizeObserver(() => {
  if (!enhanced || !wantsEnhanced() || stageSize() === size) return;
  size = stageSize();
  scrollToProgress(progress);
  place();
}).observe(stage);

modeChanges.addEventListener('change', (event) => (event.matches ? enter() : leave()));

document.addEventListener('click', (event) => {
  if (unsaved) save(); // before the click leaves this history entry
  if (!enhanced || event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = (event.target as Element).closest('a');
  if (!link) return;
  const url = new URL(link.href);
  if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
  const i = sceneFromHash(url.hash);
  if (i === undefined) {
    // skip link: the content is already on screen
    if (url.hash !== '#content') return;
    event.preventDefault();
    focusHeading(index);
    return;
  }
  event.preventDefault();
  try {
    if (location.hash !== url.hash) history.pushState({ scene: i }, '', url.hash);
  } catch (error) {
    console.info('History not written:', error);
  }
  goTo(i);
  focusHeading(i);
});

window.addEventListener('popstate', () => {
  if (enhanced) goTo(sceneFromState() ?? sceneFromHash(location.hash) ?? 0);
});

// Drop the module on context loss and mount a new one after the restore.
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault(); // allows the restore
  particles?.destroy();
  particles = undefined;
  root.classList.remove('particles-ready');
});
canvas.addEventListener('webglcontextrestored', () => enhanced && void startParticles());
void document.fonts.ready.then(() => enhanced && place());

const landing = sceneFromState() ?? sceneFromHash(location.hash);
index = landing ?? 0;
if (wantsEnhanced()) enter();
else {
  root.classList.add('stacked');
  linkLanguage();
}
// The browser can do its own fragment scroll late.
// Not after the reader has done something: that would throw them back.
if (landing !== undefined) {
  const touched = new AbortController();
  for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) {
    window.addEventListener(type, () => touched.abort(), { signal: touched.signal, passive: true });
  }
  window.addEventListener('load', () => enhanced && goTo(landing), { once: true, signal: touched.signal });
}
