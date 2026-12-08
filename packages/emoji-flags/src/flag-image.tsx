"use client";

import { useState } from "react";
import styles from "./flag-image.module.scss";

export interface FlagImageProps {
  unicode: string;
  src: string;
  label: string;
  className?: string;
}

export function FlagImage({ unicode, src, label, className }: FlagImageProps) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{unicode}</>;
  return (
    <img
      src={src}
      alt={label}
      width={24}
      height={24}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={[styles.flag, className].filter(Boolean).join(" ")}
      onError={() => setFailed(true)}
    />
  );
}
