/** Shapes of the melting paint, shared by the page (Paint) and the opening animation (Intro). */

/** Just above the top edge: the drips form from here. */
export const HIDDEN = -60;

/** Fixed noise, 0 to 1, so the drips are the same on every visit. */
const noise = (n: number) => {
    const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return s - Math.floor(s);
};

/** One run of paint down the page, or the gap between two of them. */
export type Strand = { x: number; width: number; /** Reaches this far past the paint line. */ lead: number; /** How eagerly it follows. */ pace: number; y: number };

/** Strands across the page: gap, drip, gap, drip, ... gap. */
function makeStrands(width: number, reach: number, seed: number): Strand[] {
    const strands: Strand[] = [];
    let x = -20;
    for (let i = 0; x < width + 20 || i % 2 === 0; i++) {
        const drip = i % 2 === 1;
        const [a, b, c] = [noise(seed + i * 3), noise(seed + i * 3 + 1), noise(seed + i * 3 + 2)];
        const w = drip ? 20 + a * 44 : 16 + a * 40;
        // Few long runs among many short ones; the long ones are also the slow ones.
        const far = b ** 2.2;
        strands.push({ x, width: w, lead: drip ? 24 + far * reach : b * 22, pace: drip ? 5.5 - far * 3.4 - c : 5 + c, y: 0 });
        x += w;
    }
    return strands;
}

/** The painted area: everything above an edge of round-ended drips. */
export function outline(strands: Strand[]): string {
    let d = `M${strands[0].x} -400V${strands[0].y}`;
    strands.forEach((s, i) => {
        const r = s.width / 2;
        const end = s.x + s.width;
        if (i % 2 === 0) {
            d += `V${s.y + r}A${r} ${r} 0 0 1 ${end} ${s.y + r}`;
        } else {
            const [before, after] = [strands[i - 1], strands[i + 1]];
            const root = Math.max(before.y + before.width / 2, after.y + after.width / 2);
            const y = Math.max(s.y - r, root);
            d += `V${y}A${r} ${r} 0 0 0 ${end} ${y}`;
        }
    });
    return `${d}V-400Z`;
}

/** A pale coat running ahead, and the full colour over it. */
export function makeLayers(width: number, view: number): [Strand[], Strand[]] {
    const reach = Math.min(250, view * 0.28);
    const pale = makeStrands(width, reach * 1.15, 500);
    pale.forEach((s) => { s.lead += 26; });
    return [pale, makeStrands(width, reach, 0)];
}
