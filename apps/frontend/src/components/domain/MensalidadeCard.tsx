import { Paperclip, FileText } from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import { formatCurrency, formatMes, getInitials } from "@/lib/format";
import type { StatusMensalidade } from "@athlon/shared-types";
import { cn } from "@/lib/cn";

interface MensalidadeCardProps {
  alunoNome: string;
  turmaNome?: string;
  mesReferencia: string;
  valorCentavos: number;
  status: StatusMensalidade;
  comprovanteEmAnalise?: boolean;
  comprovantePreviewUrl?: string | null;
  /** Quando true, destaca mês/turma em vez do nome do aluno */
  visaoAluno?: boolean;
  onClick?: () => void;
}

export function MensalidadeCard({
  alunoNome,
  turmaNome,
  mesReferencia,
  valorCentavos,
  status,
  comprovanteEmAnalise,
  comprovantePreviewUrl,
  visaoAluno = false,
  onClick,
}: MensalidadeCardProps) {
  const isPdf = comprovantePreviewUrl?.includes(".pdf") || comprovantePreviewUrl?.includes("pdf?");
  const titulo = visaoAluno ? formatMes(mesReferencia) : alunoNome;
  const subtitulo = visaoAluno
    ? turmaNome ?? ""
    : [formatMes(mesReferencia), turmaNome].filter(Boolean).join(", ");
  const atrasado = status === "ATRASADO" || status === "RECUSADO";
  const iniciais = visaoAluno
    ? new Date(mesReferencia).toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" }).replace(".", "")
    : getInitials(alunoNome);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={cn(
        "flex w-full min-w-0 items-center gap-3 rounded-xl bg-white p-3.5 text-left transition-colors",
        onClick && "hover:bg-white/70",
        atrasado && "ring-2 ring-inset ring-destructive/70",
      )}
    >
      <span
        className={cn(
          "num flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-lg capitalize",
          atrasado ? "bg-[#F7DDD9] text-[#9B2A1F]" : "bg-wood text-accent",
        )}
      >
        {iniciais}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[15px] font-semibold text-ink">{titulo}</span>
        {subtitulo && <span className="truncate text-[13px] text-muted-foreground">{subtitulo}</span>}
        {comprovanteEmAnalise && (
          <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-info">
            {isPdf ? <FileText className="h-3.5 w-3.5" /> : <Paperclip className="h-3.5 w-3.5" />}
            Comprovante enviado
          </span>
        )}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5">
        <span className="num text-[22px] leading-none text-ink">{formatCurrency(valorCentavos)}</span>
        <StatusBadge status={status} />
      </span>
    </button>
  );
}
