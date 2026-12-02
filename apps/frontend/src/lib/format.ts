export function formatCurrency(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function formatMes(iso: string): string {
  const [y, m] = iso.slice(0, 10).split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, 1));
  const formatted = date.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatDate(iso: string): string {
  // Datas civis (vencimento DATE) vêm como YYYY-MM-DD ou ISO em meia-noite UTC.
  // Formatar em UTC evita "voltar um dia" no fuso do Brasil.
  // Timestamps reais (criadoEm etc.) mantêm o fuso local.
  const isDateOnly =
    /^\d{4}-\d{2}-\d{2}$/.test(iso) ||
    /^\d{4}-\d{2}-\d{2}T00:00:00(\.\d{1,3})?Z$/.test(iso);

  if (isDateOnly) {
    const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("pt-BR", {
      timeZone: "UTC",
    });
  }

  return new Date(iso).toLocaleDateString("pt-BR");
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.round(diffMs / 60_000);

  if (diffMin < 1) return "agora";
  if (diffMin < 60) return `há ${diffMin} min`;

  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours}h`;

  const diffDays = Math.round(diffHours / 24);
  if (diffDays === 1) return "ontem";
  if (diffDays < 7) return `há ${diffDays} dias`;

  return formatDate(iso);
}

export function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();
}

/** Troca o hífen por um hífen que não quebra linha (ex.: "Sub-17" fica inteiro). */
export function semQuebrarHifen(texto: string): string {
  return texto.replace(/-/g, "\u2011");
}

const MODALIDADE_LABEL: Record<string, string> = {
  VOLEI: "Vôlei",
  FUTEBOL: "Futebol",
  BASQUETE: "Basquete",
  FUTSAL: "Futsal",
  HANDEBOL: "Handebol",
  OUTRO: "Outra modalidade",
};
const NIVEL_LABEL: Record<string, string> = {
  INICIANTE: "iniciante",
  INTERMEDIARIO: "intermediário",
  AVANCADO: "avançado",
};

/** "VOLEI" + "AVANCADO" → "Vôlei, avançado". */
export function rotuloModalidadeNivel(modalidade?: string | null, nivel?: string | null): string {
  const m = modalidade ? (MODALIDADE_LABEL[modalidade] ?? modalidade) : "";
  const n = nivel ? (NIVEL_LABEL[nivel] ?? nivel.toLowerCase()) : "";
  return [m, n].filter(Boolean).join(", ");
}
