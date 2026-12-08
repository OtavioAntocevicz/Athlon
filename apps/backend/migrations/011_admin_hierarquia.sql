-- Hierarquia de admins: um dono (acesso total, gerencia os outros admins) e admins com permissões.
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS admin_dono BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Usuario" ADD COLUMN IF NOT EXISTS admin_permissoes TEXT[] NOT NULL DEFAULT '{}';

-- Só pode existir um dono.
CREATE UNIQUE INDEX IF NOT EXISTS usuario_admin_dono_unico ON "Usuario" (admin_dono) WHERE admin_dono;

-- O admin mais antigo (o do seed) vira o dono.
UPDATE "Usuario" SET admin_dono = true
 WHERE id = (SELECT id FROM "Usuario" WHERE perfil = 'ADM' ORDER BY criado_em, id LIMIT 1)
   AND NOT EXISTS (SELECT 1 FROM "Usuario" WHERE admin_dono);

-- A conta do dono não pode ser excluída, desativada, perder o perfil ADM nem deixar de ser dona,
-- nem pelo app nem por SQL direto no banco.
CREATE OR REPLACE FUNCTION proteger_admin_dono() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.admin_dono THEN
      RAISE EXCEPTION 'A conta do dono do sistema não pode ser excluída';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.admin_dono AND (NOT NEW.admin_dono OR NOT NEW.ativo OR NEW.perfil <> 'ADM') THEN
    RAISE EXCEPTION 'A conta do dono do sistema não pode ser desativada nem perder o acesso de admin';
  END IF;
  IF NEW.admin_dono AND NEW.perfil <> 'ADM' THEN
    RAISE EXCEPTION 'Só um admin pode ser o dono do sistema';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS usuario_proteger_dono ON "Usuario";
CREATE TRIGGER usuario_proteger_dono
  BEFORE UPDATE OR DELETE ON "Usuario"
  FOR EACH ROW EXECUTE FUNCTION proteger_admin_dono();

-- Auditoria sobrevive à exclusão de um admin: guarda nome e e-mail e solta o vínculo.
ALTER TABLE "AuditoriaAdmin" ADD COLUMN IF NOT EXISTS admin_nome TEXT;
ALTER TABLE "AuditoriaAdmin" ADD COLUMN IF NOT EXISTS admin_email TEXT;
ALTER TABLE "AuditoriaAdmin" ALTER COLUMN admin_usuario_id DROP NOT NULL;
ALTER TABLE "AuditoriaAdmin" DROP CONSTRAINT IF EXISTS "AuditoriaAdmin_admin_usuario_id_fkey";
ALTER TABLE "AuditoriaAdmin"
  ADD CONSTRAINT "AuditoriaAdmin_admin_usuario_id_fkey"
  FOREIGN KEY (admin_usuario_id) REFERENCES "Usuario"(id) ON DELETE SET NULL;
