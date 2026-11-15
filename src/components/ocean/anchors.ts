import { shelfHeight, WALL_X, wallOffset } from './terrain';

export type V3 = [number, number, number];

/** Landmarks along the dive, one per homepage section, in page order along the camera's path. */
const reef = (x: number, z: number): V3 => [x, shelfHeight(x, z), z];
const add = ([x, y, z]: V3, dx: number, dy: number, dz = 0): V3 => [x + dx, y + dy, z + dz];

/** Counts of skill groups and jobs in lib/data.ts, one coral each. */
export const SKILL_COUNT = 3;
export const JOB_COUNT = 6;

/** A big brain coral just under the surface. */
export const ABOUT_SPOT = reef(28, -5);

/** One coral per skill group along the reef glide. */
export const skillSpot = (i: number) => reef(52 + i * 12, i % 2 ? -6 : 6);

/** A point `out` units in front of the cliff face. */
const wall = (y: number, z: number, out: number): V3 => [WALL_X + wallOffset(y, z) + out, y, z];

/**
 * The cliff is a timeline, newest at the top: a table coral per job, then the achievement's pearl clam
 * and, oldest, the education anchor.
 */
export const experienceSpot = (i: number): V3 => wall(-30 - i * 10.6, i % 2 ? -6 : 0, 1);
export const ACHIEVEMENT_SPOT = wall(-94, 0, 1);
export const EDUCATION_SPOT = wall(-105, -6, 1);

/** One jellyfish per featured project, out in open water past the cliff. */
export const projectSpot = (i: number): V3 => [114, -113 - i * 5.5, i % 2 ? 13 : 3];

export const BOTTLE_SPOT: V3 = [102, -128, -4];

/** The clam sits on a ledge at ACHIEVEMENT_SPOT, opening away from the wall; its pearl is here. */
export const CLAM_SCALE = 1.4;
export const PEARL_SPOT = add(ACHIEVEMENT_SPOT, 1.0 * CLAM_SCALE, 0.25 * CLAM_SCALE);
