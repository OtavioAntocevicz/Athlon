import { Link } from "react-router-dom";
import { Logo } from "./Logo";
import { useAuth } from "@/lib/auth-context";
import { getInitials } from "@/lib/format";
import { NotificacoesPanel } from "./NotificacoesPanel";
import { ProfessorAvisosButton } from "./ProfessorAvisosButton";

export function Header() {
  const { user } = useAuth();

  return (
    <header className="flex items-center justify-between px-4 pb-2 pt-4 sm:px-6">
      <Link to={user?.perfil === "ADM" ? "/admin" : "/"} aria-label="Início">
        <Logo size="sm" />
      </Link>
      <div className="flex items-center gap-2">
        <ProfessorAvisosButton />
        <NotificacoesPanel />
        <Link
          to={user?.perfil === "ADM" ? "/admin/perfil" : "/perfil"}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-sm font-bold text-wood-dark"
          aria-label="Perfil"
        >
          {user ? getInitials(user.nome) : "?"}
        </Link>
      </div>
    </header>
  );
}
