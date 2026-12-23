/**
 * Motion of the opening animation, worked out up front as a table of frames.
 * Hops are ballistic (one gravity for all of them); every joint is a spring pulled towards a pose, which
 * is what gives the lamp its overshoot and follow-through. Units: seconds, degrees, and SVG stage units.
 */
export const TARGET_X = 590; // centre of the letter that gets flattened
export const CAP = 119; // cap height of the letters
export const TURNED = 86; // head yaw when it looks into the camera
export const DARK_AT = 9.0;
/** When the light starts growing towards the screen; it has filled it by END. */
export const IRIS_AT = 9.95;
export const END = 11.05;

const STEP = 1 / 240;
const GRAVITY = 3400;

export type Frame = {
    x: number;
    /** Height of the base above the floor. */
    y: number;
    /** Whole-body tilt while airborne. */
    tilt: number;
    /** How far the head is above, and to the side of, the shoulder. */
    reach: number;
    lean: number;
    /** Head pitch (negative looks down) and yaw (90 faces the camera). */
    pitch: number;
    yaw: number;
    /** What is left standing of the letter, 0 to 1. */
    letter: number;
};

/** Takeoff, x landed on, apex above the takeoff point, share of the letter left afterwards. */
const HOPS: [number, number, number, number][] = [
    [0.5, 1215, 58, 1],
    [1.12, 1040, 62, 1],
    [1.74, 870, 62, 1],
    [2.36, 708, 54, 1],
    [4.2, TARGET_X, 196, 0.7],
    [5.2, TARGET_X, 92, 0.4],
    [5.82, TARGET_X, 92, 0.15],
    [6.42, TARGET_X, 104, 0],
];

type Channel = 'reach' | 'lean' | 'pitch' | 'yaw' | 'letter';
/** Stiffness (rad/s) and damping ratio; under 1 overshoots. The head is looser than the arm that carries it. */
const SPRINGS: Record<Channel, [number, number]> = {
    reach: [24, 0.5],
    lean: [15, 0.5],
    pitch: [15, 0.42],
    yaw: [8.5, 0.72],
    letter: [42, 0.45],
};
const REST = { reach: 80, lean: -8, pitch: -16, yaw: 20, letter: 1 };

/** The frames, and the moments the lamp comes down on the letter. */
export function buildFrames(): { frames: Frame[]; stomps: number[] } {
    const cues: [number, Partial<Record<Channel, number>>][] = [];
    const flights: { up: number; land: number; x0: number; x1: number; y0: number; v0: number }[] = [];
    let x0 = 1430;
    let left = 1;
    for (const [up, x1, apex, leaves] of HOPS) {
        const y0 = x0 === TARGET_X ? CAP * left : 0;
        const y1 = x1 === TARGET_X ? CAP * left : 0;
        const v0 = Math.sqrt(2 * GRAVITY * apex);
        const time = v0 / GRAVITY + Math.sqrt((2 * (y0 + apex - y1)) / GRAVITY);
        const land = up + time;
        const big = apex > 150;
        flights.push({ up, land, x0, x1, y0, v0 });
        cues.push(
            [up - (big ? 0.42 : 0.17), { reach: big ? 36 : 52, lean: 6, pitch: big ? 4 : -22 }],
            [up - 0.05, { reach: 99, lean: -18, pitch: 2 }],
            [up + time * 0.4, { reach: 68, lean: -6, pitch: -14 }],
            [land - 0.1, { reach: 95, lean: 6, pitch: -24 }],
            [land, { reach: 46, lean: -14, pitch: -38, letter: leaves }],
            [land + 0.13, { reach: REST.reach, lean: REST.lean, pitch: REST.pitch }],
        );
        x0 = x1;
        left = leaves;
    }
    cues.push(
        // Sizes the letter up before jumping.
        [3.0, { reach: 88, lean: -12, pitch: 16 }],
        [3.42, { reach: 72, lean: -16, pitch: -20 }],
        // Checks what it is standing on, then looks up at the viewer.
        [7.2, { reach: 72, lean: -20, pitch: -52 }],
        [7.62, { reach: 74, lean: -17, pitch: -44 }],
        [7.95, { reach: 86, lean: -6, pitch: 0, yaw: TURNED }],
        [8.45, { reach: 80, lean: -9, pitch: -7 }],
    );
    cues.sort((a, b) => a[0] - b[0]);

    const goal: Record<Channel, number> = { ...REST };
    const at: Record<Channel, number> = { ...REST };
    const speed: Record<Channel, number> = { reach: 0, lean: 0, pitch: 0, yaw: 0, letter: 0 };
    const channels = Object.keys(REST) as Channel[];
    const frames: Frame[] = [];
    let cue = 0;
    for (let i = 0; i * STEP <= END; i++) {
        const t = i * STEP;
        while (cue < cues.length && cues[cue][0] <= t) Object.assign(goal, cues[cue++][1]);
        for (const c of channels) {
            const [w, z] = SPRINGS[c];
            speed[c] += (w * w * (goal[c] - at[c]) - 2 * z * w * speed[c]) * STEP;
            at[c] += speed[c] * STEP;
        }
        // Flattened is flattened: the letter does not spring back through the floor.
        if (at.letter < 0 || (goal.letter === 0 && at.letter < 0.01)) at.letter = speed.letter = 0;

        const flight = flights.find((f) => t >= f.up && t < f.land);
        const last = flights.filter((f) => t >= f.land).pop();
        let x = last ? last.x1 : flights[0].x0;
        let y = x === TARGET_X ? CAP * at.letter : 0;
        let tilt = 0;
        if (flight) {
            const s = t - flight.up;
            const u = s / (flight.land - flight.up);
            x = flight.x0 + (flight.x1 - flight.x0) * u;
            y = flight.y0 + flight.v0 * s - (GRAVITY * s * s) / 2;
            tilt = Math.sin(2 * Math.PI * u) * (flight.x0 === flight.x1 ? -4 : -11);
        }
        frames.push({ x, y, tilt, ...at });
    }
    return { frames, stomps: flights.filter((f) => f.x1 === TARGET_X).map((f) => f.land) };
}

export const frameAt = (frames: Frame[], t: number) => frames[Math.max(0, Math.min(frames.length - 1, Math.round(t / STEP)))];
