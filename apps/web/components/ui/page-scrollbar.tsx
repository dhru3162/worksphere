'use client';

import { useEffect, useRef } from 'react';

/** Desktop page scrollbar; touch devices retain their native scrolling UI. */
export function PageScrollbar() {
  const railRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = railRef.current;
    const thumb = thumbRef.current;
    if (!rail || !thumb) return;

    const root = document.documentElement;
    const pointer = window.matchMedia('(pointer: fine)');
    let frame = 0;
    let idleTimer = 0;
    let scrollRange = 0;
    let thumbTravel = 0;
    let thumbHeight = 0;
    let drag: { pointerId: number; y: number; scroll: number } | null = null;

    const activate = () => {
      rail.dataset.active = 'true';
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        if (!drag) delete rail.dataset.active;
      }, 900);
    };

    const update = () => {
      frame = 0;
      const viewport = window.innerHeight;
      const height = root.scrollHeight;
      const track = Math.max(0, viewport - 16);
      scrollRange = Math.max(0, height - viewport);
      thumbHeight = Math.min(track, Math.max(48, (viewport / height) * track));
      thumbTravel = track - thumbHeight;
      const locked = [root, document.body].some((element) =>
        ['hidden', 'clip'].includes(getComputedStyle(element).overflowY),
      );
      rail.hidden = !pointer.matches || scrollRange <= 0 || locked;
      thumb.style.height = `${thumbHeight}px`;
      const progress = scrollRange ? Math.min(1, Math.max(0, window.scrollY / scrollRange)) : 0;
      thumb.style.transform = `translate3d(0, ${8 + progress * thumbTravel}px, 0)`;
    };

    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const onScroll = () => {
      scheduleUpdate();
      activate();
    };
    const scrollTo = (top: number) => {
      window.scrollTo({ top: Math.max(0, Math.min(scrollRange, top)), behavior: 'instant' });
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      event.preventDefault();
      thumb.setPointerCapture(event.pointerId);
      drag = { pointerId: event.pointerId, y: event.clientY, scroll: window.scrollY };
      rail.dataset.dragging = 'true';
      activate();
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId || thumbTravel <= 0) return;
      scrollTo(drag.scroll + ((event.clientY - drag.y) / thumbTravel) * scrollRange);
    };
    const onPointerEnd = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointerId) return;
      drag = null;
      if (thumb.hasPointerCapture(event.pointerId)) thumb.releasePointerCapture(event.pointerId);
      delete rail.dataset.dragging;
      activate();
    };
    const onTrackClick = (event: PointerEvent) => {
      if (event.target !== rail || event.button !== 0 || thumbTravel <= 0) return;
      event.preventDefault();
      scrollTo(((event.clientY - 8 - thumbHeight / 2) / thumbTravel) * scrollRange);
      activate();
    };
    const onWheel = (event: WheelEvent) => {
      // The overlay must not swallow wheel scrolling when hovered.
      if (event.ctrlKey) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      scrollTo(window.scrollY + event.deltaY * unit);
    };
    const syncPointer = () => {
      root.classList.toggle('has-page-scrollbar', pointer.matches);
      scheduleUpdate();
    };

    const resizeObserver = new ResizeObserver(scheduleUpdate);
    resizeObserver.observe(document.body);
    resizeObserver.observe(root);
    const lockObserver = new MutationObserver(scheduleUpdate);
    lockObserver.observe(root, { attributes: true, attributeFilter: ['style', 'class'] });
    lockObserver.observe(document.body, { attributes: true, attributeFilter: ['style', 'class'] });
    pointer.addEventListener('change', syncPointer);
    window.addEventListener('resize', scheduleUpdate);
    window.addEventListener('scroll', onScroll, { passive: true });
    thumb.addEventListener('pointerdown', onPointerDown);
    thumb.addEventListener('pointermove', onPointerMove);
    thumb.addEventListener('pointerup', onPointerEnd);
    thumb.addEventListener('pointercancel', onPointerEnd);
    thumb.addEventListener('lostpointercapture', onPointerEnd);
    rail.addEventListener('pointerdown', onTrackClick);
    rail.addEventListener('wheel', onWheel, { passive: false });
    syncPointer();
    update();

    return () => {
      root.classList.remove('has-page-scrollbar');
      window.cancelAnimationFrame(frame);
      window.clearTimeout(idleTimer);
      resizeObserver.disconnect();
      lockObserver.disconnect();
      pointer.removeEventListener('change', syncPointer);
      window.removeEventListener('resize', scheduleUpdate);
      window.removeEventListener('scroll', onScroll);
      thumb.removeEventListener('pointerdown', onPointerDown);
      thumb.removeEventListener('pointermove', onPointerMove);
      thumb.removeEventListener('pointerup', onPointerEnd);
      thumb.removeEventListener('pointercancel', onPointerEnd);
      thumb.removeEventListener('lostpointercapture', onPointerEnd);
      rail.removeEventListener('pointerdown', onTrackClick);
      rail.removeEventListener('wheel', onWheel);
    };
  }, []);

  return (
    <div ref={railRef} className="page-scrollbar" aria-hidden="true" hidden>
      <div ref={thumbRef} className="page-scrollbar-thumb" />
    </div>
  );
}
