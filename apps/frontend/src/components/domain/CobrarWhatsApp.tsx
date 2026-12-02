import { MessageCircle } from "lucide-react";
import { formatCurrency, formatDate, formatMes } from "@/lib/format";
import { linkWhatsApp } from "@/lib/pix";
import { cn } from "@/lib/cn";

type Props = {
  telefone: string | null | undefined;
  alunoNome: string;
  turmaNome: string;
  mesReferencia: string;
  valorCentavos: number;
  vencimento: string | null;
  atrasada: boolean;
  chavePix?: string | null;
  className?: string;
};

/** Abre o WhatsApp do aluno com a cobrança pronta (valor, mês e chave Pix). */
export function CobrarWhatsApp(p: Props) {
  if (!p.telefone) {
    return (
      <p className={cn("rounded-[14px] bg-muted px-3 py-2 text-sm text-muted-foreground", p.className)}>
        Sem WhatsApp cadastrado para este aluno.
      </p>
    );
  }
  const primeiro = p.alunoNome.split(" ")[0];
  const mensagem = [
    `Oi, ${primeiro}! Tudo bem?`,
    p.atrasada
      ? `A mensalidade de ${formatMes(p.mesReferencia).toLowerCase()} da turma ${p.turmaNome} (${formatCurrency(p.valorCentavos)}) está em atraso${p.vencimento ? ` desde ${formatDate(p.vencimento)}` : ""}.`
      : `Passando para lembrar da mensalidade de ${formatMes(p.mesReferencia).toLowerCase()} da turma ${p.turmaNome}: ${formatCurrency(p.valorCentavos)}${p.vencimento ? `, vence em ${formatDate(p.vencimento)}` : ""}.`,
    p.chavePix ? `Chave Pix: ${p.chavePix}` : "",
    "Depois é só enviar o comprovante pelo app do ATHLON. Obrigado!",
  ]
    .filter(Boolean)
    .join("\n");
  const href = linkWhatsApp(p.telefone, mensagem);
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn(
        "flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#1F8B4C] px-6 text-base font-semibold text-white hover:bg-[#19743F]",
        p.className,
      )}
    >
      <MessageCircle className="h-5 w-5" /> {p.atrasada ? "Cobrar no WhatsApp" : "Lembrar no WhatsApp"}
    </a>
  );
}
