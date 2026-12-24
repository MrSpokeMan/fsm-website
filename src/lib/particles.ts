import {
  BufferAttribute,
  BufferGeometry,
  Camera,
  Color,
  GLSL3,
  LineSegments,
  Points,
  RawShaderMaterial,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector4,
  WebGLRenderer,
  type IUniform,
} from 'three';
import markSvg from '../assets/mark.svg?raw';
import { generate, random, RING_BODIES, RING_TILT, WAVE_BARS, type Formation, type MarkSource, type Shape } from './formations';

export type { Formation } from './formations';

export interface Particles {
  setProgress(progress: number): void; // same float as the scene engine
  destroy(): void;
}

const SEED = 20;
const NARROW = 700; // px
const POINTS_WIDE = 15000;
const POINTS_NARROW = 7000;
/**
 * Part of a scene step at each end where the formation does not move. Only this module has a hold.
 * The text changes at 0.5, in the middle of the morph.
 */
const HOLD = 0.2;
/** The first step has no start hold and a fast start: the first scroll must answer. */
const FIRST_EASE = 0.6;
const FOLLOW = 7; // 1/s, how fast the shown progress follows the target
const IDLE_FRAME = 1 / 30;
/** A larger step (a nav link) morphs straight to the destination, without the scenes between. */
const JUMP = 1.5;
const JUMP_TIME = 0.9; // s
const CSS_READ_INTERVAL = 0.25; // s
/** The shader switches movement on these numbers. */
const MOTION: Partial<Record<Formation, number>> = { stream: 1, wave: 2, ring: 3 };

const bodyCentre = ([r, a]: readonly [number, number]) => {
  const v = Math.sin(a) * r;
  return `vec3(${Math.cos(a) * r}, ${v * RING_TILT[0]}, ${v * RING_TILT[1]})`;
};
const BODIES = RING_BODIES.map(bodyCentre);

/** Vertex code that points and lines share, so that lines stay on their points. */
const COMMON = /* glsl */ `
precision highp float;
in vec4 aFrom;
in vec4 aTo;
in vec4 aSeed;
uniform vec2 uRes, uFocus, uPointer;
uniform float uScale, uT, uTime, uPush, uIntro;
uniform float uFillFrom, uFillTo, uMotionFrom, uMotionTo;

const vec2 TILT = vec2(${RING_TILT[0]}, ${RING_TILT[1]});

/** Turns a point of the ring plane; the speed depends on the band it is in. */
vec3 orbit(vec3 p) {
  float v = p.y * TILT.x + p.z * TILT.y;
  float lift = p.z * TILT.x - p.y * TILT.y;
  float band = floor(length(vec2(p.x, v)) * 4.0);
  if (band < 1.0) return p;
  float a = uTime * 0.22 / band * (mod(band, 2.0) < 0.5 ? -1.0 : 1.0);
  vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * vec2(p.x, v);
  return vec3(q.x, q.y * TILT.x - lift * TILT.y, q.y * TILT.y + lift * TILT.x);
}

vec3 motion(vec4 point, float kind) {
  vec3 p = point.xyz;
  if (kind < 0.5) return p;
  if (kind < 1.5) { // stream
    p.y += 0.025 * sin(p.x * 5.0 - uTime * 1.3 + p.z * 9.0);
  } else if (kind < 2.5) { // wave
    p.y *= 0.82 + 0.18 * sin(uTime * 2.6 + floor(p.x * ${((WAVE_BARS - 1) / 2.5).toFixed(3)} + 0.5) * 0.9);
  } else if (point.w == -1.0) { // ring body: only its centre turns, so it stays round
    vec3 centre = distance(p, ${BODIES[0]}) < distance(p, ${BODIES[1]}) ? ${BODIES[0]} : ${BODIES[1]};
    return orbit(centre) + p - centre;
  } else {
    return orbit(p);
  }
  return p;
}

/** Position in CSS px (y up) and the perspective factor. */
vec3 place(vec4 point, float fill, float kind) {
  vec3 p = motion(point, kind);
  if (fill > 0.5) {
    float depth = 1.0 + p.z * 0.7;
    vec2 drift = vec2(sin(uTime * 0.05), cos(uTime * 0.04)) * p.z * 14.0;
    return vec3(uRes * 0.5 * (1.0 + p.xy * 1.04) + drift, depth);
  }
  float a = sin(uTime * 0.17) * 0.11; // slow yaw, shows the depth
  p.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xz;
  float depth = 4.0 / (4.0 - p.z);
  return vec3(uFocus * uRes + p.xy * depth * uScale, depth);
}

/** Progress of this point: each one starts a little later. 0 and 1 are exact. */
float localT() {
  float t = clamp((uT - aSeed.x * 0.38) / 0.62, 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

vec3 morph(float t) {
  vec3 s = mix(place(aFrom, uFillFrom, uMotionFrom), place(aTo, uFillTo, uMotionTo), t);
  float bulge = sin(3.14159265 * t);
  s.xy += (aSeed.yz - 0.5) * bulge * uScale * 0.3;
  s.z *= 1.0 + (aSeed.w - 0.45) * bulge * 0.9;
  // first appearance: the points settle from depth
  float wait = 1.0 - smoothstep(aSeed.y * 0.4, aSeed.y * 0.4 + 0.6, uIntro);
  s.xy += (aSeed.zw - 0.5) * wait * 90.0;
  vec2 away = s.xy - uPointer;
  float d = length(away);
  float f = 1.0 - smoothstep(0.0, 130.0, d);
  s.xy += away / max(d, 1.0) * f * f * uPush * 42.0 * s.z;
  return s;
}

vec4 clip(vec2 px) { return vec4(px / uRes * 2.0 - 1.0, 0.0, 1.0); }
`;

const POINT_VERTEX = `${COMMON}
uniform float uDpr, uSize;
uniform vec4 uQuiet, uQuietNav; // hero text and header links: left, bottom, right, top in CSS px, y up
out float vAlpha;
out float vAccent;
void main() {
  float t = localT();
  vec3 s = morph(t);
  s.xy += vec2(sin(uTime * 0.7 + aSeed.x * 40.0), cos(uTime * 0.6 + aSeed.y * 40.0)) * 0.7;
  vAlpha = mix(abs(aFrom.w), abs(aTo.w), t) * smoothstep(0.0, 1.0, uIntro * 1.6 - aSeed.y * 0.6);
  vAccent = mix(step(aFrom.w, 0.0), step(aTo.w, 0.0), t);
  // distance to the text box: the fade has round corners and no edge
  float near = min(
    length(max(max(uQuiet.xy - s.xy, s.xy - uQuiet.zw), 0.0)),
    length(max(max(uQuietNav.xy - s.xy, s.xy - uQuietNav.zw), 0.0)));
  float filled = mix(uFillFrom, uFillTo, t);
  vAlpha *= 1.0 - filled * 0.9 * (1.0 - smoothstep(0.0, 72.0, near));
  float kind = t < 0.5 ? uMotionFrom : uMotionTo;
  if (kind > 0.5 && kind < 1.5) { // stream: light runs along the lines
    vec4 p = t < 0.5 ? aFrom : aTo;
    vAlpha *= 0.45 + 0.55 * smoothstep(-0.2, 1.0, sin(p.x * 4.0 - uTime * 2.2 + floor(p.y * 9.0) * 2.4));
  }
  gl_Position = clip(s.xy);
  // full opacity is for solid shapes (the mark): larger points close the gaps
  float solid = 1.0 + 0.3 * smoothstep(0.97, 1.0, vAlpha);
  gl_PointSize = uSize * solid * (0.75 + 0.5 * aSeed.w) * s.z * uDpr;
}
`;

const POINT_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uInk, uAccent;
uniform float uOpacity;
in float vAlpha;
in float vAccent;
out vec4 color;
void main() {
  float a = smoothstep(0.5, 0.36, length(gl_PointCoord - 0.5)) * vAlpha * uOpacity;
  if (a < 0.01) discard;
  color = vec4(mix(uInk, uAccent, vAccent), a);
}
`;

const LINE_VERTEX = `${COMMON}
out float vAccent;
void main() {
  float t = localT();
  vAccent = mix(step(aFrom.w, 0.0), step(aTo.w, 0.0), t);
  gl_Position = clip(morph(t).xy);
}
`;

const LINE_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uInk, uAccent;
uniform float uOpacity, uWeight;
in float vAccent;
out vec4 color;
void main() {
  color = vec4(mix(uInk, uAccent, vAccent), uWeight * uOpacity * (0.26 + 0.4 * vAccent));
}
`;

function readMark(svg: string): MarkSource {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const context = document.createElement('canvas').getContext('2d');
  const [x = 0, y = 0, width = 0, height = 0] = (doc.documentElement.getAttribute('viewBox') ?? '')
    .split(/[\s,]+/)
    .map(Number);
  if (!context || !width || !height) throw new Error('mark.svg: no viewBox');
  // Path data only: transforms in mark.svg are not supported.
  const letters = ['f', 's', 'm'].map((id) => {
    const d = doc.getElementById(id)?.getAttribute('d');
    if (!d) throw new Error(`mark.svg: no path "${id}"`);
    const path = new Path2D(d);
    return { accent: id === 's', inside: (px: number, py: number) => context.isPointInPath(path, px, py) };
  });
  return { letters, box: { x, y, width, height } };
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
/** Exponential approach that does not depend on the frame rate. */
const approach = (value: number, target: number, rate: number, dt: number) => {
  const next = value + (target - value) * (1 - Math.exp(-rate * dt));
  return Math.abs(target - next) < 1e-4 ? target : next;
};

/** formations[i] belongs to scene i. Throws if WebGL is not available. */
export function mountParticles(canvas: HTMLCanvasElement, formations: Formation[]): Particles {
  // Ask before three does: three writes to the console when it cannot get a context.
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context || context.isContextLost()) throw new Error('WebGL is not available');
  if (formations.length === 0) throw new Error('No formations');

  const count = canvas.clientWidth < NARROW ? POINTS_NARROW : POINTS_WIDE;
  const mark = formations.includes('mark') ? readMark(markSvg) : undefined;
  const cache = new Map<Formation, Shape>();
  for (const name of formations) {
    if (!cache.has(name)) cache.set(name, generate(name, count, SEED, mark));
  }

  const renderer = new WebGLRenderer({ canvas, context, alpha: true });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new Camera(); // the shaders project; three only needs an object

  const from = new BufferAttribute(new Float32Array(count * 4), 4);
  const to = new BufferAttribute(new Float32Array(count * 4), 4);
  const rng = random(SEED);
  const seeds = new BufferAttribute(new Float32Array(count * 4).map(() => rng()), 4);
  const geometry = () => {
    const g = new BufferGeometry();
    g.setAttribute('aFrom', from);
    g.setAttribute('aTo', to);
    g.setAttribute('aSeed', seeds);
    return g;
  };

  const u = {
    uRes: { value: new Vector2(1, 1) },
    uFocus: { value: new Vector2(0.5, 0.5) },
    uPointer: { value: new Vector2(-1e4, -1e4) },
    uScale: { value: 1 },
    uT: { value: 0 },
    uTime: { value: 0 },
    uPush: { value: 0 },
    uIntro: { value: 0 },
    uFillFrom: { value: 0 },
    uFillTo: { value: 0 },
    uMotionFrom: { value: 0 },
    uMotionTo: { value: 0 },
    uDpr: { value: 1 },
    uQuiet: { value: new Vector4(-1e4, -1e4, -1e4, -1e4) },
    uQuietNav: { value: new Vector4(-1e4, -1e4, -1e4, -1e4) },
    uSize: { value: 2 },
    uOpacity: { value: 1 },
    uInk: { value: new Color(0, 0, 0) },
    uAccent: { value: new Color(0, 0, 0) },
  } satisfies Record<string, IUniform>;

  const material = (vertexShader: string, fragmentShader: string, uniforms: Record<string, IUniform>) =>
    new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader,
      fragmentShader,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

  const pointGeometry = geometry();
  pointGeometry.setDrawRange(0, count);
  const pointMaterial = material(POINT_VERTEX, POINT_FRAGMENT, u);
  const points = new Points(pointGeometry, pointMaterial);
  points.frustumCulled = false;
  points.renderOrder = 1;
  scene.add(points);

  const lines = [...cache]
    .filter(([, shape]) => shape.edges.length > 0)
    .map(([name, shape]) => {
      const g = geometry();
      g.setIndex(new BufferAttribute(Uint16Array.from(shape.edges), 1));
      const weight = { value: 0 };
      const mesh = new LineSegments(g, material(LINE_VERTEX, LINE_FRAGMENT, { ...u, uWeight: weight }));
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { name, mesh, weight };
    });

  const last = formations.length - 1;
  const fine = window.matchMedia('(pointer: fine)').matches;
  // Colours and focus: the targets come from CSS, the uniforms ease to them.
  const ink = new Color();
  const focus = new Vector2(0.5, 0.5);
  const pointer = new Vector2();
  let opacity = 1;
  let scale = 1;
  let push = 0;
  let target = 0;
  let shown = 0;
  let started = false; // the first setProgress jumps: a reload can land on any scene
  let pair = ''; // the two formations in the buffers, as "from,to"
  let jump: { from: number; to: number; t: number } | null = null;
  let activeScene = -1;
  let cssDue = true;
  let cssAge = 0;
  let frame = 0;
  let previous = 0;
  let drawn = 0;
  let dead = false;

  function readCss() {
    const style = getComputedStyle(canvas);
    const number = (name: string, fallback: number) => {
      const value = parseFloat(style.getPropertyValue(name));
      return Number.isFinite(value) ? clamp(value, 0, 1) : fallback;
    };
    focus.set(number('--focus-x', 0.5), 1 - number('--focus-y', 0.5));
    const { x: width, y: height } = u.uRes.value;
    // CSS px for one formation unit; the page measures the free space.
    scale = parseFloat(style.getPropertyValue('--focus-scale')) || Math.min(width * 0.3, height * 0.3);
    // smaller points for a small formation, so that it does not fill in
    u.uSize.value = (width < NARROW ? 1.9 : 2.4) * clamp(scale / 220, 0.55, 1.15);
    const quiet = style.getPropertyValue('--quiet').trim().split(/\s+/).map(Number);
    [u.uQuiet, u.uQuietNav].forEach(({ value }, i) => {
      const [left, top, right, bottom] = quiet.slice(i * 4, i * 4 + 4);
      if (bottom !== undefined) value.set(left!, height - bottom, right!, height - top!);
    });
    opacity = number('--particle-opacity', width < NARROW ? 0.42 : 1);
    u.uAccent.value.setStyle(style.getPropertyValue('--accent').trim() || '#348bdb');
    u.uAccent.value.getRGB(u.uAccent.value, SRGBColorSpace);
    ink.setStyle(style.getPropertyValue('--particle-ink').trim() || '#0a0a0a');
    ink.getRGB(ink, SRGBColorSpace); // the raw shaders write sRGB
  }

  function resize() {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    u.uDpr.value = dpr;
    u.uRes.value.set(width, height);
    cssDue = true;
    drawn = 0; // setSize cleared the canvas: draw in the next frame
    kick();
  }

  function setPair(first: number, second: number) {
    const a = formations[first]!;
    const b = formations[second]!;
    if (pair === `${a},${b}`) return;
    pair = `${a},${b}`;
    from.array.set(cache.get(a)!.points);
    to.array.set(cache.get(b)!.points);
    from.needsUpdate = to.needsUpdate = true;
    u.uFillFrom.value = a === 'scatter' ? 1 : 0;
    u.uFillTo.value = b === 'scatter' ? 1 : 0;
    u.uMotionFrom.value = MOTION[a] ?? 0;
    u.uMotionTo.value = MOTION[b] ?? 0;
  }

  function render(now: number) {
    frame = 0;
    if (dead || document.hidden) return;
    frame = requestAnimationFrame(render);
    const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 0;
    const snap = previous === 0;
    previous = now;

    if (!jump && Math.abs(target - shown) > JUMP) {
      jump = { from: Math.round(shown), to: Math.round(target), t: 0 };
    }
    if (jump) {
      jump.t = Math.min(1, jump.t + dt / JUMP_TIME);
    } else {
      shown = approach(shown, target, FOLLOW, dt);
    }
    const nextScene = Math.round(target);
    cssAge += dt;
    if (cssDue || nextScene !== activeScene || cssAge > CSS_READ_INTERVAL) {
      cssDue = false;
      cssAge = 0;
      activeScene = nextScene;
      readCss();
    }

    const index = clamp(Math.floor(shown), 0, Math.max(0, last - 1));
    const first = jump ? jump.from : index;
    const second = jump ? jump.to : Math.min(index + 1, last);
    setPair(first, second);
    const start = index === 0 ? 0 : HOLD;
    const part = clamp((shown - index - start) / (1 - start - HOLD), 0, 1);
    const t = jump ? jump.t : index === 0 ? part ** FIRST_EASE : part;
    u.uT.value = t;

    const rate = snap ? 1e6 : 4;
    const step = snap ? 1 : dt;
    const c = u.uInk.value;
    c.lerp(ink, 1 - Math.exp(-(snap ? 1e6 : 9) * step));
    const f = u.uFocus.value;
    f.set(approach(f.x, focus.x, rate, step), approach(f.y, focus.y, rate, step));
    u.uOpacity.value = approach(u.uOpacity.value, opacity, rate, step);
    u.uPush.value = approach(u.uPush.value, push, 6, dt);
    u.uScale.value = approach(u.uScale.value, scale, rate, step);
    const p = u.uPointer.value;
    p.set(approach(p.x, pointer.x, 10, dt), approach(p.y, pointer.y, 10, dt));
    u.uIntro.value = Math.min(1, u.uIntro.value + dt / 1.8);

    for (const line of lines) {
      const a = formations[first] === line.name ? 1 - clamp(t / 0.25, 0, 1) : 0;
      const b = formations[second] === line.name ? clamp((t - 0.75) / 0.25, 0, 1) : 0;
      line.weight.value = Math.max(a, b) * u.uIntro.value ** 3;
      line.mesh.visible = line.weight.value > 0;
    }

    if (jump?.t === 1) {
      shown = jump.to; // the same picture as the end of the jump; normal follow continues
      jump = null;
    }

    // At rest only the slow idle movement is left: half rate is enough.
    const busy = jump !== null || shown !== target || u.uPush.value !== push || (push > 0 && !p.equals(pointer)) || u.uIntro.value < 1;
    if (!busy && !snap && (now - drawn) / 1000 < IDLE_FRAME - 0.004) return;
    drawn = now;
    u.uTime.value = (now / 1000) % 3600;
    renderer.render(scene, camera);
  }

  function kick() {
    if (!frame && !dead && !document.hidden) {
      previous = 0;
      frame = requestAnimationFrame(render);
    }
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  const abort = new AbortController();
  const { signal } = abort;
  if (fine) {
    window.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerType === 'touch') return;
        const rect = canvas.getBoundingClientRect();
        pointer.set(event.clientX - rect.left, rect.bottom - event.clientY);
        if (push === 0) u.uPointer.value.copy(pointer);
        push = 1;
      },
      { signal, passive: true },
    );
    document.documentElement.addEventListener('pointerleave', () => (push = 0), { signal });
    window.addEventListener('blur', () => (push = 0), { signal });
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : kick()), { signal });
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  return {
    setProgress(progress) {
      if (!Number.isFinite(progress)) return;
      target = clamp(progress, 0, last);
      if (!started) {
        started = true;
        shown = target;
      }
      kick();
    },
    destroy() {
      abort.abort();
      observer.disconnect();
      stop();
      dead = true; // blocks any later kick()
      pointGeometry.dispose();
      pointMaterial.dispose();
      for (const { mesh } of lines) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      renderer.dispose();
    },
  };
}
