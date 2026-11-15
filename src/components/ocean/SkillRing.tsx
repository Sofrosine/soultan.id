'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { makeGroundMaterial } from './shaders';
import { SKILL_COINS, type SkillCoin } from './skillLogos';

/** Where the ring stands: across the camera's path just under the surface, so the dive passes through it. */
const CENTER = new THREE.Vector3(18, -3.4, 0);
const RADIUS = 4.2;
const COIN = 0.62; // coin radius
const SPEED = 0.12; // rad/s around the ring

/** The site's sans (Inter, from next/font's variable on <html>), so the coins read like the rest of the page. */
const siteSans = () => getComputedStyle(document.documentElement).getPropertyValue('--font-inter').trim() || 'sans-serif';

/** One coin face: cream disc, the logo in its brand colour (black ones in ink), the name underneath. */
function drawFace(canvas: HTMLCanvasElement, { name, color, path }: SkillCoin) {
    const size = canvas.width;
    const font = siteSans();
    const g = canvas.getContext('2d')!;
    const disc = g.createRadialGradient(size * 0.4, size * 0.35, 10, size / 2, size / 2, size / 2);
    disc.addColorStop(0, '#fffaf0');
    disc.addColorStop(1, '#eadcc2');
    g.fillStyle = disc;
    g.fillRect(0, 0, size, size);
    g.strokeStyle = '#d4c09a';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(size / 2, size / 2, size / 2 - 14, 0, Math.PI * 2);
    g.stroke();
    const ink = !color || color === '#000000' ? '#1d2a36' : color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (path) {
        g.save();
        g.translate(size / 2 - 54, 50);
        g.scale(108 / 24, 108 / 24);
        g.fillStyle = ink;
        g.fill(new Path2D(path));
        g.restore();
        g.fillStyle = '#3a4a57';
        g.font = `600 24px ${font}`;
        g.fillText(name, size / 2, 196);
    } else {
        g.fillStyle = ink;
        g.font = `800 ${name.length > 3 ? 58 : 72}px ${font}`;
        g.fillText(name, size / 2, size / 2 + 4);
    }
}

function coinFace(skill: SkillCoin) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    drawFace(canvas, skill);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
}

/** A thick disc facing +Z, both faces mapped so the face texture reads the right way round. */
function coinGeometry() {
    const geo = new THREE.CylinderGeometry(COIN, COIN, 0.13, 48, 1).rotateX(Math.PI / 2);
    const p = geo.attributes.position;
    const n = geo.attributes.normal;
    const uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
        const nz = n.getZ(i);
        if (Math.abs(nz) < 0.5) continue; // the rim keeps its own mapping
        uv.setXY(i, (nz > 0 ? 1 : -1) * (p.getX(i) / COIN) * 0.5 + 0.5, (p.getY(i) / COIN) * 0.5 + 0.5);
    }
    return geo;
}

/**
 * The skills as a ring of coins that never stops turning, set across the dive between the hero and
 * About: the ring opens as the camera comes down through it. Each coin turns its face to the viewer and rocks
 * a little so its thickness shows.
 */
export default function SkillRing({ caustics }: { caustics: THREE.Texture }) {
    const [coins, faces] = useMemo(() => {
        const geo = coinGeometry();
        const rim = makeGroundMaterial(null, caustics, { tint: '#d9c9a8', glow: 0.25 });
        const textures = SKILL_COINS.map(coinFace);
        const meshes = textures.map((tex) => {
            const face = makeGroundMaterial(tex, caustics, { glow: 0.45 });
            return new THREE.Mesh(geo, [rim, face, face]);
        });
        return [meshes, textures] as const;
    }, [caustics]);

    // Canvas text only uses a web font once it has loaded: redraw the faces when Inter is in.
    useEffect(() => {
        const font = siteSans();
        Promise.all([document.fonts.load(`600 24px ${font}`), document.fonts.load(`800 72px ${font}`)]).then(() => {
            faces.forEach((tex, i) => {
                drawFace(tex.image as HTMLCanvasElement, SKILL_COINS[i]);
                tex.needsUpdate = true;
            });
        });
    }, [faces]);

    useFrame(({ camera, clock }) => {
        const t = clock.elapsedTime;
        // Opens like a gate as the camera nears, so the coins slide off screen instead of filling it.
        const open = 1 - THREE.MathUtils.smoothstep(camera.position.distanceTo(CENTER), 7, 12);
        const r = RADIUS * (1 + 2 * open * open);
        coins.forEach((coin, i) => {
            const a = (i / coins.length) * Math.PI * 2 + t * SPEED;
            coin.position.set(CENTER.x, CENTER.y + Math.sin(a) * r, CENTER.z + Math.cos(a) * r);
            coin.lookAt(camera.position);
            coin.rotateY(Math.sin(t * 0.9 + i * 1.7) * 0.45);
            coin.rotateZ(Math.sin(t * 0.6 + i) * 0.08);
        });
    });

    return (
        <>
            {coins.map((coin, i) => <primitive key={i} object={coin} />)}
        </>
    );
}
