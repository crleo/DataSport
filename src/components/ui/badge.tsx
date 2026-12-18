import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight",
  {
    variants: {
      variant: {
        default:
          "border-[#c4b5fd]/30 bg-[#c4b5fd]/15 text-[#6d5ca6] dark:text-[#c4b5fd]",
        secondary: "border-border bg-secondary text-secondary-foreground",
        success:
          "border-[#6fb89c]/30 bg-[#6fb89c]/15 text-[#2e7d5f] dark:text-[#86ccb0]",
        warning:
          "border-[#e3ca83]/35 bg-[#e3ca83]/15 text-[#8a6d1f] dark:text-[#e3ca83]",
        danger:
          "border-[#df7a88]/30 bg-[#df7a88]/15 text-[#a84252] dark:text-[#e895a1]",
        outline: "border-border text-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
