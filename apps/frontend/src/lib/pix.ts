/**
 * Pix "copia e cola" (BR Code / EMV estático) com valor, no padrão do Banco Central.
 * O aluno cola no app do banco e o valor já vem preenchido.
 */
import { digitsOnly } from "./masks";

function campo(id: string, valor: string): string {
  return `${id}${String(valor.length).padStart(2, "0")}${valor}`;
}

/** CRC16-CCITT (poly 0x1021, init 0xFFFF), exigido no campo 63. */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
      crc &= 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Remove acentos e símbolos (o BR Code aceita só ASCII básico). */
function ascii(texto: string, max: number): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .trim()
    .toUpperCase()
    .slice(0, max);
}

/** Normaliza a chave como o DICT espera: e-mail minúsculo, telefone +55, CPF/CNPJ só dígitos. */
export function normalizarChavePix(chave: string): string {
  const c = chave.trim();
  if (c.includes("@")) return c.toLowerCase();
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c)) return c.toLowerCase();
  const d = digitsOnly(c);
  const pareceTelefone = /^[+(]/.test(c) || /^\(?\d{2}\)?\s?9?\d{4}-\d{4}$/.test(c);
  if (pareceTelefone) {
    const semPais = d.startsWith("55") && d.length >= 12 ? d.slice(2) : d;
    return `+55${semPais}`;
  }
  return d || c;
}

export function gerarPixCopiaECola(input: {
  chave: string;
  valorCentavos: number;
  recebedor: string;
  cidade?: string;
  /** Identificador da cobrança (até 25 letras/números). */
  txid?: string;
}): string {
  const contaPix = campo("00", "br.gov.bcb.pix") + campo("01", normalizarChavePix(input.chave));
  const txid = (input.txid ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const payload =
    campo("00", "01") +
    campo("26", contaPix) +
    campo("52", "0000") +
    campo("53", "986") +
    campo("54", (input.valorCentavos / 100).toFixed(2)) +
    campo("58", "BR") +
    campo("59", ascii(input.recebedor, 25) || "ATHLON") +
    campo("60", ascii(input.cidade ?? "BRASIL", 15) || "BRASIL") +
    campo("62", campo("05", txid)) +
    "6304";
  return payload + crc16(payload);
}

/** Link do WhatsApp com mensagem pronta. Telefone do Brasil (DDD + número). */
export function linkWhatsApp(telefone: string, mensagem: string): string | null {
  let d = digitsOnly(telefone);
  if (d.length < 10) return null;
  if (!d.startsWith("55") || d.length <= 11) d = `55${d}`;
  return `https://wa.me/${d}?text=${encodeURIComponent(mensagem)}`;
}
