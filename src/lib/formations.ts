/*
 * Pure point generators: no DOM, no three.
 * Each point is (x, y, z, tone). Unit space, y up: |x| <= 1.3, |y|, |z| <= 1.
 * `scatter` is different: x and y in [-1, 1] map to the whole viewport.
 * tone: the magnitude is the opacity, a negative sign means accent colour.
 */
export type Formation = 'scatter' | 'mark' | 'graph' | 'stack' | 'paths' | 'grid' | 'stream' | 'wave' | 'ring';

export interface Shape {
  points: Float32Array;
  /** Index pairs into `points`, drawn as hairlines. */
  edges: number[];
}

export interface Letter {
  accent: boolean;
  inside(x: number, y: number): boolean;
}

export interface Box { x: number; y: number; width: number; height: number }

export interface MarkSource { letters: Letter[]; box: Box }

/** The shader needs the bar spacing to move each bar as one. */
export const WAVE_BARS = 43;

type Rng = () => number;
type P = [number, number, number, number];
const TAU = Math.PI * 2;

/** mulberry32 */
export function random(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const tone = (alpha: number, accent = false) => (accent ? -alpha : alpha);
const jitter = (rng: Rng, size: number) => (rng() - 0.5) * 2 * size;

/** Faint points around a shape. They give depth and keep the shape from overprinting. */
function dust(rng: Rng): P {
  return [jitter(rng, 1.3), jitter(rng, 1), jitter(rng, 1), tone(0.07 + rng() * 0.12, rng() < 0.05)];
}

/** Collects points; the ones added with `vertex` can be joined by edges. */
function builder() {
  const list: P[] = [];
  const edges: number[] = [];
  return {
    list,
    edges,
    vertex: (p: P) => list.push(p) - 1,
    fill(count: number, make: (i: number) => P) {
      for (let i = 0; i < count && list.length < this.limit; i++) list.push(make(i));
    },
    limit: Infinity,
  };
}
type Builder = ReturnType<typeof builder>;

function scatter(b: Builder, n: number, rng: Rng) {
  b.fill(n, () => {
    const z = jitter(rng, 1);
    const near = (z + 1) / 2;
    return [jitter(rng, 1), jitter(rng, 1), z, tone(0.1 + 0.6 * near ** 3, rng() < 0.05)];
  });
}

/** Uniform by area: rejection sampling over the box with the R2 low-discrepancy sequence. */
function mark(b: Builder, n: number, rng: Rng, source: MarkSource) {
  const { box, letters } = source;
  const topFirst = [...letters].reverse(); // a later letter is drawn over an earlier one
  const ox = rng();
  const oy = rng();
  const found: { x: number; y: number; accent: boolean }[] = [];
  for (let i = 1; found.length < n; i++) {
    if (i > n * 200) throw new Error('mark: the letters have no filled area');
    const x = box.x + ((ox + i * 0.7548776662466927) % 1) * box.width;
    const y = box.y + ((oy + i * 0.5698402909980532) % 1) * box.height;
    const hit = topFirst.find((l) => l.inside(x, y));
    if (hit) found.push({ x, y, accent: hit.accent });
  }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of found) {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
  }
  const scale = Math.min(2.4 / (x1 - x0), 1.7 / (y1 - y0));
  b.fill(n, (i) => {
    const p = found[i]!;
    return [
      (p.x - (x0 + x1) / 2) * scale,
      ((y0 + y1) / 2 - p.y) * scale,
      jitter(rng, 0.015),
      tone(1, p.accent),
    ];
  });
}

function graph(b: Builder, n: number, rng: Rng) {
  // x, y, z, radius, accent
  const nodes = [
    [-0.08, 0.04, 0.2, 0.17, 1], [-0.72, 0.38, -0.2, 0.1, 0], [-1.12, -0.12, 0.1, 0.06, 0],
    [-0.62, -0.52, 0.3, 0.11, 0], [-0.3, 0.78, 0.1, 0.06, 0], [0.34, 0.6, -0.3, 0.11, 0],
    [0.92, 0.72, 0.1, 0.06, 0], [0.62, 0.02, 0.0, 0.12, 0], [1.14, 0.22, -0.2, 0.07, 1],
    [0.98, -0.5, 0.2, 0.09, 0], [0.24, -0.62, -0.1, 0.12, 0], [-0.1, -0.88, 0.2, 0.05, 0],
  ] as const;
  const links = [
    [0, 1], [0, 3], [0, 5], [0, 7], [0, 10], [1, 2], [1, 4], [2, 3], [3, 11], [4, 5],
    [5, 6], [5, 7], [6, 8], [7, 8], [7, 9], [9, 10], [10, 11], [1, 3],
  ] as const;
  for (const [x, y, z] of nodes) b.vertex([x, y, z, tone(1)]);
  for (const [a, c] of links) b.edges.push(a, c);

  const weight = nodes.reduce((s, v) => s + v[3] ** 2, 0);
  for (const [x, y, z, r, accent] of nodes) {
    const share = Math.round((n * 0.62 * r * r) / weight);
    b.fill(share, (i) => {
      // a ring around a dense core
      const core = i % 3 === 0;
      const a = rng() * TAU;
      const d = core ? Math.sqrt(rng()) * r * 0.5 : r * (0.94 + rng() * 0.1);
      return [x + Math.cos(a) * d, y + Math.sin(a) * d, z + jitter(rng, r * 0.3), tone(0.9, accent === 1)];
    });
  }
  b.fill(Math.round(n * 0.14), () => {
    const [from, to] = links[Math.floor(rng() * links.length)]!;
    const p = nodes[from]!, q = nodes[to]!, t = rng();
    return [
      p[0] + (q[0] - p[0]) * t + jitter(rng, 0.006),
      p[1] + (q[1] - p[1]) * t + jitter(rng, 0.006),
      p[2] + (q[2] - p[2]) * t,
      tone(0.55),
    ];
  });
}

/** Four planes in an isometric view. */
function stack(b: Builder, n: number, rng: Rng) {
  const layers = [-0.6, -0.2, 0.2, 0.6];
  const at = (u: number, v: number, layer: number, alpha: number, accent: boolean): P => [
    (u - v) * 0.6,
    (u + v) * 0.17 + layers[layer]!,
    (v - u) * 0.12,
    tone(alpha, accent),
  ];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  layers.forEach((_, l) => {
    const first = b.list.length;
    for (const [u, v] of corners) b.vertex(at(u, v, l, 0.9, l === 3));
    for (let i = 0; i < 4; i++) b.edges.push(first + i, first + ((i + 1) % 4));
  });
  const side = Math.floor(Math.sqrt((n * 0.5) / 4));
  layers.forEach((_, l) => {
    b.fill(side * side, (i) => {
      const u = ((i % side) + 0.5) / side * 2 - 1;
      const v = (Math.floor(i / side) + 0.5) / side * 2 - 1;
      return at(u, v, l, l === 3 ? 0.95 : 0.5, l === 3);
    });
  });
  b.fill(Math.round(n * 0.4), (i) => {
    const t = jitter(rng, 1);
    const edge = i % 4;
    const u = edge === 0 ? t : edge === 1 ? 1 : edge === 2 ? t : -1;
    const v = edge === 0 ? -1 : edge === 1 ? t : edge === 2 ? 1 : t;
    const l = Math.floor(i / 4) % 4;
    // the two front edges get a thickness, so each plane reads as a slab
    const [x, y, z, w] = at(u, v, l, 0.9, l === 3);
    const front = edge === 0 || edge === 3;
    return [x, y - (front && i % 8 < 4 ? rng() * 0.05 : 0), z, w];
  });
}

/** Routes that branch from one origin. One route is chosen. */
function paths(b: Builder, n: number, rng: Rng) {
  const levels = [
    [[-1.18, 0]],
    [[-0.5, 0.5], [-0.46, -0.02], [-0.5, -0.52]],
    [[0.26, 0.74], [0.3, 0.34], [0.24, 0.04], [0.32, -0.3], [0.26, -0.72]],
    [[1.14, 0.9], [1.18, 0.6], [1.12, 0.3], [1.2, 0.02], [1.14, -0.3], [1.18, -0.6], [1.12, -0.9]],
  ] as const;
  // [level of start, start, end]
  const branches = [
    [0, 0, 0], [0, 0, 1], [0, 0, 2],
    [1, 0, 0], [1, 0, 1], [1, 1, 2], [1, 2, 3], [1, 2, 4],
    [2, 0, 0], [2, 0, 1], [2, 1, 2], [2, 2, 3], [2, 3, 4], [2, 4, 5], [2, 4, 6],
  ] as const;
  const chosen = new Set(['0,0,1', '1,1,2', '2,2,3']);
  const curve = (level: number, from: number, to: number, t: number): [number, number, number] => {
    const [ax, ay] = levels[level]![from]!;
    const [bx, by] = levels[level + 1]![to]!;
    const s = t * t * (3 - 2 * t);
    return [ax + (bx - ax) * t, ay + (by - ay) * s, Math.sin(t * Math.PI) * (ay - by) * 0.3];
  };
  const STEPS = 14;
  for (const [level, from, to] of branches) {
    const accent = chosen.has(`${level},${from},${to}`);
    let previous = -1;
    for (let i = 0; i <= STEPS; i++) {
      const index = b.vertex([...curve(level, from, to, i / STEPS), tone(0.9, accent)]);
      if (i > 0) b.edges.push(previous, index);
      previous = index;
    }
  }
  levels.forEach((level, l) => {
    level.forEach(([x, y], i) => {
      const accent = l === 0 || (l === 1 && i === 1) || (l === 2 && i === 2) || (l === 3 && i === 3);
      const r = l === 0 ? 0.1 : l === 3 ? 0.045 : 0.055;
      b.fill(Math.round(n * (l === 0 ? 0.06 : 0.015)), () => {
        const a = rng() * TAU, d = Math.sqrt(rng()) * r;
        return [x + Math.cos(a) * d, y + Math.sin(a) * d, jitter(rng, 0.03), tone(0.95, accent)];
      });
    });
  });
  b.fill(Math.round(n * 0.52), (i) => {
    const [level, from, to] = branches[i % branches.length]!;
    const accent = chosen.has(`${level},${from},${to}`);
    const [x, y, z] = curve(level, from, to, rng());
    const spread = accent ? 0.016 : 0.008;
    return [x + jitter(rng, spread), y + jitter(rng, spread), z, tone(accent ? 0.95 : 0.6, accent)];
  });
}

/** A flat ordered lattice. */
function grid(b: Builder, n: number, rng: Rng) {
  const cols = 15, rows = 11;
  const x = (c: number) => -1.2 + (c * 2.4) / (cols - 1);
  const y = (r: number) => -0.85 + (r * 1.7) / (rows - 1);
  const line = (ax: number, ay: number, bx: number, by: number) => {
    b.edges.push(b.vertex([ax, ay, 0, tone(0.5)]), b.vertex([bx, by, 0, tone(0.5)]));
  };
  for (let c = 0; c < cols; c++) line(x(c), y(0), x(c), y(rows - 1));
  for (let r = 0; r < rows; r++) line(x(0), y(r), x(cols - 1), y(r));
  const each = Math.floor((n * 0.86) / (cols * rows));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const accent = (c * 7 + r * 3) % 17 === 0;
      const half = accent ? 0.034 : 0.019;
      b.fill(each, () => [x(c) + jitter(rng, half), y(r) + jitter(rng, half), 0, tone(accent ? 1 : 0.85, accent)]);
    }
  }
}

/** Flowing lines. The shader adds the movement. */
function stream(b: Builder, n: number, rng: Rng) {
  const lanes = 17;
  b.fill(Math.round(n * 0.96), (i) => {
    const lane = i % lanes;
    const base = (lane / (lanes - 1)) * 2 - 1;
    const x = jitter(rng, 1.3);
    const squeeze = 0.42 + 0.34 * Math.sin(x * 2.1 + 1.9) ** 2;
    const y = base * squeeze + 0.3 * Math.sin(x * 2.3) + 0.04 * Math.sin(x * 4 + lane * 0.7);
    const accent = lane === 4 || lane === 11;
    return [x, y + jitter(rng, 0.005), base * 0.4 + 0.15 * Math.sin(x * 2 + lane), tone(accent ? 1 : 0.7, accent)];
  });
}

/** An audio waveform: vertical bars around one axis. */
function wave(b: Builder, n: number, rng: Rng) {
  const bars = WAVE_BARS;
  const heights = Array.from({ length: bars }, (_, bar) => {
    const u = (bar / (bars - 1)) * 2 - 1;
    const speech = 0.25 + 0.75 * Math.abs(Math.sin(bar * 0.55) * Math.cos(bar * 0.23 + 0.8));
    return 0.04 + 0.85 * Math.cos(u * 1.45) ** 2 * speech;
  });
  const total = heights.reduce((sum, h) => sum + h, 0);
  heights.forEach((height, bar) => {
    // points in proportion to height: all bars then have the same density
    const x = (bar / (bars - 1)) * 2.5 - 1.25;
    const accent = bar >= 18 && bar <= 25;
    b.fill(Math.floor((n * 0.96 * height) / total), () => [
      x + jitter(rng, 0.018),
      jitter(rng, height),
      jitter(rng, 0.02),
      tone(0.95, accent),
    ]);
  });
}

/** Cosine and sine of the tilt of the ring plane. The shader uses the same values. */
export const RING_TILT = [0.46, Math.sqrt(1 - 0.46 ** 2)] as const;

/** Radius and angle of the two bodies. The shader turns their centres and keeps their shape. */
export const RING_BODIES = [[0.63, 3.6], [1.11, 0.5]] as const;

/** Orbit rings in one tilted plane, with two bodies. */
function ring(b: Builder, n: number, rng: Rng) {
  const [c, s] = RING_TILT;
  const at = (r: number, a: number, lift: number, alpha: number, accent: boolean): P => {
    const v = Math.sin(a) * r;
    return [Math.cos(a) * r, v * c - lift * s, v * s + lift * c, tone(alpha, accent)];
  };
  // one radius for each band of width 0.25: the shader turns each band at its own speed
  const radii = [0.38, 0.63, 0.88, 1.11];
  const STEPS = 72;
  for (const r of radii) {
    const first = b.list.length;
    for (let i = 0; i < STEPS; i++) b.vertex(at(r, (i / STEPS) * TAU, 0, 0.6, false));
    for (let i = 0; i < STEPS; i++) b.edges.push(first + i, first + ((i + 1) % STEPS));
  }
  const total = radii.reduce((sum, r) => sum + r, 0);
  for (const r of radii) {
    b.fill(Math.round((n * 0.62 * r) / total), () => {
      const a = rng() * TAU;
      return at(r + jitter(rng, 0.012), a, jitter(rng, 0.01), 0.35 + 0.65 * ((1 + Math.cos(a + r * 5)) / 2) ** 2, false);
    });
  }
  // a sphere in the middle
  b.fill(Math.round(n * 0.14), () => {
    const u = jitter(rng, 1), a = rng() * TAU, k = Math.sqrt(1 - u * u) * 0.17;
    return [Math.cos(a) * k, u * 0.17, Math.sin(a) * k, tone(0.85)];
  });
  for (const [r, a] of RING_BODIES) {
    const [x, y, z] = at(r, a, 0, 1, true);
    b.fill(Math.round(n * 0.05), () => {
      const u = jitter(rng, 1), t = rng() * TAU, k = Math.sqrt(1 - u * u) * 0.075;
      return [x + Math.cos(t) * k, y + u * 0.075, z + Math.sin(t) * k * 0.3, tone(1, true)];
    });
  }
}

const generators = { scatter, mark, graph, stack, paths, grid, stream, wave, ring };

/**
 * Sorts points from left to right in coarse columns, then bottom to top.
 * Point i then has a similar place in each formation, so a morph does not collapse into a blob.
 */
function sortSpatial({ points, edges }: Shape): Shape {
  const count = points.length / 4;
  const key = (i: number) => Math.round(points[i * 4]! * 5) * 10 + points[i * 4 + 1]!;
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => key(a) - key(b));
  const sorted = new Float32Array(points.length);
  const moved = new Array<number>(count);
  order.forEach((old, now) => {
    sorted.set(points.subarray(old * 4, old * 4 + 4), now * 4);
    moved[old] = now;
  });
  return { points: sorted, edges: edges.map((i) => moved[i]!) };
}

export function generate(name: Formation, count: number, seed: number, source?: MarkSource): Shape {
  const rng = random(seed);
  const b = builder();
  b.limit = count;
  if (name === 'mark') {
    if (!source) throw new Error('mark needs a source');
    mark(b, count, rng, source);
  } else {
    generators[name](b, count, rng);
  }
  if (b.list.length > count) throw new Error(`${name}: ${count} points are not enough`);
  while (b.list.length < count) b.list.push(dust(rng));
  const points = new Float32Array(count * 4);
  b.list.forEach((p, i) => points.set(p, i * 4));
  return sortSpatial({ points, edges: b.edges });
}
