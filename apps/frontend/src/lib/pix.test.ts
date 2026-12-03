import { describe, expect, it } from "vitest";
import { crc16, gerarPixCopiaECola, linkWhatsApp, normalizarChavePix } from "./pix";

describe("pix", () => {
  it("CRC16-CCITT do vetor padrão", () => {
    expect(crc16("123456789")).toBe("29B1");
  });

  it("normaliza chaves", () => {
    expect(normalizarChavePix("Rafael@Email.com ")).toBe("rafael@email.com");
    expect(normalizarChavePix("(41) 99123-4567")).toBe("+5541991234567");
    expect(normalizarChavePix("123.456.789-09")).toBe("12345678909");
  });

  it("gera BR Code com valor, recebedor sem acento e CRC válido", () => {
    const code = gerarPixCopiaECola({
      chave: "rafael@email.com",
      valorCentavos: 12000,
      recebedor: "Rafael Mendes Conceição",
      txid: "pag-abc_123",
    });
    expect(code.startsWith("000201")).toBe(true);
    expect(code).toContain("0014br.gov.bcb.pix0116rafael@email.com");
    expect(code).toContain("5406120.00");
    expect(code).toContain("5923RAFAEL MENDES CONCEICAO");
    expect(code).toContain("62130509pagabc123");
    const semCrc = code.slice(0, -4);
    expect(code.slice(-4)).toBe(crc16(semCrc));
  });

  it("monta link do WhatsApp com DDI", () => {
    expect(linkWhatsApp("(41) 99123-4567", "Oi")).toBe("https://wa.me/5541991234567?text=Oi");
    expect(linkWhatsApp("123", "Oi")).toBeNull();
  });
});
