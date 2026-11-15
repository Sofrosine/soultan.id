import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './terrain';

const UP = new THREE.Vector3(0, 1, 0);

/** InstancedMesh from a list of matrices. Not frustum-culled: the shaders move instances away from where three thinks they are. */
export function instanced(geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[]) {
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.frustumCulled = false;
    return mesh;
}

/** Paint a vertex color gradient from `base` (y = 0) to `tip` (y = height). */
function gradient(g: THREE.BufferGeometry, base: string, tip: string, height: number) {
    const p = g.attributes.position;
    const a = new THREE.Color(base);
    const b = new THREE.Color(tip);
    const c = new THREE.Color();
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
        c.copy(a).lerp(b, THREE.MathUtils.clamp(p.getY(i) / height, 0, 1)).toArray(colors, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
}

/** Staghorn coral: tapered branches that fork 2-3 ways, four levels deep, with rounded tips. */
export function staghornGeometry(seed: number) {
    const r = rng(seed);
    const parts: THREE.BufferGeometry[] = [];
    const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, radius: number, depth: number) => {
        const to = from.clone().addScaledVector(dir, len);
        const seg = new THREE.CylinderGeometry(radius * 0.72, radius, len, 6, 1, true);
        seg.translate(0, len / 2, 0);
        seg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir));
        seg.translate(from.x, from.y, from.z);
        parts.push(seg);
        if (depth === 0) {
            parts.push(new THREE.IcosahedronGeometry(radius * 0.8, 1).translate(to.x, to.y, to.z));
            return;
        }
        const n = 2 + Math.floor(r() * 2);
        for (let i = 0; i < n; i++) {
            const tilt = 0.35 + r() * 0.45;
            const spin = (i / n) * Math.PI * 2 + r();
            const child = new THREE.Vector3(Math.sin(tilt) * Math.cos(spin), Math.cos(tilt), Math.sin(tilt) * Math.sin(spin));
            child.lerp(dir, 0.35).normalize();
            grow(to, child, len * (0.7 + r() * 0.15), radius * 0.72, depth - 1);
        }
    };
    grow(new THREE.Vector3(), UP.clone(), 0.7, 0.16, 4);
    const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
    g.computeVertexNormals();
    return gradient(g, '#e8705a', '#ffd6c8', 2.5);
}

/** Table coral: a short stem under a wide, slightly wavy plate. */
export function tableCoralGeometry() {
    const profile = [
        [0.0, 0], [0.18, 0], [0.14, 0.45], [0.22, 0.62], [0.9, 0.72], [1.45, 0.78], [1.6, 0.7],
        [1.55, 0.82], [1.0, 0.9], [0.4, 0.95], [0.0, 0.96],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(profile, 36);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i);
        const rad = Math.hypot(x, z);
        if (rad < 0.8) continue;
        const a = Math.atan2(z, x);
        const k = 1 + 0.07 * Math.sin(a * 5) + 0.04 * Math.sin(a * 11 + 1);
        p.setXYZ(i, x * k, p.getY(i) + 0.05 * Math.sin(a * 7), z * k);
    }
    g.computeVertexNormals();
    return gradient(g, '#7a5a2e', '#ffffff', 0.95);
}

/** Jellyfish bell: an open dome with a little flare at the rim. */
export function jellyBellGeometry() {
    const profile: THREE.Vector2[] = [];
    for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * (Math.PI / 2);
        profile.push(new THREE.Vector2(Math.sin(a) * (1 + 0.12 * (i / 12) ** 4), Math.cos(a) * 0.85));
    }
    return new THREE.LatheGeometry(profile.reverse(), 32);
}

/** Tentacles (around the rim) and oral arms (near the center) as line strips; aT runs 0 at the bell to 1 at the tip. */
export function jellyTentacleGeometry(seed: number) {
    const r = rng(seed);
    const pos: number[] = [];
    const t: number[] = [];
    const strand = (x: number, z: number, length: number, steps: number) => {
        for (let i = 0; i < steps; i++) {
            for (const k of [i, i + 1]) {
                pos.push(x, -(k / steps) * length, z);
                t.push(k / steps);
            }
        }
    };
    for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        strand(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 3.5 + r() * 2, 20);
    }
    for (let i = 0; i < 10; i++) {
        const a = r() * Math.PI * 2;
        strand(Math.cos(a) * 0.25 * r(), Math.sin(a) * 0.25 * r(), 1.6 + r() * 1.2, 12);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1));
    return g;
}

/** Glass bottle lying along X: body, shoulder, neck and lip. */
export function bottleGeometry() {
    const profile = [
        [0, -1.1], [0.42, -1.1], [0.46, -1.0], [0.46, 0.35], [0.4, 0.55], [0.2, 0.75], [0.15, 0.85],
        [0.15, 1.15], [0.19, 1.18], [0.19, 1.26], [0.14, 1.28],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(profile, 32).rotateZ(-Math.PI / 2);
}

/** Flat creature body cut from a top-view sprite: lies in XZ, head toward +Z. */
export function creaturePlane(width: number, aspect: number, segments: number) {
    return new THREE.PlaneGeometry(width, width / aspect, segments, Math.round(segments / aspect))
        .rotateX(-Math.PI / 2)
        .rotateY(Math.PI);
}

/** Dome over an ellipse of a top-view sprite, UV-mapped straight down so it shows the same pixels. */
export function shellGeometry(
    width: number,
    aspect: number,
    { cx, cy, rx, ry, height }: { cx: number; cy: number; rx: number; ry: number; height: number },
) {
    const depth = width / aspect;
    const g = new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    g.scale(rx * width, height, ry * depth);
    // Plane space after creaturePlane(): x = (0.5 - u) * width, z = (v - 0.5) * depth (rotated so the head faces +Z).
    g.translate((0.5 - cx) * width, 0, (cy - 0.5) * depth);
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - p.getX(i) / width, 0.5 + p.getZ(i) / depth);
    return g;
}

/** Half of a giant clam: a shallow ribbed bowl opening up (+Y), hinge at -Z, radius 1. */
export function clamValveGeometry() {
    const g = new THREE.SphereGeometry(1, 48, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const z = p.getZ(i);
        // Wavy ribs fanning out from the hinge, deepest at the rim.
        const rib = 1 + 0.08 * Math.cos(Math.atan2(x, z + 1) * 22) * Math.hypot(x, z);
        p.setXYZ(i, x * rib, p.getY(i) * 0.4, z * rib);
    }
    g.translate(0, 0, 1); // hinge at the origin
    g.computeVertexNormals();
    return g;
}

/** An old admiralty anchor, ring at the top, about 4 tall. */
export function anchorGeometry() {
    const shank = new THREE.CylinderGeometry(0.13, 0.13, 3.4, 10);
    const ring = new THREE.TorusGeometry(0.34, 0.08, 8, 20).translate(0, 2.0, 0);
    const stock = new THREE.CylinderGeometry(0.09, 0.09, 2, 8).rotateX(Math.PI / 2).translate(0, 1.4, 0);
    const arms = new THREE.TorusGeometry(1.15, 0.12, 8, 24, Math.PI).rotateZ(Math.PI).translate(0, -0.55, 0);
    const fluke = (side: number) =>
        new THREE.ConeGeometry(0.3, 0.7, 4).rotateZ(-side * 0.5).translate(side * 1.2, -0.3, 0);
    return mergeGeometries([shank, ring, stock, arms, fluke(1), fluke(-1)]);
}
