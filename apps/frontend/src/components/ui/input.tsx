import { cn } from "@/lib/cn";
import { forwardRef, type InputHTMLAttributes } from "react";

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          "flex h-12 w-full rounded-lg border-[1.5px] border-line bg-white px-4 text-base text-ink placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-accent/40 sm:text-sm",
          className,
        )}
        {...props}
      />
    );
  },
);
