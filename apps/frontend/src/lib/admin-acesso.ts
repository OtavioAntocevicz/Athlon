import type { AuthUser, PermissaoAdmin } from "@athlon/shared-types";
import { useAuth } from "./auth-context";

/** O dono tem todas as permissões; os outros admins só as que o dono marcou. */
export function adminPode(user: AuthUser | null | undefined, permissao: PermissaoAdmin): boolean {
  const acesso = user?.admin;
  return !!acesso && (acesso.dono || acesso.permissoes.includes(permissao));
}

export function useAdminAcesso() {
  const { user } = useAuth();
  return {
    dono: !!user?.admin?.dono,
    pode: (permissao: PermissaoAdmin) => adminPode(user, permissao),
  };
}
