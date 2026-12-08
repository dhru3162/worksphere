"use client";

import Image from "next/image";
import {
  Download,
  Eye,
  FileText,
  LoaderCircle,
  Maximize,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Modal } from "worksphere-ui/modal";
import { apiClient } from "../../../lib/api-client";
import styles from "./chat.module.scss";

export type Attachment = {
  id: string;
  fileName: string;
  mimeType?: string;
  size: number;
  preview?: string;
};

const images = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);
const videos = new Set([
  "video/mp4",
  "video/webm",
  "video/ogg",
  "video/quicktime",
]);

function fileSize(size: number) {
  return size >= 1024 ** 2
    ? `${(size / 1024 ** 2).toFixed(1)} MB`
    : `${Math.max(1, Math.round(size / 1024))} KB`;
}

export function ChatAttachment({
  file,
  endpoint,
  apiBase,
  highlight,
}: {
  file: Attachment;
  endpoint: string;
  apiBase: string;
  highlight?: (text: string) => ReactNode;
}) {
  const photo = images.has(file.mimeType ?? "");
  const video = videos.has(file.mimeType ?? "");
  const [legacyPreview, setLegacyPreview] = useState<string>();
  const candidate = file.preview ?? legacyPreview;
  const preview =
    candidate && /^data:image\/webp;base64,[A-Za-z0-9+/]+=*$/.test(candidate)
      ? candidate
      : undefined;
  const photoRequest = useRef<AbortController | null>(null);
  const photoObjectUrl = useRef("");
  const media = useRef<HTMLDivElement>(null);
  const elapsed = useRef(0);
  const [source, setSource] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [opening, setOpening] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [mediaError, setMediaError] = useState("");
  const [downloadError, setDownloadError] = useState("");

  const getSource = useCallback(
    async (mode: "inline" | "download", signal?: AbortSignal) => {
      const { ticket } = await apiClient<{ ticket: string }>(
        endpoint + "/media/ticket",
        {
          method: "POST",
          body: JSON.stringify({ mode }),
          reportConnectivity: false,
          signal,
        },
      );
      return (
        apiBase.replace(/\/$/, "") +
        endpoint +
        "/media?ticket=" +
        encodeURIComponent(ticket)
      );
    },
    [apiBase, endpoint],
  );

  useEffect(() => {
    if (!photo || file.preview !== undefined) return;
    const controller = new AbortController();
    const start = () => {
      void apiClient<{ preview: string | null }>(
        endpoint + "/media/thumbnail",
        {
          signal: controller.signal,
          reportConnectivity: false,
        },
      )
        .then(({ preview }) => {
          if (!controller.signal.aborted && preview) setLegacyPreview(preview);
        })
        .catch(() => {});
    };
    const element = media.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      start();
      return () => controller.abort();
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        start();
      },
      { rootMargin: "200px" },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      controller.abort();
    };
  }, [endpoint, file.preview, photo]);

  useEffect(
    () => () => {
      photoRequest.current?.abort();
      if (photoObjectUrl.current) URL.revokeObjectURL(photoObjectUrl.current);
    },
    [],
  );

  const photoLoading = photo && (opening || (!!source && !loaded));

  async function revealPhoto() {
    if (photoRequest.current || source) return;
    const controller = new AbortController();
    photoRequest.current = controller;
    setOpening(true);
    setMediaError("");
    try {
      const url = await getSource("inline", controller.signal);
      const response = await fetch(url, {
        signal: controller.signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) throw new Error("Photo request failed");
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      photoObjectUrl.current = URL.createObjectURL(blob);
      setSource(photoObjectUrl.current);
    } catch {
      if (!controller.signal.aborted)
        setMediaError("Couldn’t load this photo.");
    } finally {
      photoRequest.current = null;
      if (!controller.signal.aborted) setOpening(false);
    }
  }

  function handlePhotoError() {
    if (photoObjectUrl.current) {
      URL.revokeObjectURL(photoObjectUrl.current);
      photoObjectUrl.current = "";
    }
    setSource("");
    setLoaded(false);
    setMediaError("Couldn’t load this photo.");
  }

  async function play() {
    if (opening) return;
    setOpening(true);
    setMediaError("");
    try {
      setSource(await getSource("inline"));
    } catch {
      setMediaError("Couldn’t load this video.");
    } finally {
      setOpening(false);
    }
  }

  async function download() {
    if (downloading) return;
    setDownloading(true);
    setDownloadError("");
    try {
      const url = await getSource("download");
      const link = document.createElement("a");
      link.href = url;
      link.rel = "noreferrer";
      link.referrerPolicy = "no-referrer";
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setDownloadError("Couldn’t start the download.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="min-w-0 max-w-full space-y-1">
      {(photo || video) && (
        <div
          ref={media}
          className={`relative aspect-video w-72 max-w-full overflow-hidden rounded-control bg-overlay ${styles.media}`}
        >
          {photo && (
            <Modal>
              <Modal.Trigger
                aria-haspopup={loaded ? "dialog" : false}
                aria-busy={photoLoading}
                aria-disabled={photoLoading}
                aria-label={
                  loaded
                    ? `Open ${file.fileName} in full screen`
                    : mediaError
                      ? `Retry loading ${file.fileName}`
                      : `Reveal ${file.fileName}`
                }
                className={styles.photoTrigger}
                data-revealed={loaded}
                onClick={(event) => {
                  if (loaded) return;
                  event.preventDefault();
                  if (!photoLoading) void revealPhoto();
                }}
              >
                {preview && !loaded && (
                  <Image
                    src={preview}
                    alt=""
                    fill
                    unoptimized
                    className="scale-105 object-cover blur-sm"
                    aria-hidden="true"
                  />
                )}
                {source && (
                  <Image
                    src={source}
                    alt=""
                    fill
                    unoptimized
                    loading="eager"
                    className={`${styles.revealedPhoto} ${!loaded ? "opacity-0" : ""}`}
                    onLoad={() => setLoaded(true)}
                    onError={handlePhotoError}
                  />
                )}
                <span className={styles.photoAction} aria-hidden="true">
                  {photoLoading ? (
                    <LoaderCircle className={`size-5 ${styles.photoSpinner}`} />
                  ) : loaded ? (
                    <Maximize className="size-3.5" />
                  ) : mediaError ? (
                    <RotateCcw className="size-5" />
                  ) : (
                    <Eye className="size-5" />
                  )}
                </span>
              </Modal.Trigger>
              <Modal.Backdrop>
                <Modal.Container size="full">
                  <Modal.Dialog className={styles.photoViewer}>
                    <Modal.Header className={styles.photoViewerHeader}>
                      <Modal.CloseTrigger
                        className={styles.photoViewerAction}
                        aria-label="Close photo viewer"
                      >
                        <X aria-hidden="true" className="size-5" />
                      </Modal.CloseTrigger>
                      <Modal.Heading className={styles.photoViewerTitle}>
                        {file.fileName}
                      </Modal.Heading>
                      <button
                        type="button"
                        className={styles.photoViewerAction}
                        aria-label={`Download ${file.fileName}`}
                        disabled={downloading}
                        onClick={() => void download()}
                      >
                        <Download aria-hidden="true" className="size-5" />
                      </button>
                    </Modal.Header>
                    {downloadError && (
                      <p
                        role="status"
                        className="px-4 pt-2 text-center text-xs text-danger"
                      >
                        {downloadError}
                      </p>
                    )}
                    <Modal.Body className={styles.photoViewerBody}>
                      {source && (
                        <div className={styles.photoViewerFrame}>
                          <Image
                            src={source}
                            alt={file.fileName}
                            fill
                            unoptimized
                            loading="eager"
                            className="object-contain"
                          />
                        </div>
                      )}
                    </Modal.Body>
                  </Modal.Dialog>
                </Modal.Container>
              </Modal.Backdrop>
            </Modal>
          )}
          {video && source && !mediaError && (
            <video
              className="size-full object-contain"
              src={source}
              aria-label={file.fileName}
              crossOrigin="anonymous"
              controls
              playsInline
              autoPlay
              preload="metadata"
              onTimeUpdate={(event) => {
                elapsed.current = event.currentTarget.currentTime;
              }}
              onLoadedMetadata={(event) => {
                if (
                  elapsed.current &&
                  elapsed.current < event.currentTarget.duration
                )
                  event.currentTarget.currentTime = elapsed.current;
              }}
              onError={() => {
                setSource("");
                setMediaError(
                  "Playback is unavailable. You can retry or download the video.",
                );
              }}
            />
          )}
          {video && !source && (
            <button
              type="button"
              disabled={opening}
              onClick={() => void play()}
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-3 text-sm font-medium text-ink hover:bg-raised focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
            >
              <span className="grid size-10 place-items-center rounded-full bg-soft">
                <Play className="size-5" aria-hidden="true" />
              </span>
              {opening
                ? "Opening video…"
                : mediaError
                  ? "Retry playback"
                  : "Play video"}
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => void download()}
        disabled={downloading}
        aria-label={`Download ${file.fileName}`}
        className={`flex max-w-full items-center gap-2 rounded-control border border-border bg-surface px-2.5 text-start text-xs text-foreground hover:bg-raised disabled:opacity-70 ${photo || video ? "py-1.5" : "py-2"}`}
      >
        {!(photo || video) && (
          <FileText aria-hidden="true" className="size-4 shrink-0 text-ink" />
        )}
        <span className="truncate">
          {highlight ? highlight(file.fileName) : file.fileName}
        </span>
        <span className="shrink-0 text-muted">{fileSize(file.size)}</span>
        <Download aria-hidden="true" className="size-3.5 shrink-0 text-ink" />
      </button>
      {(mediaError || downloadError) && (
        <p role="status" className="text-xs">
          {downloadError || mediaError}
        </p>
      )}
    </div>
  );
}
