import { Check } from "lucide-react";
import { PERMISSAO_ADMIN_INFO, PERMISSOES_ADMIN, type PermissaoAdmin } from "@athlon/shared-types";
import { cn } from "@/lib/cn";

/** Lista de permissões para marcar. Ver os dados (painel, treinadores, turmas, alunos) é liberado para todo admin. */
export function PermissoesAdmin({
  value,
  onChange,
  disabled,
}: {
  value: PermissaoAdmin[];
  onChange: (v: PermissaoAdmin[]) => void;
  disabled?: boolean;
}) {
  const alternar = (p: PermissaoAdmin) =>
    onChange(value.includes(p) ? value.filter((x) => x !== p) : PERMISSOES_ADMIN.filter((x) => x === p || value.includes(x)));

  return (
    <div className="space-y-2" role="group" aria-label="Permissões">
      {PERMISSOES_ADMIN.map((p) => {
        const marcado = value.includes(p);
        return (
          <button
            key={p}
            type="button"
            role="checkbox"
            aria-checked={marcado}
            disabled={disabled}
            onClick={() => alternar(p)}
            className={cn(
              "flex w-full items-start gap-3 rounded-xl bg-white p-3 text-left ring-[1.5px] ring-inset transition-colors disabled:opacity-60",
              marcado ? "ring-primary" : "ring-line hover:bg-muted/50",
            )}
          >
            <span
              className={cn(
                "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md ring-[1.5px] ring-inset",
                marcado ? "bg-primary text-white ring-primary" : "ring-line",
              )}
              aria-hidden
            >
              {marcado && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-ink">{PERMISSAO_ADMIN_INFO[p].titulo}</span>
              <span className="block text-xs text-muted-foreground">{PERMISSAO_ADMIN_INFO[p].descricao}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Aviso para páginas que só o dono usa. */
export function SoDono() {
  return (
    <div className="rounded-xl bg-white p-4 text-sm text-muted-foreground">
      Só o dono do sistema gerencia administradores.
    </div>
  );
}
