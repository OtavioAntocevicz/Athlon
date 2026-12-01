import type { ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** Folha branca contínua; as linhas são separadas por divisórias finas. */
export function SheetList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("divide-y divide-[#ECE8E3] overflow-hidden rounded-xl bg-white", className)}>
      {children}
    </div>
  );
}

type SheetRowProps = {
  lead?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trail?: ReactNode;
  onClick?: () => void;
  chevron?: boolean;
  className?: string;
};

export function SheetRow({ lead, title, subtitle, trail, onClick, chevron, className }: SheetRowProps) {
  const body = (
    <>
      {lead && <span className="shrink-0">{lead}</span>}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[15px] font-semibold text-ink">{title}</span>
        {subtitle && <span className="truncate text-[13px] text-muted-foreground">{subtitle}</span>}
      </span>
      {trail && <span className="shrink-0">{trail}</span>}
      {(chevron ?? !!onClick) && (
        <ChevronRight className="h-[18px] w-[18px] shrink-0 text-muted-foreground" aria-hidden />
      )}
    </>
  );
  const cls = cn("flex w-full items-center gap-3.5 px-4 py-3.5 text-left", className);
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(cls, "transition-colors hover:bg-muted/40")}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Título de seção com ação opcional à direita. */
export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2.5 mt-7 flex items-baseline justify-between gap-3">
      <h2 className="text-[17px] font-semibold text-ink">{children}</h2>
      {action}
    </div>
  );
}

/** Ícone quadrado de linha; `gold` destaca a ação principal. */
export function RowIcon({ icon: Icon, gold }: { icon: LucideIcon; gold?: boolean }) {
  return (
    <span
      className={cn(
        "flex h-10 w-10 items-center justify-center rounded-[14px]",
        gold ? "bg-accent text-wood-dark" : "bg-muted text-primary",
      )}
    >
      <Icon className="h-5 w-5" strokeWidth={2.2} aria-hidden />
    </span>
  );
}
