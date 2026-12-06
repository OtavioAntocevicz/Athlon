import { cn } from "@/lib/cn";
import { Eye, EyeOff } from "lucide-react";
import { forwardRef, useState, type InputHTMLAttributes } from "react";

const BASE =
  "flex h-12 w-full rounded-lg border-[1.5px] border-line bg-white px-4 text-base text-ink placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-accent/40 sm:text-sm";

/**
 * Campo de texto. Com `type="password"` ganha o botão de olho: toca para mostrar a senha,
 * toca de novo para esconder.
 */
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, type, ...props }, ref) {
    const [visivel, setVisivel] = useState(false);

    if (type !== "password") {
      return <input ref={ref} type={type} className={cn(BASE, className)} {...props} />;
    }

    return (
      <div className="relative">
        <input ref={ref} type={visivel ? "text" : "password"} className={cn(BASE, "pr-12", className)} {...props} />
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          aria-label={visivel ? "Esconder senha" : "Mostrar senha"}
          aria-pressed={visivel}
          disabled={props.disabled}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-muted-foreground hover:text-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-accent/40 disabled:opacity-50"
        >
          {visivel ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
        </button>
      </div>
    );
  },
);
