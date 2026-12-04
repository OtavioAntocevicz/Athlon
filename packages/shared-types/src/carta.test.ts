import { describe, expect, it } from "vitest";
import {
  ajustePresenca,
  configModalidadeSchema,
  calcularCarta,
  configCarta,
  estrelasParaEscala,
  geralTecnico,
  inferirPosicao,
  mediaRodada,
  proximoValorColegas,
  tierDaCarta,
} from "./carta.js";

const attrs = (v: number) => Object.fromEntries(configCarta("VOLEI").atributos.map((a) => [a.key, v]));

describe("carta do aluno", () => {
  it("pesos de cada posição somam 1", () => {
    for (const m of ["VOLEI", "FUTEBOL", "FUTSAL", "BASQUETE", "HANDEBOL", "OUTRO"]) {
      for (const p of configCarta(m).posicoes) {
        const soma = Object.values(p.pesos).reduce((a, b) => a + b, 0);
        expect(soma).toBeCloseTo(1, 5);
      }
    }
  });

  it("geral técnico usa os pesos da posição", () => {
    const a = { ...attrs(60), lev: 90 };
    expect(geralTecnico("VOLEI", "lev", a)).toBeGreaterThan(geralTecnico("VOLEI", "pon", a));
  });

  it("60% treinador e 40% colegas", () => {
    const c = calcularCarta({ modalidade: "VOLEI", posicao: "cor", atributosTreinador: attrs(80), valorColegas: 70, presentes: 0, totalChamadas: 0 });
    expect(c.geral).toBe(76);
    expect(c.partes).toEqual({ treinador: 80, colegas: 70, presenca: 0 });
    expect(c.atributos.saq).toBe(76);
  });

  it("sem colegas vale só o treinador", () => {
    const c = calcularCarta({ modalidade: "VOLEI", posicao: "cor", atributosTreinador: attrs(80), valorColegas: null, presentes: 0, totalChamadas: 0 });
    expect(c.geral).toBe(80);
  });

  it("presença: 100% +2, 75% 0, 50% -2, nada -3", () => {
    expect(ajustePresenca(8, 8)).toBe(2);
    expect(ajustePresenca(6, 8)).toBe(0);
    expect(ajustePresenca(4, 8)).toBe(-2);
    expect(ajustePresenca(0, 8)).toBe(-3);
    expect(ajustePresenca(1, 1)).toBe(0);
  });

  it("rodada precisa de 3 votos e apara extremos com 5 ou mais", () => {
    expect(mediaRodada([5, 5])).toBeNull();
    expect(mediaRodada([3, 4, 5])).toBe(4);
    expect(mediaRodada([1, 4, 4, 4, 5])).toBe(4);
  });

  it("valor dos colegas anda no máximo 5 pontos (2 no geral)", () => {
    expect(proximoValorColegas(null, 70, 5)).toBe(75);
    expect(proximoValorColegas(70, 70, 1)).toBe(65);
    expect(proximoValorColegas(70, 70, 3)).toBeCloseTo(estrelasParaEscala(3), 5);
  });

  it("vôlei: Dedicação no lugar de Defesa, avaliação antiga continua valendo", () => {
    expect(configCarta("VOLEI").atributos.map((a) => a.abbr)).toEqual(["SAQ", "REC", "LEV", "ATA", "BLO", "DED"]);
    const antiga = { saq: 70, rec: 70, lev: 70, ata: 70, blo: 70, def: 90 };
    const c = calcularCarta({ modalidade: "VOLEI", posicao: "lib", atributosTreinador: antiga, valorColegas: null, presentes: 0, totalChamadas: 0 });
    expect(c.atributos.ded).toBe(90);
    expect(c.atributos.def).toBeUndefined();
  });

  it("níveis", () => {
    expect(tierDaCarta(45).key).toBe("pedra");
    expect(tierDaCarta(69).key).toBe("pedra");
    expect(tierDaCarta(70).key).toBe("bronze");
    expect(tierDaCarta(89).key).toBe("prata");
    expect(tierDaCarta(90).key).toBe("ouro");
    expect(tierDaCarta(98).key).toBe("ouro");
    expect(tierDaCarta(99).key).toBe("lenda");
  });

  it("aceita configuração editada pelo admin", () => {
    const cfg = {
      atributos: [
        { key: "a", abbr: "AAA", nome: "A" },
        { key: "b", abbr: "BBB", nome: "B" },
      ],
      posicoes: [{ key: "x", abbr: "X", nome: "X", pesos: { a: 1, b: 0 } }],
    };
    const c = calcularCarta({ modalidade: cfg, posicao: "x", atributosTreinador: { a: 90, b: 40 }, valorColegas: null, presentes: 0, totalChamadas: 0 });
    expect(c.geral).toBe(90);
    expect(Object.keys(c.atributos)).toEqual(["a", "b"]);
  });

  it("valida configuração: no máximo 6 atributos e pesos somando 100%", () => {
    const base = configCarta("VOLEI");
    expect(configModalidadeSchema.safeParse(base).success).toBe(true);
    const sete = { ...base, atributos: [...base.atributos, { key: "zzz", abbr: "ZZZ", nome: "Extra" }] };
    expect(configModalidadeSchema.safeParse(sete).success).toBe(false);
    const pesoErrado = { ...base, posicoes: [{ ...base.posicoes[0], pesos: { saq: 0.5 } }] };
    expect(configModalidadeSchema.safeParse(pesoErrado).success).toBe(false);
  });

  it("reconhece posição escrita à mão", () => {
    expect(inferirPosicao("VOLEI", "Líbero")).toBe("lib");
    expect(inferirPosicao("VOLEI", "ponteira")).toBe("pon");
    expect(inferirPosicao("VOLEI", "")).toBe("cor");
    expect(inferirPosicao("FUTEBOL", "Goleiro")).toBe("gol");
  });
});
