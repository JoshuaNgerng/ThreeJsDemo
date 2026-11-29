import * as THREE from 'three';

const RADIUS = 1000;
const EDGE_INSET = 0.08;

export function createTetrahedronLayout(
  count: number
): THREE.Object3D[] {

  const targets: THREE.Object3D[] = [];

  // Four vertices of a regular tetrahedron
  const vertices = [
    new THREE.Vector3(1, 1, 1),
    new THREE.Vector3(-1, -1, 1),
    new THREE.Vector3(-1, 1, -1),
    new THREE.Vector3(1, -1, -1),
  ];

  // Four triangular faces
  const faces = [
    [0, 1, 2],
    [0, 3, 1],
    [0, 2, 3],
    [1, 3, 2],
  ];

  const cardsPerFace = Math.ceil(count / 4);

  // Determine number of rows needed
  const rows = Math.ceil(
    (Math.sqrt(8 * cardsPerFace + 1) - 1) / 2
  );

  for (const face of faces) {

    const a = vertices[face[0]].clone().multiplyScalar(RADIUS);
    const b = vertices[face[1]].clone().multiplyScalar(RADIUS);
    const c = vertices[face[2]].clone().multiplyScalar(RADIUS);

    // Face centre
    const center = new THREE.Vector3()
      .addVectors(a, b)
      .add(c)
      .multiplyScalar(1 / 3);

    // Face outward normal
    const normal = new THREE.Vector3()
      .subVectors(b, a)
      .cross(new THREE.Vector3().subVectors(c, a))
      .normalize();

    // Ensure normal points outward
    if (normal.dot(center) < 0) {
      normal.negate();
    }

    let placed = 0;

    for (let row = 0; row < rows; row++) {

      const cardsInRow = row + 1;

      for (let col = 0; col < cardsInRow; col++) {

        if (placed >= cardsPerFace || targets.length >= count) {
          break;
        }

        // Position within the flat triangular face
        const u = (row + 1) / rows;
        const v = row === 0 ? 0 : (col / row) * u;

        const inset = EDGE_INSET;
        // Keep cards away from all three edges
        const wa = inset + (1 - 3 * inset) * (1 - u);
        const wb = inset + (1 - 3 * inset) * (u - v);
        const wc = inset + (1 - 3 * inset) * v;

        const position = new THREE.Vector3()
          .copy(a)
          .multiplyScalar(wa)
          .addScaledVector(b, wb)
          .addScaledVector(c, wc);

        const object = new THREE.Object3D();

        object.position.copy(position);

        // Face outward, perpendicular to the triangular face
        object.up.set(0, 1, 0);
        object.lookAt(position.clone().add(normal));

        targets.push(object);

        placed++;
      }
    }
  }

  return targets;
}