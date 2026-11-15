'use client';

import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import OceanCreatures, { CREATURE_TEXTURES } from './OceanCreatures';
import OceanLife, { LIFE_TEXTURES } from './OceanLife';
import SkillRing from './SkillRing';
import type { Spot } from './spots';
import {
    ABOUT_SPOT, ACHIEVEMENT_SPOT, CLAM_SCALE, EDUCATION_SPOT, experienceSpot, JOB_COUNT, SKILL_COUNT, skillSpot,
} from './anchors';
import { anchorGeometry, clamValveGeometry, instanced, staghornGeometry, tableCoralGeometry } from './models';
import { depthColor, makeGroundMaterial, makeParticleMaterial, makeSkyMaterial, makeWaterMaterial, shared } from './shaders';
import { abyssHeight, rng, rockGeometry, SHELF, shelfHeight, terrainGeometry, wallGeometry, WALL_X } from './terrain';

type V3 = [number, number, number];

/**
 * Camera path through the dive: [scroll progress, camera position, look-at point].
 * It passes each section's spot in anchors.ts in page order.
 */
const KEYS: [number, V3, V3][] = [
    [0, [0, 2.5, 0], [90, -4, -42]], // hero, above water; the sun sits behind the photo, not the name
    [0.06, [6, 0.6, 0], [50, -6, 0]], // half in, half out of the water
    [0.12, [14, -5, 0], [36, -11, -2]], // under; About's coral ahead
    [0.18, [19, -6.5, 0], [42, -12, -3]], // About
    [0.42, [80, -9, 0], [100, -22, -1]], // glide over the reef past the skill corals
    // Out over the drop, swinging round while the cliff stays in view (a plain 180° turn shows empty water).
    [0.46, [94, -12, 12], [89, -24, -6]],
    [0.5, [100, -18, 8], [88, -22, -8]], // facing the cliff
    [0.78, [102, -104, 8], [88, -108, -8]], // down the cliff: jobs, the achievement clam, the education anchor
    [0.82, [104, -108, 10], [120, -117, 6]], // turn to open water, looking down at the project jellyfish
    [0.93, [104, -124, 10], [120, -128, 6]], // past the project jellyfish
    [1, [106, -132, 12], [102, -126, -30]], // the bottle (contact) and the plankton
];
const POS = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k[1])));
const LOOK = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k[2])));

const clamp = THREE.MathUtils.clamp;

function curveT(p: number) {
    let i = 0;
    while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
    const local = THREE.MathUtils.clamp((p - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]), 0, 1);
    return (i + local) / (KEYS.length - 1);
}

/** Page scroll range, kept current without reading layout every frame. */
function useScrollMax() {
    const max = useRef(0);
    useEffect(() => {
        const update = () => {
            max.current = document.documentElement.scrollHeight - window.innerHeight;
        };
        update();
        const ro = new ResizeObserver(update);
        ro.observe(document.documentElement);
        window.addEventListener('resize', update);
        return () => {
            ro.disconnect();
            window.removeEventListener('resize', update);
        };
    }, []);
    return max;
}

const SPOT_PROGRESS = { surface: 0, work: 0.93, contact: 1 }; // at the top; among the project jellyfish; at the bottle

/**
 * Moves the camera along the dive path (by page scroll on the homepage, to a fixed spot elsewhere, swimming
 * there when the page changes) and sets the water color for the current depth.
 */
function Rig({ spot }: { spot: Spot }) {
    const progress = useRef(-1);
    const drift = useRef(0);
    const max = useScrollMax();
    const look = useMemo(() => new THREE.Vector3(), []);
    const scene = useThree((s) => s.scene);
    useEffect(() => {
        scene.background = shared.uFogColor.value;
    }, [scene]);
    useFrame(({ camera, clock, gl }, dt) => {
        const step = Math.min(dt, 0.1);
        const target = spot !== 'dive' ? SPOT_PROGRESS[spot] : max.current > 0 ? clamp(window.scrollY / max.current, 0, 1) : 0;
        // Eased so wheel steps glide but stay with the scroll (~0.1 s to catch up halfway); a jump to
        // another page's spot is a swim of a second or two along the path.
        const rate = Math.abs(target - progress.current) > 0.05 ? 2.2 : 6;
        progress.current = progress.current < 0
            ? target
            : progress.current + (target - progress.current) * (1 - Math.exp(-step * rate));
        const t = curveT(progress.current);
        POS.getPoint(t, camera.position);
        LOOK.getPoint(t, look);
        // Resting at a spot, the camera keeps drifting a little, like treading water.
        drift.current += ((spot === 'dive' ? 0 : 1) - drift.current) * (1 - Math.exp(-step * 1.5));
        const e = clock.elapsedTime;
        camera.position.x += Math.sin(e * 0.13) * 1.2 * drift.current;
        camera.position.y += Math.sin(e * 0.17) * 0.5 * drift.current;
        camera.position.z += Math.cos(e * 0.11) * 1.2 * drift.current;
        look.y += Math.sin(e * 0.09) * 0.8 * drift.current;
        camera.lookAt(look);

        const y = camera.position.y;
        shared.uTime.value = clock.elapsedTime;
        shared.uViewportH.value = gl.domElement.height;
        // Clamped at -6 so the water looks the same from just above and just below the surface.
        depthColor(Math.min(y, -6), shared.uFogColor.value);
        shared.uFogDensity.value = THREE.MathUtils.lerp(0.016, 0.026, THREE.MathUtils.clamp(-y / 120, 0, 1));
    });
    return null;
}

function Sky({ tex }: { tex: THREE.Texture }) {
    const mesh = useMemo(() => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 24), makeSkyMaterial(tex));
        m.renderOrder = -1;
        m.frustumCulled = false;
        return m;
    }, [tex]);
    useFrame(({ camera }) => {
        mesh.position.copy(camera.position);
        mesh.visible = camera.position.y > -0.5;
    });
    return <primitive object={mesh} />;
}

function Water({ sky }: { sky: THREE.Texture }) {
    const mesh = useMemo(() => {
        const g = new THREE.PlaneGeometry(600, 600, 200, 200);
        g.rotateX(-Math.PI / 2);
        g.translate(50, 0, 0);
        const m = new THREE.Mesh(g, makeWaterMaterial(sky));
        m.frustumCulled = false;
        // First among transparent things: drawn later, the fogged far surface would paint over plankton and jellies.
        m.renderOrder = -1;
        return m;
    }, [sky]);
    return <primitive object={mesh} />;
}

function scatterMatrices(count: number, seed: number, place: (r: () => number, m: THREE.Matrix4) => void) {
    const r = rng(seed);
    return Array.from({ length: count }, () => {
        const m = new THREE.Matrix4();
        place(r, m);
        return m;
    });
}

/** Random colors from a palette, one per instance; multiplied with the geometry's own gradient. */
function tintInstances(mesh: THREE.InstancedMesh, palette: string[], seed: number) {
    const r = rng(seed);
    const c = new THREE.Color();
    for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, c.set(palette[Math.floor(r() * palette.length)]));
    return mesh;
}

function Seabed({ sand, rock, caustics, brain }: Record<'sand' | 'rock' | 'caustics' | 'brain', THREE.Texture>) {
    const group = useMemo(() => {
        const g = new THREE.Group();
        const shelfW = SHELF.x1 - SHELF.x0;
        g.add(new THREE.Mesh(
            terrainGeometry([SHELF.x0, SHELF.x1], [-130, 130], [120, 200], shelfHeight),
            makeGroundMaterial(sand, caustics, { repeat: [shelfW / 5, 52] }),
        ));
        g.add(new THREE.Mesh(wallGeometry(), makeGroundMaterial(rock, caustics, { repeat: [26, 14], tint: '#9fb4b8' })));
        g.add(new THREE.Mesh(
            terrainGeometry([WALL_X - 2, 350], [-250, 150], [80, 120], abyssHeight),
            makeGroundMaterial(sand, caustics, { repeat: [50, 80], tint: '#8a9bb5' }),
        ));

        const q = new THREE.Quaternion();
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();
        const e = new THREE.Euler();
        // minZ keeps tall things out of the camera's corridor (z ≈ 0).
        const onShelf = (r: () => number, minZ = 0) => {
            const x = THREE.MathUtils.lerp(-5, SHELF.edge - 8, r());
            const z = minZ ? (r() < 0.5 ? -1 : 1) * (minZ + r() * (35 - minZ)) : (r() - 0.5) * 70;
            return pos.set(x, shelfHeight(x, z), z);
        };
        const boulder = rockGeometry();
        const rockMat = makeGroundMaterial(rock, caustics, { repeat: [1.5, 1.5], tint: '#b9c9c9' });
        g.add(instanced(boulder, rockMat,
            scatterMatrices(26, 7, (r, m) => {
                const s = 1.2 + r() * 2.8;
                onShelf(r).y -= s * 0.3;
                m.compose(pos, q.setFromEuler(e.set(r() * 3, r() * 3, r() * 3)), scl.set(s, s * (0.5 + r() * 0.4), s));
            })));
        const dome = new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
        g.add(instanced(dome, makeGroundMaterial(brain, caustics, { repeat: [2, 1] }),
            scatterMatrices(22, 11, (r, m) => {
                const s = 0.7 + r() * 1.6;
                onShelf(r).y -= s * 0.15;
                m.compose(pos, q.setFromEuler(e.set(0, r() * 6, 0)), scl.set(s, s * 0.7, s));
            })));
        const coral = makeGroundMaterial(null, caustics, { vertexColors: true });
        for (let v = 0; v < 4; v++) {
            g.add(tintInstances(instanced(staghornGeometry(20 + v), coral,
                scatterMatrices(7, 30 + v, (r, m) => {
                    const s = 0.9 + r() * 0.9;
                    onShelf(r, 5).y -= 0.1;
                    m.compose(pos, q.setFromEuler(e.set((r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3)), scl.set(s, s, s));
                })), ['#ffffff', '#ffd9b0', '#f3c4ff'], 50 + v));
        }
        g.add(tintInstances(instanced(tableCoralGeometry(), coral,
            scatterMatrices(10, 40, (r, m) => {
                const s = 0.9 + r() * 0.8;
                onShelf(r, 5).y -= 0.1;
                m.compose(pos, q.setFromEuler(e.set(0, r() * 6, 0)), scl.set(s, s * (0.8 + r() * 0.5), s));
            })), ['#f2b24a', '#7cc7a4', '#c9b3f0', '#f08a6a'], 60));

        // The objects the homepage cards point at (anchors.ts): About's big brain coral, a coral per skill group, a table coral per job.
        const aboutCoral = new THREE.Mesh(dome, makeGroundMaterial(brain, caustics, { repeat: [3, 1.5] }));
        aboutCoral.position.set(ABOUT_SPOT[0], ABOUT_SPOT[1] - 0.4, ABOUT_SPOT[2]);
        aboutCoral.scale.set(2.6, 1.9, 2.6);
        g.add(aboutCoral);
        const skillCoral = (i: number) =>
            new THREE.Matrix4().compose(pos.set(...skillSpot(i)), q.setFromEuler(e.set(0, i, 0)), scl.setScalar(1.6));
        const skills = Array.from({ length: SKILL_COUNT }, (_, i) => i);
        g.add(tintInstances(instanced(staghornGeometry(20), coral, skills.filter((i) => i % 2 === 0).map(skillCoral)), ['#ffffff', '#ffd9b0', '#f3c4ff'], 70));
        g.add(tintInstances(instanced(tableCoralGeometry(), coral, skills.filter((i) => i % 2).map(skillCoral)), ['#f2b24a', '#7cc7a4', '#c9b3f0'], 71));
        // Half sunk into the wall, so each reads as a shelf growing out of the cliff.
        g.add(tintInstances(instanced(tableCoralGeometry(), coral, Array.from({ length: JOB_COUNT }, (_, i) =>
            new THREE.Matrix4().compose(pos.set(...experienceSpot(i)), q.setFromEuler(e.set(0, i * 2, 0)), scl.setScalar(1.8)))),
        ['#f2b24a', '#f08a6a', '#c9b3f0', '#7cc7a4'], 72));

        // Below the jobs, each on a rock ledge: a giant clam holding a glowing pearl (achievement), then an old anchor (education).
        for (const [x, y, z] of [ACHIEVEMENT_SPOT, EDUCATION_SPOT]) {
            const ledge = new THREE.Mesh(boulder, rockMat);
            ledge.position.set(x, y - 1.2, z);
            ledge.scale.set(2.4, 0.9, 2.8);
            g.add(ledge);
        }
        const shell = makeGroundMaterial(null, caustics, { tint: '#c9b3e6', glow: 0.25 });
        shell.side = THREE.DoubleSide;
        const valve = clamValveGeometry();
        const lid = new THREE.Mesh(valve, shell);
        lid.scale.y = -1;
        lid.rotation.x = -0.75; // open
        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 16), makeGroundMaterial(null, caustics, { tint: '#fff4e0', glow: 0.9 }));
        pearl.position.set(0, 0.25, 1);
        const halo = new THREE.BufferGeometry();
        halo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.25, 1], 3));
        halo.setAttribute('aData', new THREE.Float32BufferAttribute([5, 0.3], 2));
        const glow = new THREE.Points(halo, makeParticleMaterial({ color: '#fff1d6' }));
        glow.frustumCulled = false;
        const clam = new THREE.Group();
        clam.add(new THREE.Mesh(valve, shell), lid, pearl, glow);
        clam.position.set(...ACHIEVEMENT_SPOT);
        clam.rotation.y = Math.PI / 2; // hinge against the wall
        clam.scale.setScalar(CLAM_SCALE);
        g.add(clam);
        const anchor = new THREE.Mesh(anchorGeometry(), makeGroundMaterial(null, caustics, { tint: '#9a7458', glow: 0.15 }));
        anchor.position.set(EDUCATION_SPOT[0] + 0.5, EDUCATION_SPOT[1] + 1.7, EDUCATION_SPOT[2]);
        anchor.rotation.set(0, Math.PI / 2, 0.3, 'ZYX'); // arms facing out, leaning back on the wall
        anchor.scale.setScalar(1.3);
        g.add(anchor);
        return g;
    }, [sand, rock, caustics, brain]);
    return <primitive object={group} />;
}

const WORLD_TEXTURES = [
    '/ocean/textures/sky-pano.webp',
    '/ocean/textures/sand.webp',
    '/ocean/textures/rock.webp',
    '/ocean/textures/caustics.webp',
    '/ocean/textures/brain-coral.webp',
];

/**
 * Every texture starts loading as soon as this module runs, all at once: left to Suspense, the creatures'
 * and plants' sprites would only start once the world's textures were in. The count feeds the loading screen.
 */
const loading = { loaded: 0, total: 0, listener: null as ((share: number) => void) | null };
THREE.DefaultLoadingManager.onProgress = (_url, loaded, total) => {
    [loading.loaded, loading.total] = [loaded, total];
    loading.listener?.(loaded / total);
};
for (const urls of [WORLD_TEXTURES, LIFE_TEXTURES, CREATURE_TEXTURES]) useLoader.preload(THREE.TextureLoader, urls);

/** Canvas pixel budget: more costs fill rate on big screens without looking sharper with painted textures. */
const PIXELS = 2.2e6;

const fitDpr = (width: number, height: number, scale: number) =>
    Math.max(0.5, Math.min(window.devicePixelRatio, 1.5, Math.sqrt(PIXELS / Math.max(1, width * height))) * scale);

/**
 * Resolution: as sharp as the screen allows within the pixel budget, then lowered step by step while
 * frames come in slow (never raised again, so it does not flicker between sizes). The value lives in
 * OceanScene's state: R3F resets the canvas to its `dpr` prop whenever the Canvas re-renders.
 */
function Quality({ onDpr }: { onDpr: (dpr: number) => void }) {
    const size = useThree((s) => s.size);
    const scale = useRef(1);
    const win = useRef({ t: -2, n: 0, slow: 0 }); // starts negative: the first seconds include warm-up
    useEffect(() => onDpr(fitDpr(size.width, size.height, scale.current)), [size, onDpr]);
    useFrame((_, dt) => {
        if (dt > 0.25) return; // hidden tab or a hiccup, not a measure of steady speed
        const w = win.current;
        w.t += dt;
        if (w.t < 0) return;
        w.n++;
        if (dt > 1 / 45) w.slow++;
        if (w.t < 1.5) return;
        if (w.slow / w.n > 0.2 && scale.current > 0.55) {
            scale.current *= 0.85;
            onDpr(fitDpr(size.width, size.height, scale.current));
        }
        [w.t, w.n, w.slow] = [0, 0, 0];
    });
    return null;
}

/** Uploads every texture and compiles every shader up front, so nothing stalls when it first comes into view. */
function Warmup({ onReady }: { onReady: () => void }) {
    const { gl, scene, camera } = useThree();
    useEffect(() => {
        let live = true;
        scene.traverse((o) => {
            const mats = (o as THREE.Mesh).material;
            for (const m of Array.isArray(mats) ? mats : mats ? [mats] : []) {
                for (const u of Object.values((m as THREE.ShaderMaterial).uniforms ?? {})) {
                    if (u.value instanceof THREE.Texture) gl.initTexture(u.value);
                }
            }
        });
        gl.compileAsync(scene, camera).then(() => live && onReady());
        return () => {
            live = false;
        };
    }, [gl, scene, camera, onReady]);
    return null;
}

type WorldProps = { spot: Spot; onReady: () => void; onDpr: (dpr: number) => void; lite: boolean };

function World({ spot, onReady, onDpr, lite }: WorldProps) {
    const [sky, sand, rock, caustics, brain] = useLoader(THREE.TextureLoader, WORLD_TEXTURES);
    useMemo(() => {
        for (const t of [sky, sand, rock, brain]) t.colorSpace = THREE.SRGBColorSpace;
        for (const t of [sand, rock, caustics, brain]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        // Mipmaps would draw a seam where the panorama's left and right edges meet.
        sky.generateMipmaps = false;
        sky.minFilter = THREE.LinearFilter;
        sand.anisotropy = 4;
    }, [sky, sand, rock, caustics, brain]);

    return (
        <>
            <Rig spot={spot} />
            <Quality onDpr={onDpr} />
            <Sky tex={sky} />
            <Water sky={sky} />
            <Seabed sand={sand} rock={rock} caustics={caustics} brain={brain} />
            <OceanLife lite={lite} />
            <OceanCreatures caustics={caustics} />
            <SkillRing caustics={caustics} />
            <Warmup onReady={onReady} />
        </>
    );
}

type Props = { spot: Spot; onReady: () => void; onProgress: (share: number) => void };

export default function OceanScene({ spot, onReady, onProgress }: Props) {
    const lite = typeof window !== 'undefined' && window.innerWidth < 768;
    const [dpr, setDpr] = useState(() => fitDpr(window.innerWidth, window.innerHeight, 1));
    useEffect(() => {
        loading.listener = onProgress;
        if (loading.total) onProgress(loading.loaded / loading.total);
        return () => {
            loading.listener = null;
        };
    }, [onProgress]);
    return (
        <Canvas
            flat
            dpr={dpr}
            camera={{ fov: 55, near: 0.1, far: 1000, position: [0, 2.5, 0] }}
            // Multisampling only where pixels are big; on dense screens it mostly costs bandwidth.
            gl={{ antialias: !lite && typeof window !== 'undefined' && window.devicePixelRatio < 1.5, powerPreference: 'high-performance' }}
        >
            <Suspense fallback={null}>
                <World spot={spot} onReady={onReady} onDpr={setDpr} lite={lite} />
            </Suspense>
        </Canvas>
    );
}
