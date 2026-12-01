import { cn } from "@/lib/cn";
import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "accent" | "secondary" | "outline" | "destructive" | "success";
  size?: "sm" | "md" | "lg";
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:opacity-50",
        size === "sm" && "h-9 px-4 text-sm",
        size === "md" && "h-11 px-5 text-sm",
        size === "lg" && "h-[52px] w-full px-6 text-base",
        variant === "primary" && "bg-primary text-white hover:bg-wood-dark",
        variant === "accent" && "bg-accent font-bold text-accent-foreground hover:bg-accent/90",
        variant === "secondary" && "bg-muted text-ink hover:bg-muted/70",
        variant === "outline" && "bg-white text-ink ring-[1.5px] ring-inset ring-line hover:bg-muted/60",
        variant === "destructive" && "bg-white text-destructive ring-[1.5px] ring-inset ring-line hover:bg-destructive/5",
        variant === "success" && "bg-accent font-bold text-accent-foreground hover:bg-accent/90",
        className,
      )}
      {...props}
    />
  );
}
