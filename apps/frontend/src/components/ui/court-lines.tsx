import { cn } from "@/lib/cn";

type CourtLinesProps = {
  /** `side`: arco dourado no canto + linha lateral. `full`: quadra inteira (telas de entrada). `card`: arco à esquerda (carteirinha). */
  variant?: "side" | "full" | "card";
  className?: string;
};

/** Linhas pintadas da quadra sobre o piso de madeira (`bg-wood`). Puramente decorativo. */
export function CourtLines({ variant = "side", className }: CourtLinesProps) {
  return (
    <div aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {variant === "side" && (
        <>
          <div className="absolute -right-20 -top-10 h-60 w-60 rounded-full border-2 border-accent/60" />
          <div className="absolute bottom-0 right-10 top-0 w-0.5 bg-white/15" />
        </>
      )}
      {variant === "card" && (
        <>
          <div className="absolute -left-28 top-1/2 h-44 w-44 -translate-y-1/2 rounded-full border-2 border-accent/60" />
          <div className="absolute bottom-0 right-1/3 top-0 w-0.5 bg-white/15" />
        </>
      )}
      {variant === "full" && (
        <>
          <div className="absolute -left-10 -right-10 bottom-[-60px] top-16 rounded-md border-2 border-white/15" />
          <div className="absolute bottom-0 left-1/2 top-16 w-0.5 bg-white/15" />
          <div className="absolute left-1/2 top-[62%] h-32 w-32 -translate-x-1/2 rounded-full border-2 border-accent/60" />
        </>
      )}
    </div>
  );
}
