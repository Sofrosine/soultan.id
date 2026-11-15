'use client';

import { useLoader } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { instanced } from './models';
import { makeParticleMaterial, makeSpriteMaterial } from './shaders';
import { ABYSS_Y, rng, SHELF, shelfHeight } from './terrain';

type V3 = [number, number, number];

const range = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}-${i + 1}`);

const FLORA = [
    { names: range('seagrass', 6), perTex: 24, height: [1.4, 2.4], sway: 0.08 },
    { names: range('seaweed', 6), perTex: 10, height: [3, 5], sway: 0.12 },
    { names: range('seafan', 4), perTex: 7, height: [2.2, 3.6], sway: 0.03 },
];

/** Each school swims back and forth along `axis` within ±range of its center. */
const SCHOOLS: { names: string[]; count: number; center: V3; spread: V3; axis: V3; range: number; speed: number; size: number; loose?: boolean }[] = [
    { names: range('anthias', 3), count: 30, center: [28, -9, -4], spread: [8, 2, 6], axis: [0, 0, 1], range: 30, speed: 2.2, size: 0.5 },
    { names: range('anthias', 3), count: 30, center: [60, -10, 6], spread: [10, 2.5, 8], axis: [0, 0, -1], range: 32, speed: 1.8, size: 0.5 },
    { names: range('bannerfish', 3), count: 9, center: [45, -10.5, 0], spread: [20, 1.5, 10], axis: [0, 0, 1], range: 28, speed: 1, size: 0.85, loose: true },
    { names: range('silverfish', 2), count: 80, center: [112, -62, -12], spread: [6, 5, 10], axis: [1, 0, 0], range: 16, speed: 2.6, size: 0.6 },
    { names: range('silverfish', 2), count: 60, center: [112, -95, -25], spread: [5, 4, 8], axis: [-1, 0, 0], range: 14, speed: 2.2, size: 0.55 },
];

const SPRITE_NAMES = [...new Set([...FLORA, ...SCHOOLS].flatMap((g) => g.names)), 'bubble-1'];
export const LIFE_TEXTURES = SPRITE_NAMES.map((n) => `/ocean/sprites/${n}.webp`);

function points(positions: number[], data: number[], material: THREE.ShaderMaterial) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('aData', new THREE.Float32BufferAttribute(data, 2));
    const p = new THREE.Points(g, material);
    p.frustumCulled = false;
    return p;
}

export default function OceanLife({ lite }: { lite: boolean }) {
    const textures = useLoader(THREE.TextureLoader, LIFE_TEXTURES);

    const group = useMemo(() => {
        const tex = Object.fromEntries(SPRITE_NAMES.map((n, i) => {
            textures[i].colorSpace = THREE.SRGBColorSpace;
            return [n, textures[i]];
        }));
        const aspect = (t: THREE.Texture) => (t.image as HTMLImageElement).width / (t.image as HTMLImageElement).height;
        const density = lite ? 0.5 : 1;
        const g = new THREE.Group();
        const r = rng(3);
        const q = new THREE.Quaternion();
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();

        // Plants: rooted on the shelf, crowded around the camera's path (z ≈ 0).
        const plantGeo = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
        for (const f of FLORA) {
            for (const name of f.names) {
                const matrices = Array.from({ length: Math.round(f.perTex * density) }, () => {
                    const x = THREE.MathUtils.lerp(-5, SHELF.edge - 6, r());
                    const z = (r() + r() - 1) * 32;
                    const h = THREE.MathUtils.lerp(f.height[0], f.height[1], r());
                    return new THREE.Matrix4().compose(pos.set(x, shelfHeight(x, z) - 0.1, z), q, scl.set(h * aspect(tex[name]), h, 1));
                });
                g.add(instanced(plantGeo, makeSpriteMaterial(tex[name], { sway: f.sway }), matrices));
            }
        }

        // Fish: one instanced mesh per texture, with per-fish swim data.
        for (const s of SCHOOLS) {
            const schoolPhase = r();
            const perTex = Math.round((s.count * density) / s.names.length);
            for (const name of s.names) {
                const geo = new THREE.PlaneGeometry(1, 1);
                const swim: number[] = [];
                const axis: number[] = [];
                const matrices = Array.from({ length: perTex }, () => {
                    const size = s.size * (0.8 + r() * 0.4);
                    pos.set(...s.center).add(new THREE.Vector3(...s.spread).multiply(scl.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1)));
                    swim.push(s.loose ? r() : schoolPhase + r() * 0.02, s.speed * (s.loose ? 0.7 + r() * 0.6 : 1), s.range, 0);
                    axis.push(...s.axis);
                    return new THREE.Matrix4().compose(pos, q, scl.set(size * aspect(tex[name]), size, 1));
                });
                geo.setAttribute('aSwim', new THREE.InstancedBufferAttribute(new Float32Array(swim), 4));
                geo.setAttribute('aAxis', new THREE.InstancedBufferAttribute(new Float32Array(axis), 3));
                g.add(instanced(geo, makeSpriteMaterial(tex[name], { fish: true }), matrices));
            }
        }

        // Bubbles rising from the reef.
        const bubblePos: number[] = [];
        const bubbleData: number[] = [];
        for (let i = 0; i < 140 * density; i++) {
            bubblePos.push(r() * 80, THREE.MathUtils.lerp(SHELF.y, -0.5, r()), (r() - 0.5) * 36);
            bubbleData.push(0.12 + r() * 0.35, r());
        }
        g.add(points(bubblePos, bubbleData, makeParticleMaterial({ map: tex['bubble-1'], riseRange: [SHELF.y - 1, -0.5] })));

        // Plankton: a glowing ribbon sweeping across the abyss view (camera ends at z ≈ 10 looking -z), plus a sparse haze.
        const glowPos: number[] = [];
        const glowData: number[] = [];
        const spread = () => (r() + r() + r() - 1.5) * 2.2;
        for (let i = 0; i < 2400 * density; i++) {
            const t = r();
            if (i % 6 === 0) glowPos.push(92 + r() * 50, THREE.MathUtils.lerp(ABYSS_Y + 2, -40, r() ** 2), 25 - r() * 120);
            else glowPos.push(92 + t * 70 + spread(), ABYSS_Y + 15 + Math.sin(t * 5 + 1) * 6 + spread(), -28 + Math.sin(t * 7) * 12 + spread());
            glowData.push(0.3 + r() * 0.7, r());
        }
        g.add(points(glowPos, glowData, makeParticleMaterial({ color: '#5EF2FF' })));
        return g;
    }, [textures, lite]);

    return <primitive object={group} />;
}
