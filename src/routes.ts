import { landY } from './land';
import { mix, smooth } from './shared';

export type Point = { x: number; z: number };

export const stops: Record<string, Point> = {
  center:  { x: -.42, z: .05 },
  mill:    { x: -4.78, z: -1.62 },
  arch:    { x: 1.65, z: -4.75 },
  flowers: { x: -.56, z: 4.52 },
  west:    { x: -6.48, z: .30 },
  bank:    { x: 5.58, z: 1.15 },
  bridge:  { x: 7.82, z: -.60 },
  farBank: { x: 9.86, z: -1.11 },
  meadow:  { x: 2.46, z: 2.77 },
};

// The bridge boards are tangent to a parabola. Blend their ends into the
// actual bank heights, rather than letting a foot drop between planks.
export function walkHeight(x: number, z: number): number {
  const ground = landY(x, z);
  const u = x - stops.bridge.x, side = Math.abs(z - stops.bridge.z);
  if (Math.abs(u) < 1.92 && side < .69) {
    const deck = .4025 - .102 * u * u;
    const weight = smooth(1.92, 1.62, Math.abs(u)) * smooth(.69, .39, side);
    return mix(ground, Math.max(deck, ground), weight);
  }
  // Follow the sun medallion and the average tops of each run of pavers.
  // The gradients cross the gaps between blocks, avoiding rapid foot jitter.
  const r = Math.hypot(x + .42, z - .05);
  const disk = .032 * smooth(1.82, 1.54, r) + .032 * smooth(1.57, 1.37, r)
    + .009 * smooth(.63, .34, r);
  const ring = .048 * smooth(.35, .14, Math.abs(r - 2.19));
  const avenue = .039 * smooth(.68, .25, Math.abs(z - .30 * Math.sin(.65 * x) - .08))
    * smooth(2.35, 2.85, Math.abs(x + .42)) * smooth(5.89, 5.56, x);
  const archPath = .045 * smooth(.81, .49, Math.abs(x - 1.05 + .13 * z))
    * smooth(-1.85, -2.22, z) * smooth(-5.3, -5, z);
  const millPath = .05 * smooth(.67, .28, Math.abs(z + .47 - .699 * (x + 2.01)))
    * smooth(-1.67, -2.0, x) * smooth(-5.45, -5, x);
  return ground + Math.max(disk, ring, avenue, archPath, millPath);
}

// Convex patches for the actor centre, already inset for body clearance.
// In order: gate opening, upper garden, lawn, bridge, exit and east landing.
type Vertex = [number, number];
const patches: Vertex[][] = [
  [[1.03,-5.43],[2.25,-5.43],[2.25,-3.47],[1.03,-3.47]],
  [[-3.6,-1.7],[-2.04,-3.77],[2.47,-3.70],[4.22,-2.96],[4.94,-1.76]],
  [[-7.09,-.85],[-3.2,-2.29],[4.72,-2.08],[5.82,-.99],[5.82,.46],
    [5.5,1.58],[4.2,3.92],[2.31,4.95],[-.78,5.36],[-2.44,4.76],
    [-4.6,3.61],[-6.5,2.18],[-7.29,.40]],
  [[5.47,-.86],[8.52,-.86],[8.52,-.55],[8.05,-.36],[5.47,-.36]],
  [[8.39,-.86],[9.53,-.874],[9.53,-.842],[8.39,-.60]],
  [[9.49,-.855],[9.95,-1.21],[9.95,-1.104],[9.49,-.829]],
];
const joins: Point[] = [
  { x: 1.65, z: -3.58 },
  { x: 1.35, z: -1.95 },
  { x: 5.67, z: -.60 },
  { x: 8.44, z: -.74 },
  { x: 9.51, z: -.858 },
];
const epsilon = 1e-8;

function patchAt(x: number, z: number): number {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return -1;
  return patches.findIndex(poly => poly.every(([ax,az], i) => {
    const [bx,bz] = poly[(i + 1) % poly.length];
    return (bx-ax)*(z-az) - (bz-az)*(x-ax) >= -epsilon;
  }));
}

export function canStand(x: number, z: number): boolean {
  return patchAt(x, z) !== -1;
}

// Clip the segment against each patch. Covering the full parameter interval
// proves that a shortcut cannot cut across the riverbank or a railing.
function clear(a: Point, b: Point): boolean {
  const intervals: [number,number][] = [];
  for (const poly of patches) {
    let lo = 0, hi = 1;
    for (let i = 0; i < poly.length; i++) {
      const [x,z] = poly[i], [x1,z1] = poly[(i + 1) % poly.length];
      const nx = z-z1, nz = x1-x;
      const d = nx*(a.x-x) + nz*(a.z-z);
      const v = nx*(b.x-a.x) + nz*(b.z-a.z);
      if (Math.abs(v) < epsilon) {
        if (d < -epsilon) { hi = -1; break; }
      } else if (v > 0) lo = Math.max(lo, -d/v);
      else hi = Math.min(hi, -d/v);
      if (lo > hi) break;
    }
    if (lo <= hi) intervals.push([lo,hi]);
  }
  intervals.sort((p,q) => p[0] - q[0]);
  let end = 0;
  for (const [lo,hi] of intervals) {
    if (lo > end + epsilon) return false;
    end = Math.max(end, hi);
    if (end >= 1 - epsilon) return true;
  }
  return false;
}

export function findRoute(a: Point, b: Point): Point[] {
  const start = patchAt(a.x, a.z), finish = patchAt(b.x, b.z);
  if (start < 0 || finish < 0 || Math.hypot(b.x-a.x, b.z-a.z) < epsilon) return [];
  if (start === finish || clear(a, b)) return [{ ...b }];
  const path = joins.slice(Math.min(start,finish), Math.max(start,finish));
  if (start > finish) path.reverse();
  path.push(b);
  const route: Point[] = [];
  let from = a;
  for (let i = 0; i < path.length; ++i) {
    let j = path.length - 1;
    while (j > i && !clear(from, path[j])) --j;
    from = path[j];
    route.push({ ...from });
    i = j;
  }
  return route;
}
