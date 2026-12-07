// ==========================================================
// water.ts: buttons that float as if on water. Moving the mouse near
// one pushes it gently along, like wind on a pond, and it bobs back.
// One shared animation loop runs only while something is moving.
// ==========================================================
import { calmMotion } from "../settings.svelte";

/** How far the wind reaches, in px. */
const REACH = 120;
/** At most this far from home, in px, and this tilted, in degrees. */
const MAX_DRIFT = 6;
const MAX_TILT = 2.5;
/** The water: how hard it pulls back, and how much each frame keeps. */
const PULL = 0.07;
const KEEP = 0.86;

interface Floater {
  el: HTMLElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const floaters = new Set<Floater>();
let frame = 0;
let last: { x: number; y: number; t: number } | null = null;

function step(): void {
  let moving = false;
  for (const f of floaters) {
    f.vx = (f.vx - f.x * PULL) * KEEP;
    f.vy = (f.vy - f.y * PULL) * KEEP;
    f.x = clamp(f.x + f.vx, MAX_DRIFT);
    f.y = clamp(f.y + f.vy, MAX_DRIFT);
    const resting =
      Math.abs(f.x) + Math.abs(f.y) + Math.abs(f.vx) + Math.abs(f.vy) < 0.02;
    if (resting) {
      f.x = f.y = f.vx = f.vy = 0;
      f.el.style.translate = "";
      f.el.style.rotate = "";
    } else {
      moving = true;
      f.el.style.translate = `${f.x.toFixed(2)}px ${f.y.toFixed(2)}px`;
      f.el.style.rotate = `${((f.x / MAX_DRIFT) * MAX_TILT).toFixed(2)}deg`;
    }
  }
  frame = moving ? requestAnimationFrame(step) : 0;
}

const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));

function onMove(event: PointerEvent): void {
  if (event.pointerType !== "mouse" || calmMotion()) return;
  const now = performance.now();
  const prev = last;
  last = { x: event.clientX, y: event.clientY, t: now };
  if (!prev || now - prev.t > 100) return; // the mouse just woke up
  // The wind: the mouse's speed, in px per frame
  const dt = Math.max(1, now - prev.t) / 16;
  const wx = (event.clientX - prev.x) / dt;
  const wy = (event.clientY - prev.y) / dt;
  for (const f of floaters) {
    const box = f.el.getBoundingClientRect();
    const dx = event.clientX - (box.left + box.width / 2);
    const dy = event.clientY - (box.top + box.height / 2);
    // Distance from the button's edge, not its centre
    const gap = Math.hypot(
      Math.max(0, Math.abs(dx) - box.width / 2),
      Math.max(0, Math.abs(dy) - box.height / 2),
    );
    if (gap > REACH) continue;
    const strength = 0.05 * (1 - gap / REACH) ** 2;
    f.vx += wx * strength;
    f.vy += wy * strength;
  }
  if (!frame) frame = requestAnimationFrame(step);
}

/** Svelte action: `<button use:float>`. */
export function float(el: HTMLElement): { destroy(): void } {
  if (floaters.size === 0)
    window.addEventListener("pointermove", onMove, { passive: true });
  const f: Floater = { el, x: 0, y: 0, vx: 0, vy: 0 };
  floaters.add(f);
  return {
    destroy() {
      floaters.delete(f);
      if (floaters.size === 0)
        window.removeEventListener("pointermove", onMove);
    },
  };
}
