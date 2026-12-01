import type { StatusMensalidade } from "@athlon/shared-types";
import { cn } from "@/lib/cn";
import { getInitials } from "@/lib/format";

const STATUS: Record<StatusMensalidade, { label: string; dot: string }> = {
  PAGO: { label: "Em dia", dot: "bg-success" },
  EM_ANALISE: { label: "Em análise", dot: "bg-info" },
  PENDENTE: { label: "Pendente", dot: "bg-[#C99A00]" },
  RECUSADO: { label: "Recusado", dot: "bg-destructive" },
  ATRASADO: { label: "Em atraso", dot: "bg-destructive" },
};

type JerseyTileProps = {
  nome: string;
  numero: number | null;
  posicao?: string | null;
  status?: StatusMensalidade;
  onClick?: () => void;
};

/** Aluno como camisa do elenco: número grande, nome curto e situação. */
export function JerseyTile({ nome, numero, posicao, status, onClick }: JerseyTileProps) {
  const st = status ? STATUS[status] : null;
  const atrasado = status === "ATRASADO" || status === "RECUSADO";
  const partes = nome.split(" ").filter(Boolean);
  const curto = partes.length > 1 ? `${partes[0]} ${partes[1][0]}.` : partes[0] ?? "";
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick ? { type: "button" as const, onClick } : {})}
      aria-label={[nome, numero != null ? `camisa ${numero}` : null, posicao, st?.label].filter(Boolean).join(", ")}
      className={cn(
        "flex min-w-0 flex-col items-start gap-0.5 rounded-xl bg-white p-3 text-left",
        onClick && "transition-colors hover:bg-white/70",
        atrasado && "ring-2 ring-inset ring-destructive",
      )}
    >
      <span className={cn("num text-[40px] leading-none", atrasado ? "text-destructive" : "text-primary")}>
        {numero ?? getInitials(nome)}
      </span>
      <span className="w-full truncate text-[13px] font-semibold text-ink">{curto}</span>
      {posicao && <span className="w-full truncate text-xs text-muted-foreground">{posicao}</span>}
      {st && (
        <span className={cn("flex items-center gap-1.5 text-xs", atrasado ? "text-[#9B2A1F]" : "text-muted-foreground")}>
          <span className={cn("h-[7px] w-[7px] rounded-full", st.dot)} aria-hidden />
          {st.label}
        </span>
      )}
    </Tag>
  );
}
