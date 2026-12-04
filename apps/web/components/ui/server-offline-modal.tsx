"use client";

import { useEffect, useState, useRef } from "react";
import { Button } from "@heroui/react";
import { Modal } from "worksphere-ui/modal";
import {
  LaptopMinimal,
  Pause,
  RefreshCw,
  Server,
  ShieldCheck,
} from "lucide-react";
import {
  subscribeServerStatus,
  checkServerHealth,
  getServerOfflineState,
} from "../../lib/server-status";
import { notify } from "./toast-provider";

export function ServerOfflineModal() {
  const [isOffline, setIsOffline] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const wasOfflineRef = useRef(false);

  useEffect(() => {
    setIsOffline(getServerOfflineState());
    return subscribeServerStatus((offline) => {
      if (offline) {
        wasOfflineRef.current = true;
      } else if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        notify.success("Backend connection restored.", "Connected");
      }
      setIsOffline(offline);
    });
  }, []);

  const handleManualRetry = async () => {
    if (isChecking) return;
    setIsChecking(true);
    try {
      await checkServerHealth();
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <Modal isOpen={isOffline}>
      <Modal.Backdrop isDismissable={false} isKeyboardDismissDisabled>
        <Modal.Container placement="center" scroll="inside" size="sm">
          <Modal.Dialog
            aria-labelledby="server-offline-title"
            aria-describedby="server-offline-description"
          >
            <Modal.Header>
              <Modal.Heading id="server-offline-title">
                Connection paused
              </Modal.Heading>
              <p
                id="server-offline-description"
                className="text-sm leading-relaxed text-muted"
              >
                We&apos;re having trouble reaching WorkSphere. We&apos;ll
                reconnect automatically as soon as the connection returns.
              </p>
            </Modal.Header>
            <Modal.Body>
              <div
                className="server-offline-bridge mx-auto my-6 flex max-w-70 items-start justify-center"
                aria-hidden="true"
              >
                <div className="flex w-19 shrink-0 flex-col items-center gap-2.5">
                  <div className="flex size-16 items-center justify-center rounded-tile border border-border-strong bg-elevated text-foreground">
                    <LaptopMinimal size={26} strokeWidth={1.4} />
                  </div>
                  <span className="text-[10px] font-medium tracking-wide text-muted">
                    Your device
                  </span>
                </div>
                <div className="relative mt-8 h-px min-w-8 flex-1 border-t border-dashed border-border-strong">
                  <span className="server-offline-signal absolute -top-0.5 left-0 h-0.75 w-5 rounded-full bg-ink" />
                  <span className="absolute top-0 left-1/2 flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-surface text-ink">
                    <Pause size={10} fill="currentColor" strokeWidth={0} />
                  </span>
                </div>
                <div className="flex w-19 shrink-0 flex-col items-center gap-2.5">
                  <div className="relative flex size-16 items-center justify-center rounded-tile border border-ink/30 bg-soft text-ink">
                    <Server size={25} strokeWidth={1.4} />
                    <span className="absolute -right-1 -top-1 size-2.5 rounded-full border-2 border-surface bg-ink" />
                  </div>
                  <span className="text-[10px] font-medium tracking-wide text-muted">
                    WorkSphere
                  </span>
                </div>
              </div>

              <div
                className="server-offline-progress relative my-6 h-0.5 overflow-hidden rounded-full bg-elevated"
                aria-hidden="true"
              >
                <span className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-ink" />
              </div>

              <div className="flex items-start gap-3 rounded-control border border-border bg-inset px-3.5 py-3.5 text-left">
                <ShieldCheck
                  className="mt-0.5 size-4.25 shrink-0 text-success"
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-semibold text-foreground">
                    Your session stays safe
                  </p>
                  <p className="mt-1 text-[11px] leading-[1.7] text-muted">
                    Your session stays on this device. No need to sign in again
                    when we reconnect.
                  </p>
                </div>
              </div>

              <p className="sr-only" role="status">
                {isChecking
                  ? "Checking the connection to WorkSphere."
                  : "Connection paused. Retrying automatically."}
              </p>
            </Modal.Body>
            <Modal.Footer>
              <Button
                autoFocus
                onPress={() => void handleManualRetry()}
                isPending={isChecking}
                className="min-h-11 w-full text-[13px]"
              >
                <RefreshCw
                  className={`size-3.5 ${isChecking ? "motion-safe:animate-spin" : ""}`}
                  aria-hidden="true"
                />
                {isChecking ? "Checking connection..." : "Reconnect now"}
              </Button>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
}
