"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DATASPORT_LOGO_PATH } from "./DataSportLogo";

const STORAGE_KEY = "datasport_splash_seen_v1";

/**
 * Dynamic webapp launch splash screen (plays once per browser session):
 * draws the single-pass open lemniscate-to-curve emblem with a matte spark
 * at the summit, then fades cleanly into the app.
 */
export function SplashLoader() {
  const [visible, setVisible] = React.useState(false);

  React.useEffect(() => {
    try {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced || sessionStorage.getItem(STORAGE_KEY)) return;
      sessionStorage.setItem(STORAGE_KEY, "1");
      setVisible(true);
      const timer = window.setTimeout(() => setVisible(false), 1180);
      return () => window.clearTimeout(timer);
    } catch {
      return;
    }
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="ds-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-4 bg-background pointer-events-auto"
          aria-label="Chargement de DataSport"
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0.85 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="relative"
          >
            <svg width={92} height={92} viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="splash-grad" x1="10" y1="36" x2="56" y2="16" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#c4b5fd" />
                  <stop offset="58%" stopColor="#d8ccf2" />
                  <stop offset="100%" stopColor="#ebe0a8" />
                </linearGradient>
              </defs>
              <rect width="64" height="64" rx="18" fill="#111118" />
              <rect x="1.25" y="1.25" width="61.5" height="61.5" rx="16.75" stroke="#292938" strokeWidth="1.5" />
              <line
                x1="10"
                y1="33"
                x2="54"
                y2="33"
                stroke="#272736"
                strokeWidth="1"
                strokeDasharray="2 3.5"
              />
              <motion.path
                d={DATASPORT_LOGO_PATH}
                stroke="url(#splash-grad)"
                strokeWidth="3.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0.5 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.82, ease: [0.22, 1, 0.36, 1] }}
              />
              <motion.circle
                cx="55"
                cy="17"
                r="3.2"
                fill="#ebe0a8"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: [0, 1.35, 1], opacity: 1 }}
                transition={{ delay: 0.72, duration: 0.32, ease: "easeOut" }}
              />
              <motion.circle
                cx="55"
                cy="17"
                r="7.5"
                stroke="#ebe0a8"
                strokeWidth="1"
                fill="none"
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1.4, opacity: [0, 0.55, 0] }}
                transition={{ delay: 0.76, duration: 0.42, ease: "easeOut" }}
              />
            </svg>
          </motion.div>

          <motion.span
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25, duration: 0.35 }}
            className="text-xs font-extrabold uppercase tracking-[0.28em] text-foreground/85"
          >
            DataSport
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
