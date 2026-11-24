"use client";

import React, { useEffect, useState, useRef } from "react";
import {
  subscribeServerStatus,
  checkServerHealth,
  getServerOfflineState,
} from "../../lib/server-status";
import { WifiOff, RefreshCw, ShieldAlert } from "lucide-react";
import { notify } from "./toast-provider";

export function ServerOfflineModal() {
  const [isOffline, setIsOffline] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const wasOfflineRef = useRef(false);

  useEffect(() => {
    setIsOffline(getServerOfflineState());
    const unsubscribe = subscribeServerStatus((offline) => {
      if (offline) {
        wasOfflineRef.current = true;
      } else if (wasOfflineRef.current) {
        // Only show toast if it was previously offline and just came back
        wasOfflineRef.current = false;
        notify.success("Backend connection restored.", "Connected");
      }
      setIsOffline(offline);
    });

    return () => unsubscribe();
  }, []);

  const handleManualRetry = async () => {
    setIsChecking(true);
    try {
      await checkServerHealth();
    } finally {
      setIsChecking(false);
    }
  };

  // ONLY render when server is genuinely unreachable
  if (!isOffline) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="server-offline-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4 animate-neu-enter"
    >
      <div className="w-full max-w-md p-6 sm:p-8 rounded-3xl bg-neu-card shadow-neu-raised border border-neu-border/50 text-neu-text flex flex-col items-center text-center space-y-6">
        {/* Pulsing Alert Icon */}
        <div className="relative">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-500 shadow-neu-inset">
            <WifiOff className="w-8 h-8 animate-pulse text-amber-500" />
          </div>
          <span className="absolute -top-1 -right-1 flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-amber-500"></span>
          </span>
        </div>

        {/* Content */}
        <div className="space-y-2">
          <h3
            id="server-offline-title"
            className="text-lg sm:text-xl font-bold tracking-tight text-neu-text"
          >
            Server Can&apos;t Be Reached
          </h3>
          <p className="text-xs sm:text-sm text-neu-muted max-w-xs mx-auto leading-relaxed">
            WorkSphere is unable to reach the backend service. We are
            automatically checking the server health.
          </p>
        </div>

        {/* Live Status indicator */}
        <div className="w-full p-3.5 rounded-2xl bg-neu-bg/80 border border-neu-border/40 shadow-neu-inset flex items-center justify-between text-xs font-medium">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping" />
            <span className="text-neu-muted text-[11px]">
              Polling /api/v1/health every 3s...
            </span>
          </div>
          <span className="text-[10px] uppercase font-bold tracking-wider text-amber-500">
            Reconnecting
          </span>
        </div>

        {/* Safe Session Notice */}
        <div className="flex items-center gap-2 text-[11px] text-neu-muted/80">
          <ShieldAlert className="w-3.5 h-3.5 text-neu-muted shrink-0" />
          <span>Your cookies and authentication are safely preserved.</span>
        </div>

        {/* Retry Button */}
        <button
          onClick={handleManualRetry}
          disabled={isChecking}
          className="w-full py-3 px-5 rounded-2xl text-xs font-bold uppercase tracking-wider bg-neu-accent text-white shadow-neu-raised active:shadow-neu-inset transition-all flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          <RefreshCw
            className={`w-4 h-4 ${isChecking ? "animate-spin" : ""}`}
          />
          {isChecking ? "Checking Health..." : "Check Connection Now"}
        </button>
      </div>
    </div>
  );
}
