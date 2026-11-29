
import * as THREE from 'three';

const RADIUS = 1100;
const MIN_DISTANCE = 210;
const EDGE_INSET = 0.12;
const MAX_ATTEMPTS = 100000;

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

  for (const face of faces) {

    const a = vertices[face[0]].clone().multiplyScalar(RADIUS);
    const b = vertices[face[1]].clone().multiplyScalar(RADIUS);
    const c = vertices[face[2]].clone().multiplyScalar(RADIUS);

    const normal = new THREE.Vector3()
      .subVectors(b, a)
      .cross(new THREE.Vector3().subVectors(c, a))
      .normalize();

    const center = new THREE.Vector3()
      .addVectors(a, b)
      .add(c)
      .multiplyScalar(1 / 3);

    if (normal.dot(center) < 0) {
      normal.negate();
    }

    // Create a 2D coordinate system for this face
    const axisX = new THREE.Vector3()
      .subVectors(b, a)
      .normalize();

    const axisY = new THREE.Vector3()
      .crossVectors(normal, axisX)
      .normalize();

    // Convert triangle vertices into 2D coordinates
    const to2D = (point: THREE.Vector3) => {
      const relative = point.clone().sub(a);

      return new THREE.Vector2(
        relative.dot(axisX),
        relative.dot(axisY)
      );
    };

    const A = new THREE.Vector2(0, 0);
    const B = to2D(b);
    const C = to2D(c);

    // Inset triangle
    const inset = EDGE_INSET;

    const innerA = new THREE.Vector2()
      .addScaledVector(A, 1 - 2 * inset)
      .addScaledVector(B, inset)
      .addScaledVector(C, inset);

    const innerB = new THREE.Vector2()
      .addScaledVector(A, inset)
      .addScaledVector(B, 1 - 2 * inset)
      .addScaledVector(C, inset);

    const innerC = new THREE.Vector2()
      .addScaledVector(A, inset)
      .addScaledVector(B, inset)
      .addScaledVector(C, 1 - 2 * inset);

    const points: THREE.Vector2[] = [];

    // Point inside triangle test
    const isInside = (p: THREE.Vector2) => {

      const v0 = new THREE.Vector2().subVectors(innerC, innerA);
      const v1 = new THREE.Vector2().subVectors(innerB, innerA);
      const v2 = new THREE.Vector2().subVectors(p, innerA);

      const dot00 = v0.dot(v0);
      const dot01 = v0.dot(v1);
      const dot02 = v0.dot(v2);
      const dot11 = v1.dot(v1);
      const dot12 = v1.dot(v2);

      const invDenom = 1 / (dot00 * dot11 - dot01 * dot01);

      const u = (dot11 * dot02 - dot01 * dot12) * invDenom;
      const v = (dot00 * dot12 - dot01 * dot02) * invDenom;

      return u >= 0 && v >= 0 && u + v <= 1;
    };

    // Poisson-disk rejection sampling
    let attempts = 0;

    while (
      points.length < cardsPerFace &&
      attempts < MAX_ATTEMPTS
    ) {

      attempts++;

      // Uniform random point in triangle
      const r1 = Math.sqrt(Math.random());
      const r2 = Math.random();

      const candidate = new THREE.Vector2()
        .addScaledVector(innerA, 1 - r1)
        .addScaledVector(innerB, r1 * (1 - r2))
        .addScaledVector(innerC, r1 * r2);

      if (!isInside(candidate)) continue;

      // Check minimum distance
      const valid = points.every(
        point => point.distanceTo(candidate) >= MIN_DISTANCE
      );

      if (valid) {
        points.push(candidate);
      }
    }

    // Convert accepted points into Three.js objects
    for (const point of points) {

      if (targets.length >= count) break;

      const position = a.clone()
        .addScaledVector(axisX, point.x)
        .addScaledVector(axisY, point.y);

      const object = new THREE.Object3D();

      object.position.copy(position);

      object.lookAt(
        position.clone().add(normal)
      );

      targets.push(object);
    }
  }

  return targets;
}
