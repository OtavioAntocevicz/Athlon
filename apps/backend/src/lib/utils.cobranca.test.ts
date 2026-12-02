import assert from "node:assert/strict";
import { primeiroMesCobranca, toMesReferenciaDate } from "./utils.js";

const mes = (d: string, dia: number) => toMesReferenciaDate(primeiroMesCobranca(new Date(`${d}T12:00:00`), dia));

// Início antes do vencimento: cobra o próprio mês.
assert.equal(mes("2026-12-02", 10), "2026-12-01");
// Início no dia do vencimento: ainda cobra o mês (vence hoje).
assert.equal(mes("2026-12-10", 10), "2026-12-01");
// Início depois do vencimento: primeira cobrança no mês seguinte.
assert.equal(mes("2026-12-20", 10), "2027-01-01");
// Virada de ano e dia limitado a 28.
assert.equal(mes("2026-02-28", 31), "2026-02-01");

console.log("utils.cobranca: ok");
