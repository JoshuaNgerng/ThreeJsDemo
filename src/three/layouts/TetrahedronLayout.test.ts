import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createTetrahedronLayout } from './TetrahedronLayout';

const CARD_W = 120;
const CARD_H = 160;
const MIN_GAP = 20;   // keep in sync with MIN_GAP in TetrahedronLayout.ts

// Outward normals of the four faces of the tetrahedron with vertices at (+-1, +-1, +-1).
const FACE_NORMALS = [
  [-1, 1, 1],
  [1, -1, 1],
  [1, 1, -1],
  [-1, -1, -1],
].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());

interface Card {
  position: THREE.Vector3;
  right: THREE.Vector3;    // the card's own X axis (its width direction)
  up: THREE.Vector3;       // the card's own Y axis (its height direction)
  normal: THREE.Vector3;   // the direction the card faces
  face: number;            // which of the four faces it is on
}

function cardsFor(count: number): Card[] {
  return createTetrahedronLayout(count).map((o) => {
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(o.quaternion);
    const face = FACE_NORMALS.reduce(
      (best, n, i) => (n.dot(normal) > FACE_NORMALS[best].dot(normal) ? i : best),
      0,
    );
    return {
      position: o.position.clone(),
      right: new THREE.Vector3(1, 0, 0).applyQuaternion(o.quaternion),
      up: new THREE.Vector3(0, 1, 0).applyQuaternion(o.quaternion),
      normal,
      face,
    };
  });
}

/** Distance between two cards on the same face (they share axes, so rectangles line up). */
function sameFaceGap(a: Card, b: Card) {
  const d = new THREE.Vector3().subVectors(b.position, a.position);
  const dx = Math.abs(d.dot(a.right));
  const dy = Math.abs(d.dot(a.up));
  return {
    overlaps: dx < CARD_W - 1e-6 && dy < CARD_H - 1e-6,
    gap: Math.hypot(Math.max(0, dx - CARD_W), Math.max(0, dy - CARD_H)),
  };
}

/** Evenly spaced points around a card's outline, as plain numbers (fast to compare). */
function outline(card: Card, step = 10): number[][] {
  const points: number[][] = [];
  const hw = CARD_W / 2;
  const hh = CARD_H / 2;
  const at = (u: number, v: number) => [
    card.position.x + u * card.right.x + v * card.up.x,
    card.position.y + u * card.right.y + v * card.up.y,
    card.position.z + u * card.right.z + v * card.up.z,
  ];
  for (let u = -hw; u <= hw; u += step) {
    points.push(at(u, -hh), at(u, hh));
  }
  for (let v = -hh + step; v < hh; v += step) {
    points.push(at(-hw, v), at(hw, v));
  }
  return points;
}

function closestApproach(a: Card, b: Card) {
  let min = Infinity;
  for (const p of outline(a)) {
    for (const q of outline(b)) {
      min = Math.min(min, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]));
    }
  }
  return min;
}

/** Distance from the pyramid's centre to the plane each card sits on. */
function planeOffset(card: Card) {
  return FACE_NORMALS[card.face].dot(card.position);
}

describe('tetrahedron layout', () => {
  it.each([0, 1, 3, 4, 7, 50, 118, 200, 201, 400])('returns exactly one target per card (%i)', (count) => {
    expect(createTetrahedronLayout(count)).toHaveLength(count);
  });

  it('gives the same result every time (no randomness)', () => {
    const snapshot = () => createTetrahedronLayout(200).map((o) => [o.position.x, o.position.y, o.position.z]);

    expect(snapshot()).toEqual(snapshot());
  });

  it.each([7, 118, 200, 201])('shares %i cards across the four faces as evenly as possible', (count) => {
    const perFace = [0, 1, 2, 3].map((f) => cardsFor(count).filter((c) => c.face === f).length);

    expect(Math.max(...perFace) - Math.min(...perFace)).toBeLessThanOrEqual(1);
  });

  it('puts every card exactly on the surface of the pyramid', () => {
    const offsets = cardsFor(200).map(planeOffset);

    expect(Math.max(...offsets) - Math.min(...offsets)).toBeLessThan(1e-6);
  });

  it('keeps every card on or inside all four face planes', () => {
    const cards = cardsFor(200);
    const surface = planeOffset(cards[0]);

    for (const card of cards) {
      for (const n of FACE_NORMALS) {
        expect(n.dot(card.position)).toBeLessThanOrEqual(surface + 1e-6);
      }
    }
  });

  it('faces every card outward and keeps it upright', () => {
    for (const card of cardsFor(200)) {
      expect(card.normal.dot(card.position)).toBeGreaterThan(0);   // faces away from the centre
      expect(card.up.y).toBeGreaterThan(0.1);                       // not upside down
      expect(Math.abs(card.right.y)).toBeLessThan(1e-9);            // not tilted sideways
    }
  });

  it('spaces neighbours on a face by one uniform gap (200 cards)', () => {
    const cards = cardsFor(200);
    const nearest = cards.map((a) =>
      Math.min(
        ...cards.filter((b) => b !== a && b.face === a.face).map((b) => sameFaceGap(a, b).gap),
      ),
    );

    expect(Math.min(...nearest)).toBeGreaterThanOrEqual(MIN_GAP);
    expect(Math.max(...nearest) - Math.min(...nearest)).toBeLessThan(1e-6);
  });

  it.each([7, 118, 200, 201, 400])('never overlaps cards on the same face (%i cards)', (count) => {
    const cards = cardsFor(count);

    for (let i = 0; i < cards.length; i++) {
      for (let j = i + 1; j < cards.length; j++) {
        if (cards[i].face !== cards[j].face) continue;
        const { overlaps, gap } = sameFaceGap(cards[i], cards[j]);
        expect(overlaps).toBe(false);
        expect(gap).toBeGreaterThanOrEqual(MIN_GAP - 1e-6);
      }
    }
  });

  it.each([200, 400])('keeps cards on different faces apart at the edges (%i cards)', (count) => {
    const cards = cardsFor(count);
    let closest = Infinity;

    for (let i = 0; i < cards.length; i++) {
      for (let j = i + 1; j < cards.length; j++) {
        if (cards[i].face === cards[j].face) continue;
        if (cards[i].position.distanceTo(cards[j].position) > 450) continue;   // too far apart to matter
        closest = Math.min(closest, closestApproach(cards[i], cards[j]));
      }
    }

    // The outline is sampled every 10 units, so allow a little slack under MIN_GAP.
    expect(closest).toBeGreaterThanOrEqual(MIN_GAP - 5);
  });

  it('grows the pyramid when the cards do not fit', () => {
    const small = planeOffset(cardsFor(200)[0]);
    const big = planeOffset(cardsFor(1000)[0]);

    expect(big).toBeGreaterThan(small);
  });
});
