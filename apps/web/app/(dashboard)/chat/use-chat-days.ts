"use client";

import { useEffect, useMemo, useState } from "react";

function localMidnight(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function calendarDays(day: number) {
  const today = new Date(day);
  const yesterday = new Date(day);
  yesterday.setDate(yesterday.getDate() - 1);
  return {
    today: today.toDateString(),
    yesterday: yesterday.toDateString(),
    year: today.getFullYear(),
  };
}

export function useChatDays() {
  const [day, setDay] = useState(() => localMidnight(new Date()));

  useEffect(() => {
    let timer = 0;
    function schedule(now: Date) {
      const tomorrow = new Date(now);
      tomorrow.setHours(24, 0, 0, 0);
      timer = window.setTimeout(refresh, tomorrow.getTime() - now.getTime() + 50);
    }
    function refresh() {
      const now = new Date();
      setDay(localMidnight(now));
      window.clearTimeout(timer);
      schedule(now);
    }
    function visible() {
      if (document.visibilityState === "visible") refresh();
    }
    schedule(new Date());
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", visible);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);

  return useMemo(() => calendarDays(day), [day]);
}
