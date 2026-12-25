import { describe, expect, it } from "vitest";
import type { SaudeItem, SaudeSistema } from "@athlon/shared-types";
import { avaliarSaude } from "./saude";

const vazio: SaudeItem = { ultimoOk: null, ultimaFalha: null, erro: null, falhasSeguidas: 0 };
const agora = new Date("2026-12-25T12:00:00Z");

function base(over: Partial<SaudeSistema["itens"]> = {}): SaudeSistema {
  return {
    itens: { job_avisos: vazio, job_diario: vazio, job_mensal: vazio, email: vazio, push: vazio, ...over },
    push: { usuarios: 3, dispositivos: 4, configurado: true },
    email: { configurado: true },
    sentry: { api: true },
  };
}
const linha = (s: SaudeSistema, chave: string, site = true) => avaliarSaude(s, site, agora).find((l) => l.chave === chave)!;

describe("avaliarSaude", () => {
  it("tarefa diária recente fica em dia; antiga fica atrasada", () => {
    expect(linha(base({ job_diario: { ...vazio, ultimoOk: "2026-12-25T09:00:00Z" } }), "job_diario").nivel).toBe("ok");
    expect(linha(base({ job_diario: { ...vazio, ultimoOk: "2026-12-23T09:00:00Z" } }), "job_diario").nivel).toBe("atencao");
  });

  it("falha mais nova que o sucesso aparece como falha, com o erro", () => {
    const l = linha(
      base({ job_diario: { ultimoOk: "2026-12-24T09:00:00Z", ultimaFalha: "2026-12-25T09:00:00Z", erro: "boom", falhasSeguidas: 2 } }),
      "job_diario",
    );
    expect(l.nivel).toBe("falha");
    expect(l.erro).toBe("boom");
    expect(l.detalhe).toContain("2 seguidas");
  });

  it("sucesso depois da falha volta a ficar em dia", () => {
    const l = linha(
      base({ job_diario: { ultimoOk: "2026-12-25T10:00:00Z", ultimaFalha: "2026-12-25T09:00:00Z", erro: "boom", falhasSeguidas: 0 } }),
      "job_diario",
    );
    expect(l.nivel).toBe("ok");
  });

  it("tarefa do mês de outro mês fica atrasada", () => {
    expect(linha(base({ job_mensal: { ...vazio, ultimoOk: "2026-11-01T10:00:00Z" } }), "job_mensal").nivel).toBe("atencao");
    expect(linha(base({ job_mensal: { ...vazio, ultimoOk: "2026-12-01T10:00:00Z" } }), "job_mensal").nivel).toBe("ok");
  });

  it("e-mail sem chave e Sentry só na API", () => {
    const s = base();
    s.email.configurado = false;
    expect(linha(s, "email").rotulo).toBe("Desligado");
    expect(linha(s, "sentry", false).rotulo).toBe("Ligado em parte");
  });
});
