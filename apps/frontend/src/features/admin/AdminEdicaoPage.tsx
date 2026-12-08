import { useNavigate } from "react-router-dom";
import {
  UserPlus,
  UserMinus,
  ArrowRightLeft,
  Unlock,
  UserCog,
  Users,
  ChevronRight,
  Pencil,
  MessageSquare,
  ScrollText,
  IdCard,
  Database,
  ShieldCheck,
} from "lucide-react";
import type { PermissaoAdmin } from "@athlon/shared-types";
import { useAdminAcesso } from "@/lib/admin-acesso";
import { AdminShell } from "@/components/layout/AdminShell";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/PageHeader";
import { PageEnter } from "@/components/ui/page-enter";

/** `permissao`: só aparece para quem tem; `dono`: só para o dono do sistema. */
type Acao = {
  to: string;
  icon: typeof Database;
  title: string;
  desc: string;
  permissao?: PermissaoAdmin;
  dono?: boolean;
};

const acoes: Acao[] = [
  {
    to: "/admin/administradores",
    icon: ShieldCheck,
    title: "Administradores",
    desc: "Criar admins e escolher o que cada um pode fazer",
    dono: true,
  },
  {
    to: "/admin/uso",
    permissao: "USO",
    icon: Database,
    title: "Uso do sistema",
    desc: "Espaço do banco (Railway) e dos arquivos (Cloudflare R2)",
  },
  {
    to: "/admin/cartas",
    icon: IdCard,
    title: "Cartas dos alunos",
    desc: "Atributos e posições da carta de cada modalidade",
  },
  {
    to: "/admin/auditoria",
    permissao: "AUDITORIA",
    icon: ScrollText,
    title: "Log de auditoria",
    desc: "Histórico de ações administrativas",
  },
  {
    to: "/admin/chamados",
    permissao: "CHAMADOS",
    icon: MessageSquare,
    title: "Chamados",
    desc: "Suporte aberto por alunos e treinadores",
  },
  {
    to: "/admin/edicao/matricular",
    permissao: "ALUNOS",
    icon: UserPlus,
    title: "Matricular aluno",
    desc: "Adicionar um aluno a uma turma",
  },
  {
    to: "/admin/edicao/remover",
    permissao: "ALUNOS",
    icon: UserMinus,
    title: "Remover da turma",
    desc: "Afastar aluno de uma turma",
  },
  {
    to: "/admin/edicao/trocar",
    permissao: "ALUNOS",
    icon: ArrowRightLeft,
    title: "Trocar de turma",
    desc: "Sair de uma e entrar em outra",
  },
  {
    to: "/admin/edicao/desbloquear",
    permissao: "ALUNOS",
    icon: Unlock,
    title: "Desbloquear inadimplência",
    desc: "Liberar aluno bloqueado na turma",
  },
  {
    to: "/admin/edicao/professores",
    permissao: "TREINADORES",
    icon: UserCog,
    title: "Treinadores",
    desc: "Ativar, desativar ou excluir treinadores",
  },
  {
    to: "/admin/alunos?semTurma=true",
    icon: Users,
    title: "Alunos sem turma",
    desc: "Ver e matricular quem está sem grupo",
  },
];

export function AdminEdicaoPage() {
  const navigate = useNavigate();
  const acesso = useAdminAcesso();
  const visiveis = acoes.filter((a) => (a.dono ? acesso.dono : !a.permissao || acesso.pode(a.permissao)));

  return (
    <AdminShell>
      <PageEnter variant="fade">
        <PageHeader
          title="Edição"
          subtitle="Ações administrativas na plataforma"
        />

        <div className="space-y-2.5">
          {visiveis.map(({ to, icon: Icon, title, desc }) => (
            <Card
              key={to}
              className="flex cursor-pointer items-center gap-3 p-3 active:scale-[0.99]"
              onClick={() => navigate(to)}
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-muted text-primary">
                <Icon className="h-5 w-5" strokeWidth={2.25} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-primary">{title}</p>
                <p className="text-xs text-muted-foreground">{desc}</p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Card>
          ))}
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
          <Pencil className="h-3.5 w-3.5" />
          Use com cuidado - as ações afetam turmas e acessos reais
        </p>
      </PageEnter>
    </AdminShell>
  );
}
