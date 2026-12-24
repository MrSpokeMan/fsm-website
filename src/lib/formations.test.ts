import { describe, expect, it } from 'vitest';
import { generate, type Formation, type MarkSource } from './formations';

const rect = (x: number, y: number, w: number, h: number) => (px: number, py: number) =>
  px >= x && px <= x + w && py >= y && py <= y + h;

// F (two bars), S over it, M. SVG coordinates, y down.
const inF = (x: number, y: number) => rect(0, 0, 10, 60)(x, y) || rect(10, 0, 20, 10)(x, y);
const inS = rect(20, 5, 20, 50);
const inM = rect(50, 0, 30, 60);
const source: MarkSource = {
  box: { x: -10, y: -10, width: 110, height: 90 },
  letters: [
    { accent: false, inside: inF },
    { accent: true, inside: inS },
    { accent: false, inside: inM },
  ],
};

const all: Formation[] = ['scatter', 'mark', 'graph', 'stack', 'paths', 'grid', 'stream', 'wave', 'ring'];

describe.each([6500, 15000])('%i points', (count) => {
  it.each(all)('%s: count, finite numbers, bounds, edges', (name) => {
    const { points, edges } = generate(name, count, 1, source);
    expect(points.length).toBe(count * 4);
    expect(points.every(Number.isFinite)).toBe(true);
    for (let i = 0; i < points.length; i += 4) {
      expect(Math.abs(points[i]!)).toBeLessThanOrEqual(1.3);
      expect(Math.abs(points[i + 1]!)).toBeLessThanOrEqual(1);
      expect(Math.abs(points[i + 2]!)).toBeLessThanOrEqual(1);
      expect(Math.abs(points[i + 3]!)).toBeGreaterThan(0);
      expect(Math.abs(points[i + 3]!)).toBeLessThanOrEqual(1);
    }
    expect(edges.length % 2).toBe(0);
    expect(edges.every((e) => Number.isInteger(e) && e >= 0 && e < count)).toBe(true);
  });
});

it('gives the same points for the same seed', () => {
  expect(generate('graph', 6500, 7)).toEqual(generate('graph', 6500, 7));
  expect(generate('graph', 6500, 7)).not.toEqual(generate('graph', 6500, 8));
});

it('puts each mark point inside its letter, with uniform area cover', () => {
  const { points } = generate('mark', 8000, 1, source);
  // The filled bounds are x 0..80, y 0..60; they are centred and scaled to fit 2.4 x 1.7.
  const scale = Math.min(2.4 / 80, 1.7 / 60);
  let s = 0;
  let m = 0;
  for (let i = 0; i < points.length; i += 4) {
    const x = points[i]! / scale + 40;
    const y = 30 - points[i + 1]! / scale;
    const near = (inside: typeof inS) =>
      [-0.2, 0.2].some((dx) => [-0.2, 0.2].some((dy) => inside(x + dx, y + dy)));
    const accent = points[i + 3]! < 0;
    expect(accent ? near(inS) : near(inF) || near(inM)).toBe(true);
    if (accent) s++;
    if (x > 49) m++;
  }
  // areas: F without S 700, S 1000, M 1800 -> total 3500
  expect(s / 8000).toBeCloseTo(1000 / 3500, 1);
  expect(m / 8000).toBeCloseTo(1800 / 3500, 1);
});

it('rejects an empty mark', () => {
  const empty = { box: source.box, letters: [{ accent: false, inside: () => false }] };
  expect(() => generate('mark', 100, 1, empty)).toThrow();
});
