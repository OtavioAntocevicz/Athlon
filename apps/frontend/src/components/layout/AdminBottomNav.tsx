import { Home, Users, GraduationCap, Pencil, UserCircle } from "lucide-react";
import { DockNav, type DockItem } from "./DockNav";

const adminNav: DockItem[] = [
  { to: "/admin", icon: Home, label: "Início", end: true },
  { to: "/admin/professores", icon: GraduationCap, label: "Treinadores" },
  { to: "/admin/alunos", icon: Users, label: "Alunos" },
  { to: "/admin/edicao", icon: Pencil, label: "Edição" },
  { to: "/admin/perfil", icon: UserCircle, label: "Perfil" },
];

export function AdminBottomNav() {
  return <DockNav items={adminNav} wide />;
}
