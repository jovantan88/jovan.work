"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import { cube, moveFromDrag, pick, type Hit } from "./cube";
import styles from "./site.module.css";

/**
 * Where the stage draws the puzzle cube, and how you play with it: drag across a sticker to
 * turn its layer, drag beside the cube (or use the arrow keys) to turn the whole thing round.
 * A mouse can always reach it. A finger scrolls the page past it until the cube is tapped
 * or scrambled; after that it takes every drag, until a touch lands somewhere else.
 */

const DRAG_PX = 12;            // how far a drag goes before it counts as a move
const ORBIT = 0.009;           // radians per px

type Drag = { id: number; x: number; y: number; hit: Hit | null; moved: boolean; done: boolean };

export default function CubePad() {
  const snap = useSyncExternalStore(cube.subscribe, cube.snapshot, cube.snapshot);
  const pad = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [live, setLive] = useState(false);

  // a touch anywhere else hands scrolling back to the page
  useEffect(() => {
    if (!live) return;
    const away = (event: globalThis.PointerEvent) => {
      if (event.target instanceof Node && !pad.current?.parentElement?.contains(event.target)) setLive(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [live]);

  function onDown(event: PointerEvent<HTMLDivElement>) {
    const el = pad.current;
    if (!el || drag.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    const r = el.getBoundingClientRect();
    const half = Math.min(r.width, r.height) / 2;
    const u = (event.clientX - r.left - r.width / 2) / half, v = -(event.clientY - r.top - r.height / 2) / half;
    const { pitch, yaw } = cube.view();
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, hit: pick(u, v, pitch, yaw), moved: false, done: false };
    el.setPointerCapture(event.pointerId);
    cube.hold(performance.now(), true);
  }

  function onMove(event: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = event.clientX - d.x, dy = event.clientY - d.y;
    cube.hold(performance.now());
    if (!d.hit) {
      // beside the cube: turn the whole thing with the drag
      if (dx || dy) d.moved = true;
      cube.orbit(-dx * ORBIT, -dy * ORBIT);
      d.x = event.clientX;
      d.y = event.clientY;
    } else if (!d.done && Math.hypot(dx, dy) > DRAG_PX) {
      d.moved = d.done = true;
      const { pitch, yaw } = cube.view();
      const move = moveFromDrag(d.hit, dx, dy, pitch, yaw);
      if (move) cube.turn(move);
    }
  }

  function onUp(event: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    drag.current = null;
    if (event.pointerType !== "mouse") {
      cube.hold(performance.now(), false);
      if (!d.moved) setLive(true);
    }
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = 0.2;
    if (event.key === "ArrowLeft") cube.orbit(step, 0);
    else if (event.key === "ArrowRight") cube.orbit(-step, 0);
    else if (event.key === "ArrowUp") cube.orbit(0, step);
    else if (event.key === "ArrowDown") cube.orbit(0, -step);
    else return;
    event.preventDefault();
    cube.hold(performance.now());
  }

  const status = snap.busy ? "turning"
    : snap.solved ? (snap.moves ? `solved in ${snap.moves} ${snap.moves === 1 ? "move" : "moves"}` : "solved")
    : snap.moves ? `${snap.moves} ${snap.moves === 1 ? "move" : "moves"}` : "scrambled";

  return (
    <div className={styles.cubePad}>
      <div
        ref={pad}
        className={styles.cube}
        data-anchor="cube"
        data-live={live ? "" : undefined}
        role="img"
        aria-label="A puzzle cube. Drag a sticker to turn its layer; drag beside the cube, or use the arrow keys, to turn it round."
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerEnter={event => { if (event.pointerType === "mouse") cube.hold(performance.now(), true); }}
        onPointerLeave={event => { if (event.pointerType === "mouse" && !drag.current) cube.hold(performance.now(), false); }}
        onKeyDown={onKey}
      />
      <div className={styles.cubeBar}>
        <button type="button" onClick={() => { setLive(true); cube.scramble(); }}>scramble</button>
        <button type="button" onClick={() => cube.solve()} disabled={snap.solved}>solve it for me</button>
        <span role="status">{status}</span>
      </div>
      <p className={styles.cubeHint}>
        <span className={styles.cubeHintTouch}>tap the cube to play, then </span>drag a sticker to turn its layer, or drag beside the cube to turn it round.
      </p>
    </div>
  );
}
