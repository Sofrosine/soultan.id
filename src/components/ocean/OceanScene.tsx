'use client';

import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import OceanCreatures from './OceanCreatures';
import OceanLife from './OceanLife';
import { instanced, staghornGeometry, tableCoralGeometry } from './models';
import { depthColor, makeGroundMaterial, makeSkyMaterial, makeWaterMaterial, shared } from './shaders';
import { abyssHeight, rng, rockGeometry, SHELF, shelfHeight, terrainGeometry, wallGeometry, WALL_X } from './terrain';

type V3 = [number, number, number];

/** Camera path through the dive: [scroll progress, camera position, look-at point]. */
const KEYS: [number, V3, V3][] = [
    [0, [0, 2.5, 0], [90, 6, -42]], // above water; the sun sits right of center, behind the photo, not the name
    [0.1, [6, 0.8, 0], [60, -4, 0]], // going under
    [0.18, [14, -5, 0], [60, -12, 0]], // just below the surface
    [0.4, [45, -8, 4], [80, -14, -6]], // gliding over the reef
    [0.55, [80, -9, 0], [120, -40, 0]], // the edge of the shelf
    [0.62, [96, -14, 6], [110, -45, -10]], // over the drop-off
    [0.8, [104, -55, 20], [96, -72, -40]], // deep water, cliff on the left
    [1, [106, -118, 10], [106, -117, -40]], // abyss and its plankton
];
const POS = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k[1])));
const LOOK = new THREE.CatmullRomCurve3(KEYS.map((k) => new THREE.Vector3(...k[2])));

function curveT(p: number) {
    let i = 0;
    while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++;
    const local = THREE.MathUtils.clamp((p - KEYS[i][0]) / (KEYS[i + 1][0] - KEYS[i][0]), 0, 1);
    return (i + local) / (KEYS.length - 1);
}

/** Follows page scroll down the camera path and sets the water color for the current depth. */
function Rig() {
    const progress = useRef(-1);
    const look = useMemo(() => new THREE.Vector3(), []);
    const scene = useThree((s) => s.scene);
    useEffect(() => {
        scene.background = shared.uFogColor.value;
    }, [scene]);
    useFrame(({ camera, clock, gl }, dt) => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const target = max > 0 ? window.scrollY / max : 0;
        progress.current = progress.current < 0
            ? target
            : progress.current + (target - progress.current) * (1 - Math.exp(-Math.min(dt, 0.1) * 3.5));
        const t = curveT(progress.current);
        POS.getPoint(t, camera.position);
        LOOK.getPoint(t, look);
        camera.lookAt(look);

        const y = camera.position.y;
        shared.uTime.value = clock.elapsedTime;
        shared.uViewportH.value = gl.domElement.height;
        depthColor(y, shared.uFogColor.value);
        shared.uFogDensity.value = y < 0 ? THREE.MathUtils.lerp(0.016, 0.026, THREE.MathUtils.clamp(-y / 120, 0, 1)) : 0;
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

/** Everything below the surface; hidden while the camera is above water so it can't show through the fading sea. */
function Underwater({ children }: { children: ReactNode }) {
    const ref = useRef<THREE.Group>(null);
    useFrame(({ camera }) => {
        if (ref.current) ref.current.visible = camera.position.y < 0.3;
    });
    return <group ref={ref}>{children}</group>;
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
        g.add(instanced(rockGeometry(), makeGroundMaterial(rock, caustics, { repeat: [1.5, 1.5], tint: '#b9c9c9' }),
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
        return g;
    }, [sand, rock, caustics, brain]);
    return <primitive object={group} />;
}

function World({ onReady, lite }: { onReady: () => void; lite: boolean }) {
    const [sky, sand, rock, caustics, brain] = useLoader(THREE.TextureLoader, [
        '/ocean/textures/sky-pano.webp',
        '/ocean/textures/sand.webp',
        '/ocean/textures/rock.webp',
        '/ocean/textures/caustics.webp',
        '/ocean/textures/brain-coral.webp',
    ]);
    useMemo(() => {
        for (const t of [sky, sand, rock, brain]) t.colorSpace = THREE.SRGBColorSpace;
        for (const t of [sand, rock, caustics, brain]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
        // Mipmaps would draw a seam where the panorama's left and right edges meet.
        sky.generateMipmaps = false;
        sky.minFilter = THREE.LinearFilter;
        sand.anisotropy = 4;
    }, [sky, sand, rock, caustics, brain]);
    useEffect(onReady, [onReady]);

    return (
        <>
            <Rig />
            <Sky tex={sky} />
            <Water sky={sky} />
            <Underwater>
                <Seabed sand={sand} rock={rock} caustics={caustics} brain={brain} />
                <OceanLife lite={lite} />
                <OceanCreatures caustics={caustics} />
            </Underwater>
        </>
    );
}

export default function OceanScene({ onReady }: { onReady: () => void }) {
    const lite = typeof window !== 'undefined' && window.innerWidth < 768;
    return (
        <Canvas
            flat
            dpr={[1, lite ? 1.25 : 1.5]}
            camera={{ fov: 55, near: 0.1, far: 1000, position: [0, 2.5, 0] }}
            gl={{ antialias: !lite, powerPreference: 'high-performance' }}
        >
            <Suspense fallback={null}>
                <World onReady={onReady} lite={lite} />
            </Suspense>
        </Canvas>
    );
}
