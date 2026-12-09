import assert from "node:assert/strict";
import { test } from "node:test";
import { assertArquivoUrlDoPagamento, assertFotoUrlDaTurma, escapeHtml, fotoEhDaTurma } from "./security.js";

test("escapeHtml escapa caracteres perigosos", () => {
  assert.equal(
    escapeHtml('<script>alert("x")</script>'),
    "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
  );
});

test("assertArquivoUrlDoPagamento aceita URL válida", () => {
  const pagamentoId = "pag-123";
  assert.doesNotThrow(() =>
    assertArquivoUrlDoPagamento(pagamentoId, `comprovantes/${pagamentoId}/arquivo.jpg`),
  );
});

test("assertArquivoUrlDoPagamento rejeita URL de outro pagamento", () => {
  assert.throws(
    () => assertArquivoUrlDoPagamento("pag-123", "comprovantes/outro-pag/arquivo.jpg"),
    /Arquivo inválido para esta mensalidade/,
  );
});

test("assertArquivoUrlDoPagamento rejeita path traversal", () => {
  assert.throws(
    () => assertArquivoUrlDoPagamento("pag-123", "comprovantes/pag-123/../outro.jpg"),
    /Arquivo inválido/,
  );
});

const BASE = "https://fotos.exemplo.com";

test("assertFotoUrlDaTurma aceita foto do storage na pasta da turma", () => {
  assert.doesNotThrow(() =>
    assertFotoUrlDaTurma("t1", `${BASE}/turmas-fotos/turmas/t1/Ab_c-123.jpg`, `${BASE}/`),
  );
});

test("assertFotoUrlDaTurma rejeita URL externa, de outra turma ou com caminho extra", () => {
  for (const url of [
    "https://evil.example/turmas-fotos/turmas/t1/a.jpg",
    `${BASE}/turmas-fotos/turmas/t2/a.jpg`,
    `${BASE}/turmas-fotos/turmas/t1/../t2/a.jpg`,
    `${BASE}/turmas-fotos/turmas/t1/sub/a.jpg`,
    `${BASE}/turmas-fotos/turmas/t1/a.svg`,
    `${BASE}.evil.com/turmas-fotos/turmas/t1/a.jpg`,
  ]) {
    assert.throws(() => assertFotoUrlDaTurma("t1", url, BASE), /Foto inválida/, url);
  }
});

test("assertFotoUrlDaTurma sem storage configurado responde indisponível", () => {
  assert.throws(() => assertFotoUrlDaTurma("t1", `${BASE}/turmas-fotos/turmas/t1/a.jpg`, null), /não configurado/);
});

test("fotoEhDaTurma só libera apagar arquivo da própria turma", () => {
  assert.equal(fotoEhDaTurma("t1", `${BASE}/turmas-fotos/turmas/t1/a.jpg`), true);
  assert.equal(fotoEhDaTurma("t1", `${BASE}/turmas-fotos/turmas/t2/a.jpg`), false);
  assert.equal(fotoEhDaTurma("t1", "https://evil.example/x/turmas-fotos/turmas/t2/a.jpg"), false);
  assert.equal(fotoEhDaTurma("t1", null), false);
});
