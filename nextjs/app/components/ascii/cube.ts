/*
 * The puzzle cube in the about section: what colour every sticker is, the moves that change
 * it, and how a pointer on the page reaches a face. The stage draws it in characters (see CUBE_GLSL in
 * stageShader.ts) from what frame() hands over; CubePad.tsx feeds it drags and button presses.
 *
 * Stickers are indexed face * 9 + (u + 1) + 3 * (v + 1), where face = axis * 2 + (0 for the
 * positive side, 1 for the negative) and u, v are the cubie's coordinates (-1..1) along the
 * other two axes, in order. The shader works out the same index from where a ray lands.
 *
 * Turning follows the shader's convention: rot(a) takes the pair (a, b) to
 * (a cos - b sin, a sin + b cos), on (y, z) about x, (x, z) about y and (x, y) about z.
 */

export const CUBE_PITCH = 0.52;          // layer spacing
export const CUBE_HALF = 0.78;           // half the cube's width
// a long lens from far off: little perspective, so the grid's lines stay close to parallel and
// step evenly from one character cell to the next
export const CUBE_CAM = 7;               // the camera's distance
export const CUBE_FOCAL = 5.3;

export type Move = { axis: number; layer: number; dir: number };
export type Hit = { axis: number; sign: number; cell: Vec };
export type CubeSnapshot = { solved: boolean; moves: number; busy: boolean };
type Vec = [number, number, number];
type Turn = { move: Move; ms: number; counts: boolean };

const PAIR = [[1, 2], [0, 2], [0, 1]] as const;
const USER_MS = 210, SCRAMBLE_MS = 85, SOLVE_MS = 105;
const SCRAMBLE_MOVES = 20;
// nearly square on: the front face's rows and columns run along the character grid, with a
// narrow top and side to show it is a cube
const REST = { pitch: 0.5, yaw: 0.27 };
const PITCH_MAX = 1.25;

function rotate(v: Vec, axis: number, angle: number): Vec {
  const [i, j] = PAIR[axis], c = Math.cos(angle), s = Math.sin(angle);
  const out: Vec = [v[0], v[1], v[2]];
  out[i] = v[i] * c - v[j] * s;
  out[j] = v[i] * s + v[j] * c;
  return out;
}
/** A quarter turn about an axis, exact: (a, b) -> (-b, a) for dir 1. */
function quarter(v: Vec, axis: number, dir: number): Vec {
  const [i, j] = PAIR[axis];
  const out: Vec = [v[0], v[1], v[2]];
  out[i] = -dir * v[j] + 0;
  out[j] = dir * v[i] + 0;
  return out;
}
// camera space to the cube's own and back, as the shader's cubeSpace
const toCube = (v: Vec, pitch: number, yaw: number) => rotate(rotate(v, 0, pitch), 1, yaw);
const toView = (v: Vec, pitch: number, yaw: number) => rotate(rotate(v, 1, -yaw), 0, -pitch);

function stickerIndex(cell: Vec, axis: number, sign: number) {
  const [i, j] = PAIR[axis];
  return (axis * 2 + (sign > 0 ? 0 : 1)) * 9 + (cell[i] + 1) + 3 * (cell[j] + 1);
}

export function solvedCube() {
  return Int32Array.from({ length: 54 }, (_, i) => Math.floor(i / 9));
}

export function isSolved(state: Int32Array) {
  for (let i = 0; i < 54; i++) if (state[i] !== state[i - (i % 9)]) return false;
  return true;
}

/**
 * Turn a layer a quarter. While the shader animates the move by angle a, a point it shows at p
 * carries the sticker that sits at rot(a) p, so once a reaches dir * 90 degrees every place in
 * the layer takes the sticker a quarter turn away.
 */
export function applyMove(state: Int32Array, { axis, layer, dir }: Move) {
  const next = state.slice();
  for (let face = 0; face < 6; face++) {
    const ax = face >> 1, sign = face & 1 ? -1 : 1, [i, j] = PAIR[ax];
    for (let k = 0; k < 9; k++) {
      const cell: Vec = [0, 0, 0], normal: Vec = [0, 0, 0];
      cell[ax] = sign;
      cell[i] = (k % 3) - 1;
      cell[j] = Math.floor(k / 3) - 1;
      if (cell[axis] !== layer) continue;
      normal[ax] = sign;
      const n = quarter(normal, axis, dir);
      const from = n.findIndex(x => x !== 0);
      next[face * 9 + k] = state[stickerIndex(quarter(cell, axis, dir), from, n[from])];
    }
  }
  state.set(next);
}

const inverse = (m: Move): Move => ({ axis: m.axis, layer: m.layer, dir: -m.dir });
const same = (a: Move, b: Move) => a.axis === b.axis && a.layer === b.layer && a.dir === b.dir;

function randomMoves(count: number) {
  const out: Move[] = [];
  while (out.length < count) {
    const move = { axis: Math.floor(Math.random() * 3), layer: Math.random() < 0.5 ? -1 : 1, dir: Math.random() < 0.5 ? -1 : 1 };
    const prev = out[out.length - 1];
    if (prev && prev.axis === move.axis && prev.layer === move.layer) continue;
    out.push(move);
  }
  return out;
}

/** Which sticker is under (u, v): the anchor's own coordinates, -1..1 across it, v up. */
export function pick(u: number, v: number, pitch: number, yaw: number): Hit | null {
  const len = Math.hypot(u, v, CUBE_FOCAL);
  const ro = toCube([0, 0, -CUBE_CAM], pitch, yaw);
  const rd = toCube([u / len, v / len, CUBE_FOCAL / len], pitch, yaw);
  let near = -Infinity, far = Infinity, axis = 0;
  for (let k = 0; k < 3; k++) {
    const d = Math.abs(rd[k]) < 1e-6 ? 1e-6 : rd[k];
    const a = (-CUBE_HALF - ro[k]) / d, b = (CUBE_HALF - ro[k]) / d;
    if (Math.min(a, b) > near) { near = Math.min(a, b); axis = k; }
    far = Math.min(far, Math.max(a, b));
  }
  if (near > far || far < 0) return null;
  const cell = [0, 1, 2].map(k => Math.max(-1, Math.min(1, Math.floor((ro[k] + rd[k] * near) / CUBE_PITCH + 0.5)))) as Vec;
  const sign = rd[axis] > 0 ? -1 : 1;
  cell[axis] = sign;
  return { axis, sign, cell };
}

/**
 * The move a drag across a sticker asks for. The drag (screen px, y down) follows one of the
 * face's two edges; the layer through the sticker turns about the other, the way that carries
 * the face along with the finger.
 */
export function moveFromDrag(hit: Hit, dx: number, dy: number, pitch: number, yaw: number): Move | null {
  const [i, j] = PAIR[hit.axis];
  let along = -1, about = -1, score = 0;
  for (const [tangent, other] of [[i, j], [j, i]]) {
    const e: Vec = [0, 0, 0];
    e[tangent] = 1;
    const seen = toView(e, pitch, yaw);
    const s = dx * seen[0] - dy * seen[1];
    if (Math.abs(s) > Math.abs(score)) { score = s; along = tangent; about = other; }
  }
  if (along < 0) return null;
  // a +1 turn shows each point a quarter turn back from where its sticker started
  const normal: Vec = [0, 0, 0];
  normal[hit.axis] = hit.sign;
  const carried = quarter(normal, about, -1)[along];
  return { axis: about, layer: hit.cell[about], dir: carried * Math.sign(score) > 0 ? 1 : -1 };
}

function createCube() {
  const state = solvedCube();
  // every move since it was last solved, shortest first to undo: solving runs it backwards
  const history: Move[] = [];
  const queue: Turn[] = [];
  const listeners = new Set<() => void>();
  const view = { ...REST };
  const user = { pitch: 0, yaw: 0 };
  const twist = new Float32Array(3);
  let turning: (Turn & { start: number }) | null = null;
  let moves = 0, idle = 0, last = 0, hover = false, heldUntil = 0, stale = true;
  let snapshot: CubeSnapshot = { solved: false, moves: 0, busy: false };

  const record = (move: Move) => {
    const prev = history[history.length - 1];
    if (prev && same(prev, inverse(move))) history.pop(); else history.push(move);
  };
  const publish = () => {
    const busy = !!turning || queue.length > 0;
    const solved = !busy && isSolved(state);
    if (solved) history.length = 0;
    if (solved === snapshot.solved && moves === snapshot.moves && busy === snapshot.busy) return;
    snapshot = { solved, moves, busy };
    listeners.forEach(listener => listener());
  };

  // it starts scrambled, so there is something to solve
  for (const move of randomMoves(SCRAMBLE_MOVES)) { applyMove(state, move); record(move); }

  return {
    state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    snapshot: () => snapshot,
    view: () => view,
    /** True once since anything changed: the stage redraws at full rate while it is. */
    active() {
      const was = stale || !!turning || queue.length > 0;
      stale = false;
      return was;
    },
    /** The idle drift waits while a pointer is on the cube, and a little after it leaves. */
    hold(now: number, over?: boolean) {
      if (over !== undefined) hover = over;
      heldUntil = now + 3500;
    },
    turn(move: Move) {
      if (queue.length > 2 || queue.some(q => !q.counts) || (turning && !turning.counts)) return;
      queue.push({ move, ms: USER_MS, counts: true });
      stale = true;
      publish();
    },
    orbit(dyaw: number, dpitch: number) {
      user.yaw += dyaw;
      user.pitch = Math.max(-PITCH_MAX - REST.pitch, Math.min(PITCH_MAX - REST.pitch, user.pitch + dpitch));
      stale = true;
    },
    scramble() {
      queue.length = 0;
      for (const move of randomMoves(SCRAMBLE_MOVES)) queue.push({ move, ms: SCRAMBLE_MS, counts: false });
      moves = 0;
      stale = true;
      publish();
    },
    /** Runs every move since it was last solved backwards. */
    solve() {
      queue.length = 0;
      const pending = turning ? [...history, turning.move] : history;
      for (let k = pending.length - 1; k >= 0; k--) queue.push({ move: inverse(pending[k]), ms: SOLVE_MS, counts: false });
      moves = 0;
      stale = true;
      publish();
    },
    /** Advance to `now` (ms) and report what to draw. spin: the about section's scroll, in screens. */
    frame(now: number, spin: number, reduced: boolean) {
      const dt = Math.min(0.1, (now - (last || now)) / 1000);
      last = now;
      if (!reduced && !hover && now > heldUntil) idle += dt;
      if (!turning && queue.length) turning = { ...queue.shift()!, start: now };
      twist.fill(0);
      if (turning) {
        const p = reduced || turning.ms <= 0 ? 1 : (now - turning.start) / turning.ms;
        if (p >= 1) {
          applyMove(state, turning.move);
          record(turning.move);
          if (turning.counts) moves++;
          turning = null;
          stale = true;
          publish();
        } else {
          const e = p * p * (3 - 2 * p);
          twist.set([turning.move.axis, turning.move.layer, turning.move.dir * e * Math.PI / 2]);
        }
      }
      // it sways a little on its own, and scrolling turns it slowly
      view.pitch = REST.pitch + 0.05 * Math.sin(spin * 0.9 + idle * 0.27) + user.pitch;
      view.yaw = REST.yaw + 0.07 * Math.sin(idle * 0.35) + spin * 0.3 + user.yaw;
      return { pitch: view.pitch, yaw: view.yaw, twist, state };
    },
  };
}

export const cube = createCube();
