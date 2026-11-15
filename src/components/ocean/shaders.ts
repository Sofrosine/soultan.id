import * as THREE from 'three';

/** Uniforms every ocean material reads; the camera rig writes them once per frame. */
export const shared = {
    uTime: { value: 0 },
    uFogColor: { value: new THREE.Color() },
    uFogDensity: { value: 0 },
    uViewportH: { value: 800 },
};

/** Sun position in sky-pano.webp (image center, ~5° up once the horizon shift in equirectUv applies), +X in world. */
export const SUN_DIR = new THREE.Vector3(1, 0.09, 0).normalize();

/** Water color the camera sees at each depth, taken from the concept art. */
const DEPTH_STOPS: [number, THREE.Color][] = [
    [0, new THREE.Color('#5cc8cc')],
    [-15, new THREE.Color('#1F7A8C')],
    [-60, new THREE.Color('#0B2545')],
    [-110, new THREE.Color('#050A1A')],
];

export function depthColor(y: number, out: THREE.Color) {
    for (let i = 1; i < DEPTH_STOPS.length; i++) {
        const [y0, c0] = DEPTH_STOPS[i - 1];
        const [y1, c1] = DEPTH_STOPS[i];
        if (y >= y1) return out.copy(c0).lerp(c1, THREE.MathUtils.clamp((y0 - y) / (y0 - y1), 0, 1));
    }
    return out.copy(DEPTH_STOPS[DEPTH_STOPS.length - 1][1]);
}

const COMMON = /* glsl */ `
uniform float uTime;
uniform vec3 uFogColor;
uniform float uFogDensity;
// Light that still reaches this depth: full at the surface, ~15% in the abyss.
float depthLight(float y) { return mix(1.0, 0.15, smoothstep(-4.0, -120.0, y)); }
// Same, plus the slight blue-green cast water gives warm colors a few meters down.
vec3 waterLight(float y) { return mix(vec3(1.0), vec3(0.82, 0.96, 1.0), smoothstep(-2.0, -20.0, y)) * depthLight(y); }
// Only the stretch of the view ray that runs under water is foggy, so the reef seen from above the surface
// and the reef seen from below it look like the same water.
float fogAmount(vec3 world) {
    float d = length(world - cameraPosition);
    float camDepth = -cameraPosition.y;
    float depth = -world.y;
    float under = camDepth >= 0.0
        ? (depth >= 0.0 ? d : d * camDepth / max(camDepth - depth, 1e-3))
        : (depth > 0.0 ? d * depth / max(depth - camDepth, 1e-3) : 0.0);
    float k = under * uFogDensity;
    return 1.0 - exp(-k * k);
}
vec2 equirectUv(vec3 d) {
    // sky-pano.webp paints its horizon 3.4° low (v = 0.481); shift it up to meet the sea.
    return vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830988 + 0.481);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;

export function makeSkyMaterial(sky: THREE.Texture) {
    return new THREE.ShaderMaterial({
        uniforms: { ...shared, uSky: { value: sky } },
        vertexShader: /* glsl */ `
            varying vec3 vDir;
            void main() {
                vDir = position;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
        fragmentShader: /* glsl */ `
            ${COMMON}
            uniform sampler2D uSky;
            varying vec3 vDir;
            void main() {
                vec3 d = normalize(vDir);
                vec3 col = texture2D(uSky, equirectUv(d)).rgb;
                // Below the far-horizon band the sky is only ever seen through the clear water, so show water there.
                gl_FragColor = vec4(mix(col, uFogColor, smoothstep(-0.03, -0.07, d.y)), 1.0);
                #include <colorspace_fragment>
            }`,
        side: THREE.BackSide,
        depthWrite: false,
    });
}

export function makeWaterMaterial(sky: THREE.Texture) {
    return new THREE.ShaderMaterial({
        uniforms: {
            ...shared,
            uSky: { value: sky },
            uSunDir: { value: SUN_DIR },
            uShallow: { value: new THREE.Color('#9be7e3') },
        },
        vertexShader: /* glsl */ `
            uniform float uTime;
            varying vec3 vWorld;
            varying vec3 vNormal;
            float wave(vec2 p) {
                return sin(p.x * 0.18 + uTime * 0.9) * 0.35
                     + sin(p.y * 0.23 - uTime * 0.7) * 0.25
                     + sin((p.x + p.y) * 0.41 + uTime * 1.3) * 0.12;
            }
            void main() {
                vec4 w = modelMatrix * vec4(position, 1.0);
                float h = wave(w.xz);
                vNormal = normalize(vec3(h - wave(w.xz + vec2(0.5, 0.0)), 0.5, h - wave(w.xz + vec2(0.0, 0.5))));
                w.y += h;
                vWorld = w.xyz;
                gl_Position = projectionMatrix * viewMatrix * w;
            }`,
        fragmentShader: /* glsl */ `
            ${COMMON}
            uniform sampler2D uSky;
            uniform vec3 uSunDir;
            uniform vec3 uShallow;
            varying vec3 vWorld;
            varying vec3 vNormal;
            void main() {
                vec3 n = normalize(vNormal);
                vec3 v = normalize(cameraPosition - vWorld);
                vec3 col;
                float alpha = 1.0;
                // Decide by camera side, not face: far-off wave crests show back faces at grazing angles.
                if (cameraPosition.y > 0.0) {
                    // Seen from above: clear where you look down (the reef shows through), a mirror of the sky at
                    // grazing angles, and faded far away so the pano's own sea takes over.
                    vec3 r = reflect(-v, n);
                    r.y = abs(r.y);
                    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
                    col = mix(uFogColor, texture2D(uSky, equirectUv(r)).rgb, fres);
                    col += vec3(1.0, 0.8, 0.55) * pow(max(dot(r, uSunDir), 0.0), 300.0) * 3.0;
                    alpha = mix(0.35, 1.0, fres) * (1.0 - smoothstep(90.0, 220.0, length(cameraPosition - vWorld)));
                } else {
                    // Seen from below: the sky through a window overhead (Snell's window, widened past the true
                    // 49 degrees so some sky shows even at the top of the forward view), bent by the waves and
                    // tinted by the water; toward grazing angles the surface mirrors the water instead.
                    vec3 d = -v;
                    vec3 t = normalize(vec3(d.x + n.x * 0.35, max(d.y, 0.02), d.z + n.z * 0.35));
                    float through = smoothstep(0.0, 0.45, d.y + (n.x + n.z) * 0.08);
                    vec3 sky = texture2D(uSky, equirectUv(t)).rgb
                        + vec3(1.0, 0.85, 0.6) * pow(max(dot(t, uSunDir), 0.0), 120.0) * 1.5;
                    col = mix(uFogColor * 1.1, mix(uShallow * 1.1, sky, 0.7), through * 0.8);
                    col = mix(col, uFogColor, fogAmount(vWorld));
                }
                gl_FragColor = vec4(col, alpha);
                #include <colorspace_fragment>
            }`,
        side: THREE.DoubleSide,
        transparent: true,
    });
}

/**
 * Sand, rock and coral: painted texture (or vertex/instance colors when map is null), soft top light,
 * animated caustics that fade with depth. `glow` keeps some color in the dark, for things that should read in the abyss.
 */
export function makeGroundMaterial(
    map: THREE.Texture | null,
    caustics: THREE.Texture,
    { repeat = [1, 1], tint = '#ffffff', glow = 0, vertexColors = false }:
        { repeat?: [number, number]; tint?: string; glow?: number; vertexColors?: boolean } = {},
) {
    return new THREE.ShaderMaterial({
        defines: map ? { HAS_MAP: '' } : {},
        vertexColors,
        uniforms: {
            ...shared,
            uMap: { value: map },
            uCaustics: { value: caustics },
            uRepeat: { value: new THREE.Vector2(...repeat) },
            uTint: { value: new THREE.Color(tint) },
            uGlow: { value: glow },
        },
        vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vWorld;
            varying vec3 vNormal;
            varying vec3 vColor;
            void main() {
                vUv = uv;
                vColor = vec3(1.0);
                #ifdef USE_COLOR
                    vColor = color;
                #endif
                #ifdef USE_INSTANCING_COLOR
                    vColor *= instanceColor;
                #endif
                #ifdef USE_INSTANCING
                    vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
                    vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
                #else
                    vec4 w = modelMatrix * vec4(position, 1.0);
                    vNormal = normalize(mat3(modelMatrix) * normal);
                #endif
                vWorld = w.xyz;
                gl_Position = projectionMatrix * viewMatrix * w;
            }`,
        fragmentShader: /* glsl */ `
            ${COMMON}
            uniform sampler2D uMap;
            uniform sampler2D uCaustics;
            uniform vec2 uRepeat;
            uniform vec3 uTint;
            uniform float uGlow;
            varying vec2 vUv;
            varying vec3 vWorld;
            varying vec3 vNormal;
            varying vec3 vColor;
            void main() {
                vec3 n = normalize(vNormal);
                vec3 base = vColor * uTint;
                #ifdef HAS_MAP
                    base *= texture2D(uMap, vUv * uRepeat).rgb;
                #endif
                float diff = 0.55 + 0.45 * max(dot(n, normalize(vec3(0.35, 1.0, 0.2))), 0.0);
                vec2 cuv = vWorld.xz * 0.06;
                float c = min(texture2D(uCaustics, cuv + uTime * vec2(0.012, 0.009)).r,
                              texture2D(uCaustics, cuv * 1.37 - uTime * vec2(0.008, -0.011)).r);
                c *= (1.0 - smoothstep(-6.0, -45.0, vWorld.y)) * max(n.y, 0.0);
                vec3 col = base * (diff * waterLight(vWorld.y) + uGlow) + vec3(0.85, 1.0, 0.95) * c * 1.4;
                gl_FragColor = vec4(mix(col, uFogColor, fogAmount(vWorld)), 1.0);
                #include <colorspace_fragment>
            }`,
    });
}

/**
 * Instanced sprite that always turns its face to the camera (around Y).
 * Plants sway from the base; fish (FISH define) swim along aAxis, wrap around and fade at the ends.
 */
export function makeSpriteMaterial(map: THREE.Texture, { sway = 0, fish = false } = {}) {
    return new THREE.ShaderMaterial({
        defines: fish ? { FISH: '' } : {},
        uniforms: { ...shared, uMap: { value: map }, uSway: { value: sway } },
        vertexShader: /* glsl */ `
            uniform float uTime;
            uniform float uSway;
            varying vec2 vUv;
            varying vec3 vWorld;
            varying float vFade;
            #ifdef FISH
                attribute vec4 aSwim; // phase 0..1, speed, half range
                attribute vec3 aAxis;
            #endif
            void main() {
                vec3 center = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
                vec2 scale = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
                vec3 toCam = cameraPosition - center;
                toCam.y = 0.0;
                vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam) + vec3(1e-5, 0.0, 0.0));
                vec3 local = position;
                vec2 uvv = uv;
                vFade = 1.0;
                #ifdef FISH
                    float range = aSwim.z;
                    float travel = mod(uTime * aSwim.y + aSwim.x * range * 2.0, range * 2.0) - range;
                    center += aAxis * travel;
                    center.y += sin(uTime * 1.3 + aSwim.x * 6.28) * 0.25;
                    vFade = 1.0 - smoothstep(range * 0.75, range, abs(travel));
                    if (dot(aAxis, right) < 0.0) uvv.x = 1.0 - uvv.x;
                    // Source fish face right, so the tail sits at u = 0.
                    local.y += sin(uTime * 9.0 + aSwim.x * 40.0) * 0.06 * (1.0 - uvv.x) * (1.0 - uvv.x);
                #else
                    local.x += sin(uTime * 1.1 + center.x * 0.7 + center.z * 0.45) * uSway * local.y * local.y;
                #endif
                vec3 world = center + right * local.x * scale.x + vec3(0.0, local.y * scale.y, 0.0);
                vUv = uvv;
                vWorld = world;
                gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
            }`,
        fragmentShader: /* glsl */ `
            ${COMMON}
            uniform sampler2D uMap;
            varying vec2 vUv;
            varying vec3 vWorld;
            varying float vFade;
            void main() {
                vec4 tex = texture2D(uMap, vUv);
                if (tex.a < 0.4 || vFade < hash(gl_FragCoord.xy)) discard;
                vec3 col = tex.rgb * waterLight(vWorld.y);
                gl_FragColor = vec4(mix(col, uFogColor, fogAmount(vWorld)), 1.0);
                #include <colorspace_fragment>
            }`,
    });
}

/**
 * Manta / turtle body cut out of a top-view sprite. Everything farther than `flapStart` from the spine
 * flaps up and down, in a wave that travels out toward the tips. The underside shows `belly`.
 */
export function makeCreatureMaterial(
    map: THREE.Texture,
    { flapStart = 0, flapAmp = 0, flapSpeed = 1.4, flapWave = 0.5, belly = '#e6ecf2' } = {},
) {
    return new THREE.ShaderMaterial({
        uniforms: {
            ...shared,
            uMap: { value: map },
            uFlap: { value: new THREE.Vector4(flapStart, flapAmp, flapSpeed, flapWave) },
            uBelly: { value: new THREE.Color(belly) },
        },
        vertexShader: /* glsl */ `
            uniform float uTime;
            uniform vec4 uFlap; // start, amplitude, speed, wave
            varying vec2 vUv;
            varying vec3 vWorld;
            void main() {
                vUv = uv;
                vec3 p = position;
                float d = abs(p.x);
                p.y += sin(uTime * uFlap.z - d * uFlap.w) * pow(max(d - uFlap.x, 0.0), 1.3) * uFlap.y;
                vec4 w = modelMatrix * vec4(p, 1.0);
                vWorld = w.xyz;
                gl_Position = projectionMatrix * viewMatrix * w;
            }`,
        fragmentShader: /* glsl */ `
            ${COMMON}
            uniform sampler2D uMap;
            uniform vec3 uBelly;
            varying vec2 vUv;
            varying vec3 vWorld;
            void main() {
                vec4 tex = texture2D(uMap, vUv);
                if (tex.a < 0.5) discard;
                vec3 col = gl_FrontFacing ? tex.rgb : mix(uBelly, tex.rgb, 0.2);
                // Flat normal from screen derivatives, since the flapping moves the surface.
                vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
                col *= (0.7 + 0.3 * abs(n.y)) * waterLight(vWorld.y);
                gl_FragColor = vec4(mix(col, uFogColor, fogAmount(vWorld)), 1.0);
                #include <colorspace_fragment>
            }`,
        side: THREE.DoubleSide,
    });
}

/** Jellyfish glow: the bell pulses and is brightest at its rim; tentacles (TENTACLE define, line strips) trail and fade. */
export function makeJellyMaterial(color: string, tentacle = false) {
    return new THREE.ShaderMaterial({
        defines: tentacle ? { TENTACLE: '' } : {},
        uniforms: { ...shared, uColor: { value: new THREE.Color(color) } },
        vertexShader: /* glsl */ `
            uniform float uTime;
            varying vec3 vWorld;
            varying vec3 vNormal;
            varying float vT;
            #ifdef TENTACLE
                attribute float aT;
            #endif
            void main() {
                vec3 p = position;
                float phase = modelMatrix[3].x * 0.37 + modelMatrix[3].z * 0.11;
                float pulse = sin(uTime * 2.0 + phase);
                vT = 0.0;
                #ifdef TENTACLE
                    vT = aT;
                    p.xz *= 1.0 + 0.1 * pulse * (1.0 - aT);
                    p.x += sin(uTime * 1.4 + p.y * 0.9 + phase) * 0.35 * aT;
                    p.z += cos(uTime * 1.1 + p.y * 0.7 + phase) * 0.25 * aT;
                #else
                    p.xz *= 1.0 + 0.12 * pulse * (1.0 - p.y);
                    p.y *= 1.0 - 0.08 * pulse;
                #endif
                vec4 w = modelMatrix * vec4(p, 1.0);
                vWorld = w.xyz;
                vNormal = vec3(0.0, 1.0, 0.0);
                #ifndef TENTACLE
                    vNormal = normalize(mat3(modelMatrix) * normal);
                #endif
                gl_Position = projectionMatrix * viewMatrix * w;
            }`,
        fragmentShader: /* glsl */ `
            ${COMMON}
            uniform vec3 uColor;
            varying vec3 vWorld;
            varying vec3 vNormal;
            varying float vT;
            void main() {
                #ifdef TENTACLE
                    vec3 col = uColor;
                    float a = 0.6 * (1.0 - vT);
                #else
                    float rim = 1.0 - abs(dot(normalize(vNormal), normalize(cameraPosition - vWorld)));
                    vec3 col = uColor * (0.85 + 0.5 * rim);
                    float a = 0.3 + 0.6 * pow(rim, 2.0);
                #endif
                gl_FragColor = vec4(col, a * (1.0 - 0.75 * fogAmount(vWorld)));
                #include <colorspace_fragment>
            }`,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        // Normal blending: added on top of the blue water, the peach turned white.
    });
}

/** Sea glass: mostly see-through, tinted and bright at grazing angles, with a faint glow so it reads in the dark. */
export function makeGlassMaterial(color: string) {
    return new THREE.ShaderMaterial({
        uniforms: { ...shared, uColor: { value: new THREE.Color(color) } },
        vertexShader: /* glsl */ `
            varying vec3 vWorld;
            varying vec3 vNormal;
            void main() {
                vec4 w = modelMatrix * vec4(position, 1.0);
                vWorld = w.xyz;
                vNormal = normalize(mat3(modelMatrix) * normal);
                gl_Position = projectionMatrix * viewMatrix * w;
            }`,
        fragmentShader: /* glsl */ `
            ${COMMON}
            uniform vec3 uColor;
            varying vec3 vWorld;
            varying vec3 vNormal;
            void main() {
                float rim = 1.0 - abs(dot(normalize(vNormal), normalize(cameraPosition - vWorld)));
                float a = 0.18 + 0.7 * pow(rim, 3.0);
                gl_FragColor = vec4(uColor * (0.6 + rim), a * (1.0 - 0.6 * fogAmount(vWorld)));
                #include <colorspace_fragment>
            }`,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
    });
}

/** Light shafts hanging from the surface (instanced quads that turn to the camera); additive, flicker slowly. */
export function makeRayMaterial(color = '#f4fff0') {
    return new THREE.ShaderMaterial({
        uniforms: { ...shared, uColor: { value: new THREE.Color(color) } },
        vertexShader: /* glsl */ `
            varying vec2 vUv;
            varying vec3 vWorld;
            varying float vSeed;
            void main() {
                vec3 top = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
                vec2 scale = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
                vec3 toCam = cameraPosition - top;
                toCam.y = 0.0;
                vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam) + vec3(1e-5, 0.0, 0.0));
                // position.y runs 0 (surface) to -1 (bottom); lean away from the sun (+X), like light refracted from a low sun.
                // Shafts also widen as they fall.
                vec3 world = top + right * position.x * scale.x * (1.0 - position.y * 0.7)
                    + vec3(position.y * scale.y * 0.18, position.y * scale.y, 0.0);
                vUv = uv;
                vWorld = world;
                vSeed = top.x * 0.13 + top.z * 0.29;
                gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
            }`,
        fragmentShader: /* glsl */ `
            ${COMMON}
            uniform vec3 uColor;
            varying vec2 vUv;
            varying vec3 vWorld;
            varying float vSeed;
            void main() {
                float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
                // Brightest just under the surface, with soft top and bottom ends.
                float a = pow(vUv.y, 1.8) * smoothstep(1.0, 0.8, vUv.y) * across * across
                    * (0.6 + 0.4 * sin(uTime * 0.6 + vSeed * 20.0));
                gl_FragColor = vec4(uColor, a * 0.32 * (1.0 - 0.6 * fogAmount(vWorld)));
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
}

/** Points: textured bubbles that rise (map given) or glowing plankton that drift (no map). */
export function makeParticleMaterial({ map, color = '#5EF2FF', riseRange = [0, 0] }: {
    map?: THREE.Texture;
    color?: string;
    riseRange?: [number, number];
}) {
    return new THREE.ShaderMaterial({
        defines: map ? { RISE: '' } : {},
        uniforms: {
            ...shared,
            uMap: { value: map ?? null },
            uColor: { value: new THREE.Color(color) },
            uRiseRange: { value: new THREE.Vector2(...riseRange) },
        },
        vertexShader: /* glsl */ `
            uniform float uTime;
            uniform float uViewportH;
            uniform vec2 uRiseRange;
            attribute vec2 aData; // world size, phase 0..1
            varying vec3 vWorld;
            varying float vPhase;
            void main() {
                vec3 p = position;
                #ifdef RISE
                    p.y = uRiseRange.x + mod(p.y - uRiseRange.x + uTime * (0.8 + aData.y * 0.8), uRiseRange.y - uRiseRange.x);
                    p.x += sin(uTime * 1.7 + aData.y * 30.0) * 0.15;
                #else
                    p += vec3(sin(uTime * 0.25 + aData.y * 40.0), sin(uTime * 0.2 + aData.y * 17.0), cos(uTime * 0.22 + aData.y * 23.0)) * 0.6;
                #endif
                vec4 w = modelMatrix * vec4(p, 1.0);
                vec4 mv = viewMatrix * w;
                vWorld = w.xyz;
                vPhase = aData.y;
                gl_PointSize = aData.x * projectionMatrix[1][1] * uViewportH * 0.5 / -mv.z;
                gl_Position = projectionMatrix * mv;
            }`,
        fragmentShader: /* glsl */ `
            ${COMMON}
            uniform sampler2D uMap;
            uniform vec3 uColor;
            varying vec3 vWorld;
            varying float vPhase;
            void main() {
                vec2 pc = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y);
                float fog = fogAmount(vWorld);
                #ifdef RISE
                    vec4 tex = texture2D(uMap, pc);
                    gl_FragColor = vec4(tex.rgb * depthLight(vWorld.y), tex.a * 0.75 * (1.0 - fog));
                #else
                    float a = smoothstep(0.5, 0.0, length(pc - 0.5));
                    a *= a * (0.55 + 0.45 * sin(uTime * 2.0 + vPhase * 60.0));
                    gl_FragColor = vec4(uColor, a * (1.0 - fog * 0.7));
                #endif
                #include <colorspace_fragment>
            }`,
        transparent: true,
        depthWrite: false,
        blending: map ? THREE.NormalBlending : THREE.AdditiveBlending,
    });
}
