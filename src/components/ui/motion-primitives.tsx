"use client";

import * as React from "react";
import { MotionConfig, animate, motion } from "motion/react";
import { cn } from "@/lib/utils";

export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const SPRING_SOFT = {
  type: "spring" as const,
  stiffness: 220,
  damping: 26,
  mass: 0.9,
};

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/**
 * Smoothly animates a formatted metric string containing a number (e.g. "84%", "+12", "2850").
 * Non-numeric strings (e.g. "—") render directly with zero overhead.
 */
export function AnimatedValueText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  const match = text.match(/^([+-]?)(\d+(?:\.\d+)?)(.*)$/);
  const targetNum = match ? Number(match[2]) : null;
  const decimals = match && match[2].includes(".") ? match[2].split(".")[1].length : 0;
  const prefix = match ? match[1] : "";
  const suffix = match ? match[3] : "";

  const [display, setDisplay] = React.useState(text);

  React.useEffect(() => {
    if (targetNum === null || !Number.isFinite(targetNum)) {
      setDisplay(text);
      return;
    }
    const controls = animate(0, targetNum, {
      duration: 0.65,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        const formatted = decimals > 0 ? latest.toFixed(decimals) : String(Math.round(latest));
        setDisplay(`${prefix}${formatted}${suffix}`);
      },
    });
    return () => controls.stop();
  }, [text, targetNum, decimals, prefix, suffix]);

  return <span className={className}>{display}</span>;
}

export function SpringReveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRING_SOFT, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerContainer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: 0.045 } },
      }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 10, scale: 0.98 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: SPRING_SOFT,
        },
      }}
      className={cn(className)}
    >
      {children}
    </motion.div>
  );
}
