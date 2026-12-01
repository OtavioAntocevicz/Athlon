import { Home, Wallet, Users, Shirt, Trophy, Mail, Megaphone, MessageSquare, UserCircle } from "lucide-react";
import { useComprovantesFilaCount } from "@/lib/use-comprovantes-fila-count";
import { useAuth } from "@/lib/auth-context";
import { useAlunoBloqueado } from "@/lib/use-aluno-bloqueado";
import { alunoPrecisaVerificarEmail } from "@/lib/aluno-email";
import { DockNav, type DockItem } from "./DockNav";

export function BottomNav() {
  const { user } = useAuth();
  const { bloqueado } = useAlunoBloqueado();
  const filaComprovantes = useComprovantesFilaCount();

  const professorNav: DockItem[] = [
    { to: "/", icon: Home, label: "Início", end: true },
    { to: "/turmas", icon: Shirt, label: "Turmas" },
    { to: "/alunos", icon: Users, label: "Alunos" },
    { to: "/mensalidades", icon: Wallet, label: "Financeiro", badge: filaComprovantes },
    { to: "/eventos", icon: Trophy, label: "Eventos" },
  ];

  const alunoNav: DockItem[] = [
    { to: "/", icon: Home, label: "Início", end: true },
    { to: "/minhas-turmas", icon: Shirt, label: "Turmas" },
    { to: "/mensalidades", icon: Wallet, label: "Financeiro" },
    { to: "/eventos", icon: Trophy, label: "Eventos" },
    { to: "/meus-avisos", icon: Megaphone, label: "Avisos" },
  ];

  const alunoNavPendenteEmail: DockItem[] = [
    { to: "/verificar-email", icon: Mail, label: "Verificar" },
    { to: "/chamados", icon: MessageSquare, label: "Chamados" },
    { to: "/perfil", icon: UserCircle, label: "Perfil" },
  ];

  const alunoItems = alunoPrecisaVerificarEmail(user)
    ? alunoNavPendenteEmail
    : bloqueado
      ? alunoNav.filter((item) => item.to !== "/minhas-turmas")
      : alunoNav;

  return <DockNav items={user?.perfil === "ALUNO" ? alunoItems : professorNav} />;
}
