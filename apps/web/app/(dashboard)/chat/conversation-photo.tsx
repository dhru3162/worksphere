"use client";

import { Image as ImageIcon } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { apiClientBlob } from "../../../lib/api-client";
import styles from "./chat.module.scss";

let visibilityObserver: IntersectionObserver | undefined;
const visibleCallbacks = new Map<Element, () => void>();

function onVisible(element: Element, load: () => void) {
  if (typeof IntersectionObserver === "undefined") {
    load();
    return () => {};
  }
  visibilityObserver ??= new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        const onEnter = visibleCallbacks.get(target);
        visibleCallbacks.delete(target);
        visibilityObserver?.unobserve(target);
        onEnter?.();
      }
    },
    { rootMargin: "100px" },
  );
  visibleCallbacks.set(element, load);
  visibilityObserver.observe(element);
  return () => {
    visibleCallbacks.delete(element);
    visibilityObserver?.unobserve(element);
  };
}

export function ConversationPhoto({
  endpoint,
  version,
  large,
  fallback,
}: {
  endpoint: string;
  version?: string | null;
  large?: boolean;
  fallback?: ReactNode;
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [image, setImage] = useState<{ version: string; src: string }>();
  useEffect(() => {
    if (!version || !anchor.current) return;
    const request = new AbortController();
    let url: string | undefined;
    const cancelVisibility = onVisible(anchor.current, () => {
      void apiClientBlob(endpoint + "/" + encodeURIComponent(version), {
        signal: request.signal,
        reportConnectivity: false,
      })
        .then((blob) => {
          if (request.signal.aborted || blob.type !== "image/webp") return;
          url = URL.createObjectURL(blob);
          setImage({ version, src: url });
        })
        .catch(() => {});
    });
    return () => {
      cancelVisibility();
      request.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [endpoint, version]);

  return (
    <span
      ref={anchor}
      className={`${styles.conversationPhoto} ${large ? styles.largeConversationPhoto : ""}`}
      aria-hidden="true"
    >
      {image && version === image.version ? (
        <Image src={image.src} alt="" width={160} height={160} unoptimized />
      ) : (
        (fallback ?? <ImageIcon className="size-5" />)
      )}
    </span>
  );
}
