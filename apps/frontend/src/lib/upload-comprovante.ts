import { api } from "./api";

const TIPOS = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

/**
 * Upload em 3 passos: pede URL assinada, envia o arquivo direto ao storage (R2)
 * e confirma na API. `base` é a rota do recurso, ex.: `/assinatura/pagamentos/:id`.
 */
export async function enviarComprovanteArquivo(file: File, uploadUrlPath: string, confirmarPath: string) {
  const contentType = file.type || "application/octet-stream";
  if (!TIPOS.includes(contentType)) {
    throw new Error("Tipo de arquivo não permitido. Use JPEG, PNG, WebP ou PDF.");
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Arquivo muito grande. Máximo 8 MB.");
  }

  const signed = await api<{ uploadUrl: string; arquivoUrl: string }>(uploadUrlPath, {
    method: "POST",
    body: JSON.stringify({ contentType }),
  });

  const putRes = await fetch(signed.uploadUrl, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": contentType },
  });
  if (!putRes.ok) throw new Error("Falha ao enviar o arquivo. Tente novamente.");

  await api(confirmarPath, {
    method: "POST",
    body: JSON.stringify({ arquivoUrl: signed.arquivoUrl }),
  });
}
