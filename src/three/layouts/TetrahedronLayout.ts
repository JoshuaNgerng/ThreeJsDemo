import * as THREE from 'three';

// Card size in world units (matches .element in the CSS).
const CARD_W = 120;
const CARD_H = 160;

// The pyramid never gets smaller than this. Its vertices sit at (+-1, +-1, +-1) * radius,
// so each edge is 2 * sqrt(2) * radius long. If the cards do not fit, the radius grows.
const MIN_RADIUS = 800;

// Uniform gap between neighbouring cards (also across the pyramid's edges).
// The layout picks the largest gap in this range that still fits every card.
const MIN_GAP = 20;
const MAX_GAP = 120;

// Angle between two faces of a regular tetrahedron (about 70.5 degrees).
const DIHEDRAL = Math.acos(1 / 3);

interface Point {
  x: number;
  y: number;
}

/**
 * Card centres that fit inside an upright equilateral triangle (flat edge at the bottom,
 * centroid at the origin), laid out as a brick pattern with a uniform gap.
 *
 * "Fit" means the whole 120 x 160 card stays inside the triangle with a margin from every
 * edge. The margin is chosen so that cards on the two faces meeting at an edge end up about
 * `gap` apart in 3D, the same as cards that are neighbours on one face.
 */
function latticePoints(side: number, gap: number): Point[] {
  const height = (side * Math.sqrt(3)) / 2;

  // Distance from the edge line to the card, in the face plane. Two cards at this distance
  // on faces meeting at DIHEDRAL are `gap` apart: gap = 2 * margin * sin(DIHEDRAL / 2).
  const margin = gap / (2 * Math.sin(DIHEDRAL / 2));

  const pitchX = CARD_W + gap;
  const pitchY = CARD_H + gap;

  const corners: Point[] = [
    { x: -side / 2, y: -height / 3 },
    { x: side / 2, y: -height / 3 },
    { x: 0, y: (2 * height) / 3 },
  ];

  // One rule per edge: nx * x + ny * y >= limit, where (nx, ny) points into the triangle.
  // `reach` is how far the card sticks out toward that edge, so the whole rectangle
  // (not just its centre) stays inside.
  const rules = corners.map((from, i) => {
    const to = corners[(i + 1) % 3];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy);

    let nx = -dy / length;
    let ny = dx / length;
    if (nx * -from.x + ny * -from.y < 0) {   // the centroid is the origin: flip if pointing outward
      nx = -nx;
      ny = -ny;
    }

    const reach = (CARD_W / 2) * Math.abs(nx) + (CARD_H / 2) * Math.abs(ny);
    return { nx, ny, limit: nx * from.x + ny * from.y + margin + reach };
  });

  const points: Point[] = [];
  const yStart = -height / 3 + margin + CARD_H / 2;   // first row sits on the flat edge
  const yEnd = (2 * height) / 3;
  const maxColumn = Math.ceil(side / pitchX) + 1;

  for (let row = 0; ; row++) {
    const y = yStart + row * pitchY;
    if (y > yEnd) break;

    for (let column = -maxColumn; column <= maxColumn; column++) {
      // every other row is shifted by half a card pitch (brick pattern), symmetric about x = 0
      const x = (column + (row % 2) / 2) * pitchX;

      if (rules.every((r) => r.nx * x + r.ny * y >= r.limit - 1e-6)) {
        points.push({ x, y });
      }
    }
  }

  return points;
}

/**
 * The lattice with the largest uniform gap (MAX_GAP down to MIN_GAP) that holds at least
 * `needed` cards on one face of a pyramid with this radius, or null if none does.
 */
function fitFace(radius: number, needed: number): Point[] | null {
  const side = 2 * Math.SQRT2 * radius;

  for (let gap = MAX_GAP; gap >= MIN_GAP; gap--) {
    const points = latticePoints(side, gap);
    if (points.length >= needed) return points;
  }

  return null;
}

export function createTetrahedronLayout(
  count: number
): THREE.Object3D[] {

  if (count <= 0) return [];

  // Faces share the cards as evenly as possible (e.g. 118 -> 30, 30, 29, 29).
  const base = Math.floor(count / 4);
  const extra = count % 4;
  const perFace = [0, 1, 2, 3].map((f) => base + (f < extra ? 1 : 0));
  const needed = Math.ceil(count / 4);

  // Find the largest uniform gap at which `needed` cards fit on a face. If even the smallest
  // allowed gap does not fit, make the pyramid bigger until it does.
  let radius = MIN_RADIUS;
  let points = fitFace(radius, needed);

  while (!points) {
    radius *= 1.05;
    points = fitFace(radius, needed);
  }

  // Keep the `needed` points closest to the face centre, so extra points
  // (when the gap is capped) are trimmed from the corners and the shape stays compact.
  const compact = [...points]
    .sort((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y))
    .slice(0, needed);

  const vertices = [
    new THREE.Vector3(1, 1, 1),
    new THREE.Vector3(-1, -1, 1),
    new THREE.Vector3(-1, 1, -1),
    new THREE.Vector3(1, -1, -1),
  ].map((v) => v.multiplyScalar(radius));

  const faces = [
    [0, 1, 2],
    [0, 3, 1],
    [0, 2, 3],
    [1, 3, 2],
  ];

  const worldUp = new THREE.Vector3(0, 1, 0);
  const targets: THREE.Object3D[] = [];

  faces.forEach((face, f) => {
    const a = vertices[face[0]];
    const b = vertices[face[1]];
    const c = vertices[face[2]];

    const centre = new THREE.Vector3().addVectors(a, b).add(c).multiplyScalar(1 / 3);

    const normal = new THREE.Vector3()
      .subVectors(b, a)
      .cross(new THREE.Vector3().subVectors(c, a))
      .normalize();
    if (normal.dot(centre) < 0) normal.negate();

    // The card's own axes on this face: right = up x normal, up = normal x right.
    // Cards stay upright (world up projected onto the face), and the lattice is laid out
    // in exactly these axes, so every card is parallel to its neighbours.
    const right = new THREE.Vector3().crossVectors(worldUp, normal).normalize();
    const up = new THREE.Vector3().crossVectors(normal, right);

    // On this tetrahedron every face has one horizontal edge in card space: either
    // at the bottom (point up) or at the top (point down). Mirror the lattice for the latter.
    const ys = [a, b, c].map((v) => new THREE.Vector3().subVectors(v, centre).dot(up)).sort((p, q) => p - q);
    const flatBottom = Math.abs(ys[1] - ys[0]) < 1e-6;
    const flatTop = Math.abs(ys[2] - ys[1]) < 1e-6;
    if (!flatBottom && !flatTop) {
      throw new Error('Tetrahedron face has no horizontal edge; the lattice assumes one.');
    }

    // reading order on this face: top to bottom, then left to right
    const placed = compact
      .slice(0, perFace[f])
      .map((p) => ({ x: p.x, y: flatTop ? -p.y : p.y }))
      .sort((p, q) => q.y - p.y || p.x - q.x);

    const rotation = new THREE.Matrix4().makeBasis(right, up, normal);

    for (const p of placed) {
      const object = new THREE.Object3D();

      object.position
        .copy(centre)
        .addScaledVector(right, p.x)
        .addScaledVector(up, p.y);

      object.quaternion.setFromRotationMatrix(rotation);

      targets.push(object);
    }
  });

  return targets;
}
