import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';
import { decal } from '../hobbiton/parts.ts';
import { brokenTower, brokenWall, ruinHall } from '../osgiliath/ruins.ts';

/**
 * Fornost Erain, Norbury of the Kings (full preset; LotR App. A I.iii–iv, Prologue, VI.7): the hill-city of
 * the kings of Arthedain at the southern end of the North Downs, where the Greenway ends. Taken by the
 * Witch-king in 1974 and never resettled — by the end of the Third Age the hobbits call its ruins
 * Deadmen's Dike. Nothing of its plan is described, so the ruin follows real hill-cities and hill-forts of
 * the north (an outer earthen dike round the hill, a stone town wall with round towers, a walled citadel on
 * the crown, cf. Old Sarum / Tintagel / the Roman forts of the Wall): all broken, grass-grown and empty.
 *
 * Local frame: x east, z south (heading 0), km round the display point (the hill's crown); heights rel. the
 * ground there. The North Downs rise behind to the north-west, the plain falls away 3 km to the south and
 * east; the Greenway climbs from the south to the gate. Stamps: the city hill (a broad rounded raise) and
 * its levelled crown. Kit: the dike, the town wall (broken stretches and round towers), the gate towers,
 * the citadel wall and its keep, roofless halls, the old road.
 */

const DEG = Math.PI / 180;
const polar = (b: number, r: number): V2 => [Math.sin(b * DEG) * r, -Math.cos(b * DEG) * r];

/** weathered grey Arnor stone, a darker tone for the citadel and the keep; the dike's turf */
const STONE = [0x8f8b81, 0x9a958a, 0x857f74, 0x938e83];
const KEEP = 0x7d786e;
const DIKE = 0x6d7c44;
const ROAD = 0x8a8068;

/** the town wall and the citadel wall: radius round the crown (with a seeded wobble), the gate bearing */
const TOWN_R = 1.05;
const CITADEL_R = 0.42;
const DIKE_R = 1.65;
const GATE = 188;

const wob = (b: number, s: number): number => 1 + 0.05 * Math.sin(b * DEG * 3 + s) + 0.03 * Math.sin(b * DEG * 5 + 2 * s);

function buildFornost(k: ProxyKit): void {
  // ---- Deadmen's Dike: the outer earthwork round the foot of the hill, broken by the road
  const dike: V2[] = [];
  for (let b = GATE + 8; b <= GATE + 352; b += 6) dike.push(polar(b, DIKE_R * wob(b, 1.3)));
  k.wallPath('foliage', dike, 0.12, 0.08, { followGround: true, step: 0.1, batter: 0.85, color: DIKE, lod: 0 });

  // ---- the town wall: broken stretches between round towers; two stretches quite gone, the gate on the south
  const N = 14;
  const towers: V2[] = [];
  for (let i = 0; i < N; i++) {
    const b0 = GATE + 9 + (i * 342) / N;
    const b1 = GATE + 9 + ((i + 1) * 342) / N;
    const a = polar(b0, TOWN_R * wob(b0, 0.4));
    const c = polar(b1, TOWN_R * wob(b1, 0.4));
    towers.push(a);
    if (i === 4 || i === 10) continue;
    brokenWall(k, a, c, 0.2, 0.05, i % 3 === 0 ? 0.15 : 0.35, 40 + i, STONE[i % STONE.length], 0, i % 3 === 1 ? 1 : 0);
  }
  towers.push(polar(GATE - 9, TOWN_R * wob(GATE - 9, 0.4)));
  towers.forEach((p, i) => {
    if (i % 2 === 1 && i !== N) return;
    const gate = i === 0 || i === N;
    brokenTower(k, p, gate ? 0.085 : 0.065, gate ? 0.42 : 0.26 + 0.12 * k.r(), 8, STONE[(i + 1) % STONE.length], 1);
  });

  // ---- the citadel on the crown: its wall, the broken keep of the kings, roofless halls
  const cit: V2[] = [];
  const NC = 9;
  for (let i = 0; i <= NC; i++) {
    const b = GATE + 20 + (i * 330) / NC;
    cit.push(polar(b, CITADEL_R * wob(b, 2.1)));
  }
  for (let i = 0; i < NC; i++) if (i !== 6) brokenWall(k, cit[i], cit[i + 1], 0.26, 0.055, 0.4, 70 + i, KEEP, 0, i % 2 ? 1 : 0);
  for (const i of [0, 3, NC]) brokenTower(k, cit[i], 0.07, 0.38, 8, KEEP, 1);
  brokenTower(k, [0.08, -0.12], 0.15, 0.72, 12, KEEP, 2);
  ruinHall(k, [-0.15, 0.13], 15, 0.32, 0.16, 0.2, 301, STONE[1]);
  // the lower town: roofless halls and the stumps of houses inside the wall
  const halls: [number, number, number, number, number][] = [
    [250, 0.72, 0.26, 0.12, 0],
    [300, 0.7, 0.22, 0.12, 1],
    [40, 0.68, 0.28, 0.13, 2],
    [95, 0.72, 0.22, 0.11, 3],
    [140, 0.7, 0.24, 0.12, 0],
    [225, 0.7, 0.2, 0.1, 2],
  ];
  halls.forEach(([b, r, w, d, c], i) => {
    const p = polar(b, r);
    ruinHall(k, p, -b + 90, w, d, 0.13 + 0.05 * k.r(), 400 + 17 * i, STONE[c]);
  });

  // ---- the Greenway climbing from the south through the dike and the gate to the citadel
  const road: V2[] = [polar(195, 2.6), polar(192, DIKE_R + 0.2), polar(GATE, TOWN_R + 0.1), polar(GATE, 0.7), polar(GATE + 15, CITADEL_R + 0.05)];
  decal(k, road, 0.06, { fam: 'foliage', color: ROAD, step: 0.12, lift: 0.004, jitter: 0.25, gaps: 0.08, grain: 0.4 });

  // ---- fallen blocks in the grass and a few thorn trees along the wall
  k.scatter({ annulus: { at: [0, 0], r0: 0.5, r1: 1.3 } }, 26, (i, x, z) => {
    k.box('weathered', 0.03 + 0.02 * k.r(), 0.018, 0.022, { at: [x, k.ground(x, z) - 0.006, z], rot: [0, k.r() * 180, (k.r() - 0.5) * 20], color: STONE[i % STONE.length], shade: 0.85, lod: 0 });
  }, { minSpacing: 0.12, avoid: [{ at: polar(GATE, 0.8), r: 0.18 }] });
  for (let i = 0; i < 9; i++) {
    const b = (i / 9) * 360 + 20 * k.r();
    const p = polar(b, (TOWN_R + 0.22) * wob(b, 0.4));
    k.tree(i % 3 ? 'oak' : 'scrub', p[0], p[1], { crownKm: 0.035 + 0.02 * k.r() });
  }
}

export default defineLandmark({
  id: 'fornost',
  placeId: 'fornost',
  tier: 'B',
  content: 'v2',
  stamps: [
    // the city hill: a broad, rounded green hill at the end of the downs, its crown levelled for the citadel
    { kind: 'raise', at: [0, 0], radius: 2.3, amount: 0.75, rough: { amp: 0.05, scaleKm: 1.6 }, surface: 'turf' },
    { kind: 'flatten', at: [0, 0], radius: 0.55, falloff: 0.4, height: 0.72, surface: 'turf' },
  ],
  lodPx: [60, 10],
  vegetationExclusion: 2.2,
  proxy: buildFornost,
  annotation: {
    title: 'Fornost',
    subtitle: 'Deadmen’s Dike',
    blurb: 'Norbury of the Kings, the hill-city of Arthedain at the end of the North Downs — a ruin since the Witch-king took it.',
  },
  bookmarks: [
    {
      id: 'fornost-close',
      distanceKm: 20,
      elevationDeg: 9,
      azimuthDeg: 200,
      fov: 12,
      lift: 0.3,
      tod: 15.8,
      note: 'hero (mid, 20 km, long lens): from the south-south-west over the plain in the afternoon — the green city hill at the end of the North Downs ringed by Deadmen’s Dike, the broken town wall and its round towers, the citadel and the snapped keep on the crown, the Greenway climbing to the gate',
    },
  ],
});
