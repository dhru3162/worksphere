"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { useTheme } from "../theme/theme-provider";

export type AuthSyncWave = (accent?: boolean) => void;

export function AuthBackground({
  waveRef,
}: {
  waveRef: RefObject<AuthSyncWave | null>;
}) {
  const { resolvedTheme } = useTheme();
  // Sync wave ref to be called by canvas
  const triggerSyncWaveRef = waveRef;

  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  // Canvas Grid & Proximity Animation
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cursorRingRef = useRef<HTMLDivElement | null>(null);
  const cursorDotRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const DOT_SPACING = 32;
    const GUIDE_SPACING = 160;
    const CURSOR_RADIUS = 160;
    const BEAM_SEGMENT_GLOW_RADIUS = 22;
    const BEAM_TIP_GLOW_RADIUS = 32;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let worldHeight =
      document.documentElement.scrollHeight || window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    let dotFill = "rgba(255, 255, 255, 0.085)";
    let guideStroke = "rgba(255, 255, 255, 0.036)";
    let neutralRgb = "244, 244, 245";
    let accentRgb = "226, 99, 61";

    function syncThemeColors() {
      const styles = getComputedStyle(document.documentElement);
      dotFill =
        styles.getPropertyValue("--grid-dot-rgba").trim() ||
        (resolvedTheme === "dark"
          ? "rgba(255, 255, 255, 0.085)"
          : "rgba(24, 24, 27, 0.09)");
      guideStroke =
        styles.getPropertyValue("--grid-guide-rgba").trim() ||
        (resolvedTheme === "dark"
          ? "rgba(255, 255, 255, 0.036)"
          : "rgba(24, 24, 27, 0.04)");
      neutralRgb =
        styles.getPropertyValue("--pulse-neutral-rgb").trim() ||
        (resolvedTheme === "dark" ? "244, 244, 245" : "20, 20, 22");
      accentRgb =
        styles.getPropertyValue("--pulse-accent-rgb").trim() ||
        (resolvedTheme === "dark" ? "226, 99, 61" : "200, 75, 40");
    }

    syncThemeColors();

    const pointer = {
      targetX: -999,
      targetY: -999,
      cx: -999,
      cy: -999,
      active: false,
      alpha: 0,
    };

    function updateDimensions() {
      worldHeight = Math.max(
        document.documentElement.scrollHeight,
        document.body ? document.body.scrollHeight : 0,
        window.innerHeight,
      );
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      updateDimensions();
      if (!canvas) return;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      // A static grid still needs repainting after the canvas dimensions change.
      if (reducedMotion) draw();
    }

    window.addEventListener("resize", resize, { passive: true });
    const observer = new ResizeObserver(resize);
    observer.observe(document.body);

    interface Beam {
      isHorizontal: boolean;
      dir: number;
      trackPos: number;
      pos: number;
      tailLength: number;
      speed: number;
      isAccent: boolean;
      maxAlpha: number;
      isBurst: boolean;
    }

    const beams: Beam[] = [];
    const MAX_AMBIENT_BEAMS = 8;

    function spawnBeam(options: Partial<Beam> = {}) {
      updateDimensions();
      const cols = Math.max(2, Math.floor(width / GUIDE_SPACING));
      const rows = Math.max(2, Math.floor(worldHeight / GUIDE_SPACING));
      const isHorizontal =
        typeof options.isHorizontal === "boolean"
          ? options.isHorizontal
          : Math.random() > 0.45;
      const dir =
        typeof options.dir === "number"
          ? options.dir
          : Math.random() > 0.5
            ? 1
            : -1;
      const trackIndex =
        typeof options.trackPos === "number"
          ? Math.floor(options.trackPos / GUIDE_SPACING)
          : Math.floor(Math.random() * (isHorizontal ? rows : cols)) + 1;

      const trackPos = trackIndex * GUIDE_SPACING;
      const span = isHorizontal ? width : worldHeight;
      const tailLength = options.tailLength || 115 + Math.random() * 95;
      const speed = options.speed || 1.35 + Math.random() * 1.15;
      const isAccent =
        typeof options.isAccent === "boolean"
          ? options.isAccent
          : Math.random() < 0.34;

      beams.push({
        isHorizontal,
        dir,
        trackPos,
        pos: dir === 1 ? -tailLength * 0.4 : span + tailLength * 0.4,
        tailLength,
        speed,
        isAccent,
        maxAlpha: isAccent ? 0.24 : 0.14,
        isBurst: Boolean(options.isBurst),
      });
    }

    for (let i = 0; i < MAX_AMBIENT_BEAMS; i++) {
      spawnBeam();
      const last = beams[beams.length - 1];
      if (!last) continue;
      const span = last.isHorizontal ? width : worldHeight;
      last.pos = Math.random() * span;
    }

    function triggerSyncWave(accentBurst = true) {
      if (reducedMotion) return;
      updateDimensions();
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const cols = Math.max(2, Math.floor(width / GUIDE_SPACING));
      const viewportMidWorldY = scrollY + height * 0.45;
      const midRow = Math.max(1, Math.round(viewportMidWorldY / GUIDE_SPACING));
      const midCol = Math.max(1, Math.round(cols * 0.5));

      spawnBeam({
        isHorizontal: true,
        dir: 1,
        trackPos: midRow * GUIDE_SPACING,
        speed: 3.6,
        tailLength: 195,
        isAccent: accentBurst,
        isBurst: true,
      });
      spawnBeam({
        isHorizontal: true,
        dir: -1,
        trackPos: (midRow + 1) * GUIDE_SPACING,
        speed: 3.4,
        tailLength: 175,
        isAccent: false,
        isBurst: true,
      });
      spawnBeam({
        isHorizontal: false,
        dir: 1,
        trackPos: midCol * GUIDE_SPACING,
        speed: 3.5,
        tailLength: 185,
        isAccent: accentBurst,
        isBurst: true,
      });
    }

    triggerSyncWaveRef.current = triggerSyncWave;

    let animId: number;

    function draw() {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const scrollX = window.scrollX || window.pageXOffset || 0;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      updateDimensions();

      if (pointer.active) {
        if (pointer.cx < -500) {
          pointer.cx = pointer.targetX;
          pointer.cy = pointer.targetY;
        } else {
          pointer.cx += (pointer.targetX - pointer.cx) * 0.18;
          pointer.cy += (pointer.targetY - pointer.cy) * 0.18;
        }
        pointer.alpha += (1 - pointer.alpha) * 0.14;
      } else {
        pointer.alpha += (0 - pointer.alpha) * 0.1;
      }

      const worldCursorX = pointer.cx + scrollX;
      const worldCursorY = pointer.cy + scrollY;

      // 1. Structural Grid lines
      const firstGuideX = Math.floor(scrollX / GUIDE_SPACING) * GUIDE_SPACING;
      const firstGuideY = Math.floor(scrollY / GUIDE_SPACING) * GUIDE_SPACING;

      ctx.strokeStyle = guideStroke;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (
        let wx = firstGuideX;
        wx <= scrollX + width + GUIDE_SPACING;
        wx += GUIDE_SPACING
      ) {
        if (wx < GUIDE_SPACING) continue;
        const sx = wx - scrollX + 0.5;
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, height);
      }
      for (
        let wy = firstGuideY;
        wy <= scrollY + height + GUIDE_SPACING;
        wy += GUIDE_SPACING
      ) {
        if (wy < GUIDE_SPACING) continue;
        const sy = wy - scrollY + 0.5;
        ctx.moveTo(0, sy);
        ctx.lineTo(width, sy);
      }
      ctx.stroke();

      // 2. Advance beams
      let ambientCount = 0;
      const activeVisibleBeams: Array<{
        isHorizontal: boolean;
        trackScreen: number;
        headScreen: number;
        tailScreen: number;
        minSeg: number;
        maxSeg: number;
        isAccent: boolean;
        maxAlpha: number;
      }> = [];

      for (let i = beams.length - 1; i >= 0; i--) {
        const b = beams[i];
        if (!b) continue;
        if (!b.isBurst) ambientCount++;

        b.pos += b.speed * b.dir;
        const span = b.isHorizontal ? width : worldHeight;

        const head = b.pos;
        const tail = b.pos - b.dir * b.tailLength;

        if ((b.dir === 1 && tail > span + 60) || (b.dir === -1 && tail < -60)) {
          beams.splice(i, 1);
          continue;
        }

        if (b.isHorizontal) {
          const screenY = b.trackPos - scrollY;
          if (
            screenY >= -BEAM_TIP_GLOW_RADIUS &&
            screenY <= height + BEAM_TIP_GLOW_RADIUS
          ) {
            activeVisibleBeams.push({
              isHorizontal: true,
              trackScreen: screenY,
              headScreen: head - scrollX,
              tailScreen: tail - scrollX,
              minSeg: Math.min(head - scrollX, tail - scrollX),
              maxSeg: Math.max(head - scrollX, tail - scrollX),
              isAccent: b.isAccent,
              maxAlpha: b.maxAlpha,
            });
          }
        } else {
          const screenX = b.trackPos - scrollX;
          if (
            screenX >= -BEAM_TIP_GLOW_RADIUS &&
            screenX <= width + BEAM_TIP_GLOW_RADIUS
          ) {
            const headScreenY = head - scrollY;
            const tailScreenY = tail - scrollY;
            activeVisibleBeams.push({
              isHorizontal: false,
              trackScreen: screenX,
              headScreen: headScreenY,
              tailScreen: tailScreenY,
              minSeg: Math.min(headScreenY, tailScreenY),
              maxSeg: Math.max(headScreenY, tailScreenY),
              isAccent: b.isAccent,
              maxAlpha: b.maxAlpha,
            });
          }
        }
      }

      if (ambientCount < MAX_AMBIENT_BEAMS && Math.random() < 0.05) {
        spawnBeam();
      }

      // 3. Dot lattice
      const firstDotX = Math.floor(scrollX / DOT_SPACING) * DOT_SPACING;
      const firstDotY = Math.floor(scrollY / DOT_SPACING) * DOT_SPACING;

      ctx.fillStyle = dotFill;
      for (
        let wx = firstDotX;
        wx <= scrollX + width + DOT_SPACING;
        wx += DOT_SPACING
      ) {
        if (wx < DOT_SPACING) continue;
        const sx = wx - scrollX;

        for (
          let wy = firstDotY;
          wy <= scrollY + height + DOT_SPACING;
          wy += DOT_SPACING
        ) {
          if (wy < DOT_SPACING) continue;
          const sy = wy - scrollY;

          let bestBoost = 0;
          let boostAccent = false;

          if (pointer.alpha > 0.02) {
            const dist = Math.hypot(wx - worldCursorX, wy - worldCursorY);
            if (dist < CURSOR_RADIUS) {
              const factor = (1 - dist / CURSOR_RADIUS) * pointer.alpha;
              if (factor > bestBoost) {
                bestBoost = factor;
                boostAccent = factor > 0.45;
              }
            }
          }

          for (let bi = 0; bi < activeVisibleBeams.length; bi++) {
            const vb = activeVisibleBeams[bi];
            if (!vb) continue;
            const perpDist = vb.isHorizontal
              ? Math.abs(sy - vb.trackScreen)
              : Math.abs(sx - vb.trackScreen);

            if (perpDist <= BEAM_TIP_GLOW_RADIUS) {
              const alongCoord = vb.isHorizontal ? sx : sy;
              const tipDist = Math.hypot(
                sx - (vb.isHorizontal ? vb.headScreen : vb.trackScreen),
                sy - (vb.isHorizontal ? vb.trackScreen : vb.headScreen),
              );

              if (tipDist < BEAM_TIP_GLOW_RADIUS) {
                const tipFactor =
                  Math.pow(1 - tipDist / BEAM_TIP_GLOW_RADIUS, 1.5) * 0.65;
                if (tipFactor > bestBoost) {
                  bestBoost = tipFactor;
                  boostAccent = vb.isAccent || tipFactor > 0.38;
                }
              }

              if (
                perpDist <= BEAM_SEGMENT_GLOW_RADIUS &&
                alongCoord >= vb.minSeg - 8 &&
                alongCoord <= vb.maxSeg + 8
              ) {
                const segLen = Math.max(
                  1,
                  Math.abs(vb.headScreen - vb.tailScreen),
                );
                const distFromHead = Math.abs(vb.headScreen - alongCoord);
                const tailFalloff = Math.max(
                  0.15,
                  1 - distFromHead / (segLen + 8),
                );
                const radialFalloff = 1 - perpDist / BEAM_SEGMENT_GLOW_RADIUS;
                const segFactor = radialFalloff * tailFalloff * 0.55;

                if (segFactor > bestBoost) {
                  bestBoost = segFactor;
                  boostAccent = vb.isAccent;
                }
              }
            }
          }

          if (bestBoost > 0.02) {
            const clamped = Math.min(0.85, bestBoost);
            const rgb = boostAccent ? accentRgb : neutralRgb;
            const coreSize = 1.2 + clamped * 0.85;
            const halfCore = coreSize * 0.5;

            ctx.fillStyle = `rgba(${rgb}, ${Math.min(0.68, 0.18 + clamped * 0.48).toFixed(3)})`;
            ctx.fillRect(
              sx - halfCore + 0.5,
              sy - halfCore + 0.5,
              coreSize,
              coreSize,
            );
            ctx.fillStyle = dotFill;
          } else {
            ctx.fillRect(sx, sy, 1, 1);
          }
        }
      }

      // 4. Vector Tethers & Crosshair Micro-Reticle
      if (pointer.alpha > 0.02) {
        const baseGx = Math.floor(worldCursorX / GUIDE_SPACING) * GUIDE_SPACING;
        const baseGy = Math.floor(worldCursorY / GUIDE_SPACING) * GUIDE_SPACING;

        for (let ix = 0; ix <= 1; ix++) {
          for (let iy = 0; iy <= 1; iy++) {
            const gx = baseGx + ix * GUIDE_SPACING;
            const gy = baseGy + iy * GUIDE_SPACING;
            if (gx < GUIDE_SPACING || gy < GUIDE_SPACING) continue;

            const dist = Math.hypot(gx - worldCursorX, gy - worldCursorY);
            if (dist < CURSOR_RADIUS * 1.25) {
              const screenGx = gx - scrollX;
              const screenGy = gy - scrollY;
              const tetherAlpha =
                (1 - dist / (CURSOR_RADIUS * 1.25)) * pointer.alpha * 0.34;
              ctx.strokeStyle = `rgba(${accentRgb}, ${tetherAlpha.toFixed(3)})`;
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(pointer.cx, pointer.cy);
              ctx.lineTo(screenGx + 0.5, screenGy + 0.5);
              ctx.stroke();

              ctx.fillStyle = `rgba(${accentRgb}, ${(tetherAlpha * 1.8).toFixed(3)})`;
              ctx.fillRect(screenGx - 1, screenGy - 1, 3, 3);
            }
          }
        }

        const rx = Math.round(pointer.cx) + 0.5;
        const ry = Math.round(pointer.cy) + 0.5;
        const retAlpha = (0.42 * pointer.alpha).toFixed(3);
        ctx.strokeStyle = `rgba(${accentRgb}, ${retAlpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(rx - 9, ry);
        ctx.lineTo(rx - 3, ry);
        ctx.moveTo(rx + 3, ry);
        ctx.lineTo(rx + 9, ry);
        ctx.moveTo(rx, ry - 9);
        ctx.lineTo(rx, ry - 3);
        ctx.moveTo(rx, ry + 3);
        ctx.lineTo(rx, ry + 9);
        ctx.moveTo(rx + 12, ry - 3);
        ctx.lineTo(rx + 12, ry + 3);
        ctx.moveTo(rx - 3, ry + 12);
        ctx.lineTo(rx + 3, ry + 12);
        ctx.stroke();
      }

      // 5. Beams
      ctx.save();
      for (let i = 0; i < activeVisibleBeams.length; i++) {
        const vb = activeVisibleBeams[i];
        if (!vb) continue;
        const rgb = vb.isAccent ? accentRgb : neutralRgb;

        const x1 = vb.isHorizontal ? vb.tailScreen : vb.trackScreen + 0.5;
        const y1 = vb.isHorizontal ? vb.trackScreen + 0.5 : vb.tailScreen;
        const x2 = vb.isHorizontal ? vb.headScreen : vb.trackScreen + 0.5;
        const y2 = vb.isHorizontal ? vb.trackScreen + 0.5 : vb.headScreen;

        const coreGrad = ctx.createLinearGradient(x1, y1, x2, y2);
        coreGrad.addColorStop(0, `rgba(${rgb}, 0)`);
        coreGrad.addColorStop(
          0.65,
          `rgba(${rgb}, ${(vb.maxAlpha * 0.55).toFixed(3)})`,
        );
        coreGrad.addColorStop(1, `rgba(${rgb}, ${vb.maxAlpha.toFixed(3)})`);

        ctx.strokeStyle = coreGrad;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.fillStyle = `rgba(${rgb}, ${Math.min(0.55, vb.maxAlpha * 1.9).toFixed(3)})`;
        ctx.fillRect(x2 - 1, y2 - 1, 2, 2);
      }
      ctx.restore();

      if (!reducedMotion) animId = requestAnimationFrame(draw);
    }

    resize();
    if (!reducedMotion) animId = requestAnimationFrame(draw);

    // Precision Cursor Follower (Fine pointer only)
    const ringEl = cursorRingRef.current;
    const dotEl = cursorDotRef.current;
    const isFinePointer =
      !reducedMotion && window.matchMedia("(pointer: fine)").matches;

    let ringX = -100;
    let ringY = -100;
    let dotX = -100;
    let dotY = -100;
    let isHovering = false;
    let cursorAnimId: number;

    const onPointerMove = (e: PointerEvent) => {
      pointer.targetX = e.clientX;
      pointer.targetY = e.clientY;
      pointer.active = true;

      dotX = e.clientX;
      dotY = e.clientY;

      if (ringEl && dotEl && isFinePointer) {
        ringEl.classList.add("is-visible");
        dotEl.classList.add("is-visible");

        const target = (e.target as HTMLElement | null)?.closest?.(
          "[data-interactive], button, input, a, label",
        );
        const nextHover = Boolean(target);
        if (nextHover !== isHovering) {
          isHovering = nextHover;
          ringEl.classList.toggle("is-hovering", isHovering);
        }
      }
    };

    const onMouseLeave = () => {
      pointer.active = false;
      if (ringEl && dotEl) {
        ringEl.classList.remove("is-visible");
        dotEl.classList.remove("is-visible");
      }
    };

    if (isFinePointer) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      document.addEventListener("mouseleave", onMouseLeave);

      const animateFollower = () => {
        const ringSize = isHovering ? 42 : 28;
        const half = ringSize * 0.5;

        if (ringX < -50) {
          ringX = dotX;
          ringY = dotY;
        } else {
          ringX += (dotX - ringX) * 0.22;
          ringY += (dotY - ringY) * 0.22;
        }

        if (ringEl && dotEl) {
          ringEl.style.transform = `translate3d(${(ringX - half).toFixed(1)}px, ${(ringY - half).toFixed(1)}px, 0)`;
          dotEl.style.transform = `translate3d(${(dotX - 2).toFixed(1)}px, ${(dotY - 2).toFixed(1)}px, 0)`;
        }

        cursorAnimId = requestAnimationFrame(animateFollower);
      };

      cursorAnimId = requestAnimationFrame(animateFollower);
    }

    return () => {
      cancelAnimationFrame(animId);
      triggerSyncWaveRef.current = null;
      if (cursorAnimId) cancelAnimationFrame(cursorAnimId);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onMouseLeave);
    };
  }, [resolvedTheme, reducedMotion, triggerSyncWaveRef]);

  return (
    <>
      <canvas
        id="bg-canvas"
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-0 block size-full"
        aria-hidden="true"
      />
      <div
        className="cursor-ring pointer-events-none fixed top-0 left-0 z-[9998] size-7 rounded-full border border-border-strong bg-transparent opacity-0 will-change-[transform,width,height,opacity] transition-[opacity,width,height,border-color,background-color] duration-[220ms] ease-[var(--ease-spring)] [&.is-visible]:opacity-100 [&.is-hovering]:size-[42px] [&.is-hovering]:border-brand [&.is-hovering]:bg-brand-soft motion-reduce:hidden [@media(pointer:coarse)]:hidden"
        ref={cursorRingRef}
        aria-hidden="true"
      />
      <div
        className="cursor-dot pointer-events-none fixed top-0 left-0 z-[9998] size-1 rounded-full bg-brand opacity-0 will-change-[transform,opacity] transition-opacity duration-[220ms] [&.is-visible]:opacity-100 motion-reduce:hidden [@media(pointer:coarse)]:hidden"
        ref={cursorDotRef}
        aria-hidden="true"
      />
    </>
  );
}
