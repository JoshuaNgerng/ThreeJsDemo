
import * as THREE from 'three';

const RADIUS = 900;
const EDGE_INSET = 0.05;

export function createTetrahedronLayout(
  count: number
): THREE.Object3D[] {

  const targets: THREE.Object3D[] = [];

  const vertices = [
    new THREE.Vector3(1, 1, 1),
    new THREE.Vector3(-1, -1, 1),
    new THREE.Vector3(-1, 1, -1),
    new THREE.Vector3(1, -1, -1),
  ];

  const faces = [
    [0, 1, 2],
    [0, 3, 1],
    [0, 2, 3],
    [1, 3, 2],
  ];

  const cardsPerFace = Math.ceil(count / 4);

  // Golden ratio for low-discrepancy distribution
  const GOLDEN_RATIO = (1 + Math.sqrt(5)) / 2;

  for (const face of faces) {

    const a = vertices[face[0]].clone().multiplyScalar(RADIUS);
    const b = vertices[face[1]].clone().multiplyScalar(RADIUS);
    const c = vertices[face[2]].clone().multiplyScalar(RADIUS);

    const center = new THREE.Vector3()
      .addVectors(a, b)
      .add(c)
      .multiplyScalar(1 / 3);

    const normal = new THREE.Vector3()
      .subVectors(b, a)
      .cross(new THREE.Vector3().subVectors(c, a))
      .normalize();

    if (normal.dot(center) < 0) {
      normal.negate();
    }

    for (let i = 0; i < cardsPerFace; i++) {

      if (targets.length >= count) break;

      // Uniform triangle sampling
      const r1 = (i + 0.5) / cardsPerFace;
      const r2 = (i * GOLDEN_RATIO) % 1;

      const sqrtR1 = Math.sqrt(r1);

      let wa = 1 - sqrtR1;
      let wb = sqrtR1 * (1 - r2);
      let wc = sqrtR1 * r2;

      // Pull positions away from triangle edges
      const inset = EDGE_INSET;

      wa = inset + wa * (1 - 3 * inset);
      wb = inset + wb * (1 - 3 * inset);
      wc = inset + wc * (1 - 3 * inset);

      const position = new THREE.Vector3()
        .copy(a)
        .multiplyScalar(wa)
        .addScaledVector(b, wb)
        .addScaledVector(c, wc);

      const object = new THREE.Object3D();

      object.position.copy(position);

      // Orient card perpendicular to face
      object.lookAt(
        position.clone().add(normal)
      );

      targets.push(object);
    }
  }

  return targets;
}
