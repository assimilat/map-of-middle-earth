import type { ProxyKit } from '../kit/ProxyKit.ts';
import type { V2 } from '../types.ts';
import { defineLandmark } from '../types.ts';
import { brokenTower, brokenWall, ruinCorner, ruinHall } from '../osgiliath/ruins.ts';

/**
 * Annúminas, the Tower of the West (full preset; LotR App. A I.iii, "the Númenorean Kings"; The Silmarillion,
 * "Of the Rings of Power and the Third Age"; Unfinished Tales, "The Palantíri"): Elendil's first city in the
 * North, built on the shore of Lake Evendim (Nenuial) where the Baranduin flows out of it, seat of the kings
 * of Arnor and of the chief palantír of the North. When the realm dwindled the kings removed to Fornost and
 * Annúminas fell into decay and was deserted; by the War of the Ring it is a ruin by the lake (rebuilt only
 * in the Fourth Age). Its plan is not described: the ruin follows the real lakeside and riverside ruins of
 * the north-west — a walled town on a low headland, a great round tower over the water, roofless halls,
 * the quay wall along the shore, all broken and grown over with trees.
 *
 * Local frame: x east, z south (heading 0), km round the display point (a low rise on the headland); heights
 * rel. the ground there. Lake Evendim lies to the west and north-west (its surface ≈ 0.62 below the origin),
 * the Baranduin leaves it to the north and runs east past the headland's north foot. No stamps: the headland
 * is the bake's own. Kit: the broken Tower of the West at the point, the town wall, the quay along the lake
 * shore, roofless halls and corners, the overgrowth.
 */

const STONE = [0xa8a294, 0xb2ac9d, 0x9d978a, 0xaea798];
const DARK = 0x8a8478;

/** the town wall round the headland (closed ring, local), the Tower of the West at its north-west point */
const WALL: V2[] = [
  [-1.05, -1.2],
  [-0.2, -1.4],
  [0.75, -1.25],
  [1.45, -0.6],
  [1.5, 0.35],
  [0.85, 0.95],
  [-0.25, 1.0],
  [-1.15, 0.45],
  [-1.45, -0.45],
];
const TOWER: V2 = [-1.25, -1.05];

function buildAnnuminas(k: ProxyKit): void {
  // ---- the Tower of the West: a great round tower snapped off high, a lesser tower beside it
  brokenTower(k, TOWER, 0.16, 0.85, 16, STONE[1], 2);
  brokenTower(k, [-0.75, -1.45], 0.08, 0.36, 12, STONE[3], 1);

  // ---- the town wall: broken stretches, two quite gone; round towers at the corners
  for (let i = 0; i < WALL.length; i++) {
    if (i === 3 || i === 6) continue;
    brokenWall(k, WALL[i], WALL[(i + 1) % WALL.length], 0.18, 0.05, i % 2 ? 0.2 : 0.4, 30 + i, STONE[i % 4], 0, 0);
  }
  WALL.forEach((p, i) => {
    if (i === 0 || i % 2 === 1) return;
    brokenTower(k, p, 0.07, 0.22 + 0.12 * k.r(), 8, STONE[(i + 2) % 4], 1);
  });

  // ---- the quay along the lake shore below the tower, and the river wall on the north foot
  brokenWall(k, [-2.35, -0.75], [-1.6, -1.55], 0.09, 0.06, 0.5, 60, DARK, 0, 0);
  brokenWall(k, [-1.5, -1.75], [-0.6, -2.0], 0.08, 0.06, 0.5, 61, DARK, 0, 0);

  // ---- the kings' hall on the crown and lesser halls, corners and stumps across the town
  ruinHall(k, [0.15, -0.15], 12, 0.42, 0.2, 0.24, 700, STONE[1]);
  const halls: [number, number, number, number, number, number][] = [
    [-0.55, -0.55, 30, 0.26, 0.13, 0.16],
    [0.85, -0.65, -20, 0.28, 0.14, 0.15],
    [-0.6, 0.45, 5, 0.24, 0.12, 0.13],
    [0.75, 0.4, 40, 0.26, 0.13, 0.14],
    [0.15, 0.65, 0, 0.22, 0.12, 0.12],
  ];
  halls.forEach(([x, z, yaw, w, d, h], i) => ruinHall(k, [x, z], yaw, w, d, h, 720 + 19 * i, STONE[(i + 2) % 4]));
  for (const [x, z, yaw, i] of [
    [-0.95, -0.1, 70, 0],
    [1.15, -0.15, 200, 1],
    [-0.1, -0.95, 120, 2],
  ] as [number, number, number, number][])
    ruinCorner(k, [x, z], yaw, 0.18, 0.12, 0.11, 780 + 7 * i, STONE[i]);

  // ---- overgrowth: birches and oaks in the ruins, willows and alders along the shore
  k.scatter({ polygon: WALL }, 22, (i, x, z) => {
    k.tree(i % 3 === 0 ? 'poplar' : 'oak', x, z, { crownKm: 0.04 + 0.03 * k.r() });
  }, { minSpacing: 0.22, avoid: [{ at: [0.15, -0.15], r: 0.32 }, { at: TOWER, r: 0.3 }] });
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const x = -2.6 + t * 1.9 + (k.r() - 0.5) * 0.2;
    const z = -0.45 - t * 1.6 + (k.r() - 0.5) * 0.2;
    k.tree('willow', x, z, { crownKm: 0.045 + 0.02 * k.r() });
  }
}

export default defineLandmark({
  id: 'annuminas',
  placeId: 'annuminas',
  tier: 'B',
  content: 'v2',
  lodPx: [60, 16],
  vegetationExclusion: 1.9,
  proxy: buildAnnuminas,
  annotation: {
    title: 'Annúminas',
    subtitle: 'the Tower of the West',
    blurb: 'Elendil’s city on the shore of Lake Evendim, first seat of the kings of Arnor — deserted and fallen into ruin.',
  },
  bookmarks: [
    {
      id: 'annuminas-close',
      distanceKm: 18,
      elevationDeg: 8,
      azimuthDeg: 285,
      fov: 11,
      lift: 0.2,
      aimKm: [-0.2, 0.2],
      tod: 16.0,
      note: 'hero (mid, 18 km, long lens): from the west-north-west across Lake Evendim in the late afternoon — the broken Tower of the West over the quay at the water, the broken town wall and its towers round the headland, the roofless halls grown over with trees',
    },
  ],
});
