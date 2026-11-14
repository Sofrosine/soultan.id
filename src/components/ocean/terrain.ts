import * as THREE from 'three';

/** Deterministic random (mulberry32) so the reef looks the same on every visit. */
export function rng(seed: number) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const smooth = THREE.MathUtils.smoothstep;

/** The reef shelf sits at -14 and drops off at x ≈ 90 into the deep. */
export const SHELF = { x0: -25, x1: 92, y: -14, edge: 90 };
export const WALL_X = 90;
export const ABYSS_Y = -140;

export function shelfHeight(x: number, z: number) {
    const dunes = 0.6 * Math.sin(x * 0.15) * Math.cos(z * 0.12) + 0.35 * Math.sin(x * 0.4 + z * 0.3);
    const mounds = 1.4 * Math.max(0, Math.sin(x * 0.07 + 1.3) * Math.sin(z * 0.09 + 0.4));
    return SHELF.y + dunes + mounds - smooth(x, SHELF.edge - 12, SHELF.edge) * 12;
}

export function wallOffset(y: number, z: number) {
    return 2.5 * Math.sin(y * 0.21 + z * 0.13) + 1.5 * Math.sin(z * 0.37 - y * 0.11) + Math.sin(y * 0.9 + z * 0.7);
}

export function abyssHeight(x: number, z: number) {
    return ABYSS_Y + 1.2 * Math.sin(x * 0.08) * Math.cos(z * 0.06) + 0.5 * Math.sin(x * 0.3 - z * 0.2);
}

/** Horizontal plane whose vertices follow height(x, z). */
export function terrainGeometry(
    [x0, x1]: [number, number],
    [z0, z1]: [number, number],
    segments: [number, number],
    height: (x: number, z: number) => number,
) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, ...segments);
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
}

/** Cliff face at x ≈ WALL_X, facing +X, from just under the shelf down to the abyss floor. */
export function wallGeometry() {
    const top = -25, bottom = ABYSS_Y - 10, width = 260;
    const g = new THREE.PlaneGeometry(width, top - bottom, 130, 70);
    g.rotateY(Math.PI / 2);
    g.translate(WALL_X, (top + bottom) / 2, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, WALL_X + wallOffset(p.getY(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
}

/** Low-poly boulder: an icosphere pushed in and out, flat-shaded because its faces don't share vertices. */
export function rockGeometry() {
    const g = new THREE.IcosahedronGeometry(1, 2);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        v.multiplyScalar(1 + 0.18 * Math.sin(v.x * 3.1 + v.y * 2.3) + 0.12 * Math.sin(v.z * 4.7 - v.x * 1.9));
        p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
}
