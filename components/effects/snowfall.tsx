"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import { getServerTheme, getTheme, subscribeTheme } from "@/lib/theme";

const Snowfall = dynamic(() => import("react-snowfall"), { ssr: false });

function subscribeReducedMotion(onChange: () => void) {
  if (typeof window === "undefined") return () => {};
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getServerReducedMotion() {
  return false;
}

function subscribeViewportWidth(onChange: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

function getViewportWidth() {
  return window.innerWidth;
}

function getServerViewportWidth() {
  return 1280;
}

/** Keep flakes proportional to the screen so phones are not a whiteout. */
function snowflakeCountFor(width: number) {
  if (width < 640) return 70;
  if (width < 1024) return 120;
  return 180;
}

/**
 * Decorative snow that covers every route. It sits above the app chrome but
 * below modals/toasts, and never intercepts pointer events.
 */
export function SnowfallOverlay() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, getServerTheme);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getServerReducedMotion,
  );
  const viewportWidth = useSyncExternalStore(
    subscribeViewportWidth,
    getViewportWidth,
    getServerViewportWidth,
  );
  const dark = theme === "dark";

  return (
    <Snowfall
      color={dark ? "#e0ecff" : "#7fb0f5"}
      snowflakeCount={
        reducedMotion ? 0 : snowflakeCountFor(viewportWidth)
      }
      speed={[0.6, 1.8]}
      wind={[-0.4, 1.2]}
      radius={[1, 3.2]}
      opacity={dark ? [0.4, 0.85] : [0.5, 0.95]}
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        height: "100%",
        zIndex: 60,
        pointerEvents: "none",
      }}
    />
  );
}
