import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        default: "bg-[#c4b5fd]/15 text-[#6d5ca6] dark:text-[#c4b5fd]",
        secondary: "bg-secondary text-secondary-foreground",
        success: "bg-[#6fb89c]/15 text-[#2e7d5f] dark:text-[#86ccb0]",
        warning: "bg-[#e2cc8c]/18 text-[#8a6d1f] dark:text-[#e2cc8c]",
        danger: "bg-[#df7a88]/15 text-[#a84252] dark:text-[#e895a1]",
        outline: "border border-border text-foreground",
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
