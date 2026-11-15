'use client';

import { useFrame, useLoader } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import {
    bottleGeometry, creaturePlane, instanced, jellyBellGeometry, jellyTentacleGeometry, shellGeometry,
} from './models';
import {
    makeCreatureMaterial, makeGlassMaterial, makeGroundMaterial, makeJellyMaterial, makeParticleMaterial, makeRayMaterial,
} from './shaders';
import { rng } from './terrain';
import { BOTTLE_SPOT, projectSpot } from './anchors';

export const CREATURE_TEXTURES = ['/ocean/sprites/manta-top.webp', '/ocean/sprites/turtle-top.webp'];

const aspect = (t: THREE.Texture) => (t.image as HTMLImageElement).width / (t.image as HTMLImageElement).height;

/** Point on a slow horizontal circle, used to steer the manta and the turtle. */
function circle(out: THREE.Vector3, [cx, cy, cz]: [number, number, number], radius: number, a: number) {
    return out.set(cx + Math.cos(a) * radius, cy + Math.sin(a * 2) * 1.2, cz + Math.sin(a) * radius);
}

/** Moves `obj` along a circle, facing where it swims and banking into the turn. */
function useCircling(obj: THREE.Object3D, center: [number, number, number], radius: number, speed: number, bank: number) {
    const ahead = useMemo(() => new THREE.Vector3(), []);
    useFrame(({ clock }) => {
        const a = clock.elapsedTime * speed;
        circle(obj.position, center, radius, a);
        obj.lookAt(circle(ahead, center, radius, a + 0.05));
        obj.rotateZ(bank);
    });
}

function Manta({ tex }: { tex: THREE.Texture }) {
    const mesh = useMemo(() => new THREE.Mesh(
        creaturePlane(7, aspect(tex), 48),
        makeCreatureMaterial(tex, { flapStart: 0.6, flapAmp: 0.45, flapSpeed: 1.3, flapWave: 0.45, belly: '#e6ecf2' }),
    ), [tex]);
    // Glides through the deep blue zone, clear of the camera's descent (z ≈ 6..20).
    useCircling(mesh, [112, -40, -16], 16, 0.12, -0.25);
    return <primitive object={mesh} />;
}

function Turtle({ tex }: { tex: THREE.Texture }) {
    const group = useMemo(() => {
        const width = 2.6;
        const material = makeCreatureMaterial(tex, { flapStart: 0.27 * width, flapAmp: 0.6, flapSpeed: 1.6, flapWave: 0.3, belly: '#e8dcb0' });
        const g = new THREE.Group();
        g.add(new THREE.Mesh(creaturePlane(width, aspect(tex), 32), material));
        // Shell ellipse measured on turtle-top.webp (UV, v up).
        g.add(new THREE.Mesh(shellGeometry(width, aspect(tex), { cx: 0.5, cy: 0.43, rx: 0.26, ry: 0.31, height: 0.42 }), material));
        return g;
    }, [tex]);
    // Swims above the reef, left of the camera's glide path.
    useCircling(group, [46, -6.5, -15], 10, 0.08, -0.15);
    return <primitive object={group} />;
}

const JELLIES: [number, number, number, number][] = [
    [112, -42, -6, 1.3], [119, -52, -16, 1], [105, -60, -20, 1.5], [100, -47, -26, 0.9], [124, -62, 2, 1.1], [110, -70, -34, 1.2],
];

function Jellies() {
    const group = useMemo(() => {
        const g = new THREE.Group();
        const bell = jellyBellGeometry();
        const bellMat = makeJellyMaterial('#ff9e70');
        const tentacleMat = makeJellyMaterial('#ffbf96', true);
        // Project jellyfish barely bob, so the cards pinned to them stay readable.
        const spots = [...JELLIES.map((j) => [...j, 1.2]), ...[0, 1, 2, 3].map((i) => [...projectSpot(i), 1.1, 0.25])];
        spots.forEach(([x, y, z, s, bob], i) => {
            const j = new THREE.Group();
            j.add(new THREE.Mesh(bell, bellMat), new THREE.LineSegments(jellyTentacleGeometry(i + 1), tentacleMat));
            j.position.set(x, y, z);
            j.scale.setScalar(s);
            j.userData = { y, bob };
            g.add(j);
        });
        return g;
    }, []);
    useFrame(({ clock }) => {
        group.children.forEach((j, i) => {
            j.position.y = j.userData.y + Math.sin(clock.elapsedTime * 0.25 + i) * j.userData.bob;
        });
    });
    return <primitive object={group} />;
}

/** The contact section's message in a bottle, adrift above the abyss with a warm halo so it reads in the dark. */
function Bottle({ caustics }: { caustics: THREE.Texture }) {
    const group = useMemo(() => {
        const g = new THREE.Group();
        const paper = new THREE.CylinderGeometry(0.22, 0.22, 1.3, 20).rotateZ(Math.PI / 2);
        const cork = new THREE.CylinderGeometry(0.15, 0.13, 0.35, 12).rotateZ(Math.PI / 2).translate(1.3, 0, 0);
        const halo = new THREE.BufferGeometry();
        halo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
        halo.setAttribute('aData', new THREE.Float32BufferAttribute([7, 0.5], 2));
        const haloPoints = new THREE.Points(halo, makeParticleMaterial({ color: '#ffd9a0' }));
        haloPoints.frustumCulled = false;
        g.add(
            new THREE.Mesh(paper, makeGroundMaterial(null, caustics, { tint: '#f3e3c3', glow: 0.55 })),
            new THREE.Mesh(cork, makeGroundMaterial(null, caustics, { tint: '#a0703f', glow: 0.25 })),
            new THREE.Mesh(bottleGeometry(), makeGlassMaterial('#8fe6d6')),
            haloPoints,
        );
        g.scale.setScalar(1.3);
        return g;
    }, [caustics]);
    useFrame(({ clock }) => {
        const t = clock.elapsedTime;
        group.position.set(BOTTLE_SPOT[0], BOTTLE_SPOT[1] + Math.sin(t * 0.6) * 0.35, BOTTLE_SPOT[2]);
        group.rotation.set(Math.sin(t * 0.4) * 0.15, t * 0.15, Math.sin(t * 0.5) * 0.1);
    });
    return <primitive object={group} />;
}

/** Shafts of light hanging from the surface over the reef. */
function GodRays() {
    const mesh = useMemo(() => {
        const r = rng(9);
        const pos = new THREE.Vector3();
        const scl = new THREE.Vector3();
        const q = new THREE.Quaternion();
        const matrices = Array.from({ length: 16 }, () =>
            new THREE.Matrix4().compose(pos.set(r() * 95, 0, (r() - 0.5) * 50), q, scl.set(2 + r() * 4, 22 + r() * 14, 1)));
        return instanced(new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0), makeRayMaterial(), matrices);
    }, []);
    return <primitive object={mesh} />;
}

export default function OceanCreatures({ caustics }: { caustics: THREE.Texture }) {
    const [manta, turtle] = useLoader(THREE.TextureLoader, CREATURE_TEXTURES);
    useMemo(() => {
        manta.colorSpace = turtle.colorSpace = THREE.SRGBColorSpace;
    }, [manta, turtle]);
    return (
        <>
            <GodRays />
            <Turtle tex={turtle} />
            <Manta tex={manta} />
            <Jellies />
            <Bottle caustics={caustics} />
        </>
    );
}
