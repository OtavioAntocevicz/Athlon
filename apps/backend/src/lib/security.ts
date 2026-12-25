import { AppError } from "../middleware/error-handler.js";

/** Escapa caracteres especiais para uso seguro em templates HTML de e-mail. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Garante que a URL do comprovante pertence ao pagamento informado (evita IDOR). */
export function assertArquivoUrlDoPagamento(pagamentoId: string, arquivoUrl: string): void {
  const normalized = arquivoUrl.replace(/^\/+/, "").trim();

  if (!normalized || normalized.includes("..") || normalized.includes("\\")) {
    throw new AppError(400, "INVALID_FILE", "Arquivo inválido");
  }

  const expectedPrefix = `comprovantes/${pagamentoId}/`;
  if (!normalized.startsWith(expectedPrefix)) {
    throw new AppError(400, "INVALID_FILE", "Arquivo inválido para esta mensalidade");
  }
}

/** Caminho (key) do storage onde ficam as fotos de uma turma. */
export function prefixoFotoTurma(turmaId: string): string {
  return `turmas-fotos/turmas/${turmaId}/`;
}

/**
 * Garante que a foto aponta para o nosso storage, na pasta desta turma. Sem isso o treinador
 * poderia salvar qualquer URL (rastreador externo) ou o endereço da foto de outra turma - e,
 * ao trocar de foto de novo, o servidor apagaria o arquivo da outra turma.
 */
export function assertFotoUrlDaTurma(
  turmaId: string,
  fotoUrl: string,
  publicBaseUrl: string | null | undefined,
): void {
  const base = publicBaseUrl?.replace(/\/$/, "");
  if (!base) {
    throw new AppError(503, "STORAGE_UNAVAILABLE", "Armazenamento de fotos não configurado.");
  }
  const esperado = `${base}/${prefixoFotoTurma(turmaId)}`;
  const resto = fotoUrl.startsWith(esperado) ? fotoUrl.slice(esperado.length) : "";
  if (!resto || !/^[A-Za-z0-9_-]+\.(jpg|png|webp)$/.test(resto)) {
    throw new AppError(400, "INVALID_FILE", "Foto inválida para esta turma");
  }
}

/** A foto salva pertence a esta turma? (só então pode ser apagada do storage). */
export function fotoEhDaTurma(turmaId: string, fotoUrl: string | null | undefined): boolean {
  if (!fotoUrl) return false;
  const semQuery = fotoUrl.split("?")[0];
  const idx = semQuery.indexOf("turmas-fotos/");
  return idx !== -1 && semQuery.slice(idx).startsWith(prefixoFotoTurma(turmaId)) && !semQuery.includes("..");
}
