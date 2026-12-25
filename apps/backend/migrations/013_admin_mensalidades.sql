-- Mensalidade isentada pelo admin: o valor vai a zero e o original fica guardado para desfazer.
ALTER TABLE "Pagamento" ADD COLUMN IF NOT EXISTS valor_original_centavos INTEGER;
-- Vencimento corrigido pelo admin: editar a turma não volta para o dia padrão.
ALTER TABLE "Pagamento" ADD COLUMN IF NOT EXISTS vencimento_ajustado BOOLEAN NOT NULL DEFAULT false;
