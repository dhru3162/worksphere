"use client";

import { useRef, useState, type DragEvent } from "react";

const hasFiles = (event: DragEvent) =>
  Array.from(event.dataTransfer.types).includes("Files");

export function useFileDrop(accept: (files: File[]) => void, disabled = false) {
  const depth = useRef(0);
  const [over, setOver] = useState(false);

  return {
    over: over && !disabled,
    handlers: {
      onDragEnter(event: DragEvent) {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.stopPropagation();
        depth.current++;
        setOver(true);
      },
      onDragOver(event: DragEvent) {
        if (!hasFiles(event)) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = disabled ? "none" : "copy";
      },
      onDragLeave(event: DragEvent) {
        if (!depth.current) return;
        event.stopPropagation();
        if (--depth.current === 0) setOver(false);
      },
      onDrop(event: DragEvent) {
        const files = Array.from(event.dataTransfer.files);
        if (!files.length && !hasFiles(event)) return;
        event.preventDefault();
        event.stopPropagation();
        depth.current = 0;
        setOver(false);
        if (!disabled && files.length) accept(files);
      },
    },
  };
}
