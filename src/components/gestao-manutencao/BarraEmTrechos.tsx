import { cn } from "@/lib/utils";

/** Cor do trecho que ainda não foi feito. */
export const TRECHO_VAZIO = "bg-muted-foreground/15";

/**
 * Uma barra com um trecho por coisa (item, sala), cada um na sua cor: o
 * andamento se lê pela cor, sem precisar ler o texto ao lado. Decorativa:
 * quem chama diz o mesmo em palavras.
 */
export function BarraEmTrechos({ cores, className }: { cores: string[]; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("flex h-2.5 w-full gap-px overflow-hidden rounded-full bg-muted", className)}
    >
      {cores.map((cor, indice) => (
        <span key={indice} data-testid="trecho-da-barra" className={cn("h-full flex-1", cor)} />
      ))}
    </span>
  );
}
