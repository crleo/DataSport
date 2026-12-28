"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;

/**
 * Ergonomic responsive drawer: slides smoothly from the bottom on mobile
 * (thumb-friendly with matte drag handle) and from the right on desktop.
 */
export function SheetContent({
  className,
  children,
  side = "responsive",
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
  side?: "responsive" | "right" | "bottom";
}) {
  const isAlwaysBottom = side === "bottom";
  const isAlwaysRight = side === "right";

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="ds-overlay fixed inset-0 z-50 bg-black/60 backdrop-blur-[3px]" />
      <DialogPrimitive.Content
        className={cn(
          "fixed z-50 overflow-y-auto overscroll-contain border-border bg-card px-4 sm:px-6 shadow-2xl focus:outline-none",
          isAlwaysRight &&
            "ds-sheet-right inset-y-0 right-0 h-dvh w-full max-w-xl border-l pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]",
          isAlwaysBottom &&
            "ds-sheet-bottom inset-x-0 bottom-0 max-h-[88dvh] rounded-t-3xl border-t pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]",
          !isAlwaysRight &&
            !isAlwaysBottom &&
            "ds-sheet-bottom md:ds-sheet-right inset-x-0 bottom-0 max-h-[90dvh] rounded-t-3xl border-t pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:inset-x-auto md:inset-y-0 md:right-0 md:h-dvh md:max-h-dvh md:w-full md:max-w-xl md:rounded-t-none md:rounded-l-2xl md:border-t-0 md:border-l md:pt-6",
          className
        )}
        {...props}
      >
        {!isAlwaysRight && (
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border md:hidden" aria-hidden />
        )}
        {children}
        <DialogPrimitive.Close
          className="tactile absolute right-4 top-3.5 md:top-5 rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer"
          aria-label="Fermer"
        >
          <X className="h-4 w-4" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export const SheetTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-base font-bold tracking-tight pr-8", className)}
    {...props}
  />
));
SheetTitle.displayName = "SheetTitle";
