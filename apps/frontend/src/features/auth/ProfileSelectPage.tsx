import { useLayoutEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronRight, ClipboardList, User } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PageEnter } from "@/components/ui/page-enter";
import { CourtLines } from "@/components/ui/court-lines";

type ProfileOptionProps = {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  variant: "professor" | "aluno";
  onClick: () => void;
};

function ProfileOption({ title, subtitle, icon: Icon, variant, onClick }: ProfileOptionProps) {
  const isProfessor = variant === "professor";

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative w-full overflow-hidden rounded-3xl p-4 text-left transition-transform active:scale-[0.99] ${
        isProfessor ? "bg-wood" : "bg-white text-ink"
      }`}
    >
      {isProfessor && <CourtLines variant="side" />}
      <div className="relative flex items-center gap-3.5">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] ${
            isProfessor ? "bg-accent text-wood-dark" : "bg-muted text-primary"
          }`}
        >
          <Icon className="h-6 w-6" strokeWidth={2.2} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-semibold">{title}</p>
          <p
            className={`mt-0.5 line-clamp-2 text-[13px] leading-snug ${
              isProfessor ? "text-white/80" : "text-muted-foreground"
            }`}
          >
            {subtitle}
          </p>
        </div>
        <ChevronRight
          className={`h-5 w-5 shrink-0 transition-transform group-hover:translate-x-0.5 ${
            isProfessor ? "text-accent" : "text-muted-foreground"
          }`}
        />
      </div>
    </button>
  );
}

export function ProfileSelectPage() {
  const navigate = useNavigate();

  useLayoutEffect(() => {
    const html = document.documentElement;
    const { body } = document;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";

    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
    };
  }, []);

  return (
    <div className="fixed inset-x-0 top-0 bottom-0 mx-auto flex max-w-mobile flex-col overflow-hidden bg-background px-6 pb-2 pt-10">

      <div className="flex min-h-0 flex-1 flex-col gap-12 overflow-hidden">
        <PageEnter variant="fade">
          <header className="relative shrink-0 text-center">
            <p className="text-2xl font-bold leading-tight text-primary">ATHLON</p>
            <p className="mt-0.5 text-sm font-medium text-accent-strong">
              Gestão esportiva para treinadores e atletas
            </p>
          </header>
        </PageEnter>

        <PageEnter variant="fade" delay={60} className="flex shrink-0 justify-center">
          <div className="relative flex aspect-square w-full max-w-[280px] items-center justify-center">
            <img
              src="/logo.png"
              alt="Athlon"
              className="relative h-full w-full object-contain drop-shadow-[0_16px_28px_rgba(46,28,19,0.28)]"
              draggable={false}
            />
          </div>
        </PageEnter>

        <div className="shrink-0 space-y-4">
          <PageEnter variant="fade" delay={100} className="text-center">
            <h1 className="num text-[32px] leading-none text-ink">Como você vai entrar?</h1>
            <p className="mt-1 text-sm text-muted-foreground">Escolha seu perfil para continuar</p>
          </PageEnter>

          <div className="space-y-2.5">
            <PageEnter variant="fade" delay={150}>
              <ProfileOption
                variant="professor"
                icon={ClipboardList}
                title="Sou Treinador"
                subtitle="Crie turmas, acompanhe mensalidades e valide comprovantes dos alunos."
                onClick={() => navigate("/login/professor")}
              />
            </PageEnter>
            <PageEnter variant="fade" delay={150}>
              <ProfileOption
                variant="aluno"
                icon={User}
                title="Sou Aluno"
                subtitle="Veja suas turmas, pague mensalidades e envie comprovantes pelo celular."
                onClick={() => navigate("/login/aluno")}
              />
            </PageEnter>
          </div>
        </div>
      </div>

      <div className="shrink-0 pt-1 text-center safe-bottom">
        <p className="text-xs leading-snug text-muted-foreground">
          Ao entrar, você concorda com nossos{" "}
          <Link
            to="/termos"
            className="font-medium text-primary underline decoration-primary/30"
          >
            Termos de Uso
          </Link>{" "}
          e{" "}
          <Link
            to="/privacidade"
            className="font-medium text-primary underline decoration-primary/30"
          >
            Privacidade
          </Link>
        </p>
      </div>
    </div>
  );
}
