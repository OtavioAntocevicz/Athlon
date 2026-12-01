import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import type { LucideIcon } from "lucide-react";

interface MetricCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: LucideIcon;
  accent?: "default" | "warning" | "success" | "danger";
  /** Valores longos (ex.: datas) usam tipografia menor */
  compact?: boolean;
}

const VALUE_COLOR = {
  default: "text-primary",
  warning: "text-accent-strong",
  success: "text-success",
  danger: "text-destructive",
} as const;

/** Número de placar em destaque, rótulo embaixo. */
export function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = "default",
  compact = false,
}: MetricCardProps) {
  return (
    <Card className="flex min-w-0 flex-col gap-1 p-4">
      <div className="flex items-start justify-between gap-2">
        <p
          className={cn(
            "num leading-none",
            VALUE_COLOR[accent],
            compact ? "pt-1 text-2xl" : "text-[40px]",
          )}
        >
          {value}
        </p>
        <Icon className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={2} aria-hidden />
      </div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
    </Card>
  );
}
