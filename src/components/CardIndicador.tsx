import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type CorCard = "vencido" | "atencao" | "andamento" | "neutro";

// Card de indicador dos painéis do Atlas (Gestão RH, Manutenção). Mesmo desenho e semáforo dos
// cards da Matriz de Conformidade (legalizacao/ResumoCards.tsx): card tingido
// na cor, número grande, ícone.
export const COR_TEXTO: Record<CorCard, string> = {
  vencido: "text-red-600",
  atencao: "text-amber-700",
  andamento: "text-cyan-700",
  neutro: "text-slate-600",
};

const COR_FUNDO_CARD: Record<CorCard, string> = {
  vencido: "bg-red-600/10",
  atencao: "bg-amber-700/10",
  andamento: "bg-cyan-700/10",
  neutro: "bg-slate-500/10",
};

const COR_FUNDO_ICONE: Record<CorCard, string> = {
  vencido: "bg-red-600/15",
  atencao: "bg-amber-700/15",
  andamento: "bg-cyan-700/15",
  neutro: "bg-slate-500/15",
};

const COR_ANEL: Record<CorCard, string> = {
  vencido: "ring-red-600/60",
  atencao: "ring-amber-700/60",
  andamento: "ring-cyan-700/60",
  neutro: "ring-slate-500/60",
};

interface CardIndicadorProps {
  rotulo: string;
  valor: number | string;
  legenda: ReactNode;
  cor: CorCard;
  Icone: LucideIcon;
  /**
   * Com `onClick`, o card vira botão. Card de filtro passa `selecionado`
   * (vira `aria-pressed`); card que abre um detalhe não passa.
   */
  onClick?: () => void;
  selecionado?: boolean;
  /**
   * Reserva duas linhas para o rótulo, quebrando em vez de cortar: na grade
   * de 5 colunas um rótulo longo não cabe, e a altura igual mantém os
   * números alinhados entre os cards. "2xl": só a partir de 1536 px, quando
   * a grade fica larga; abaixo disso, uma linha.
   */
  rotuloEmDuasLinhas?: boolean | "2xl";
  /** Menos espaço interno e número menor, para a grade não empurrar a lista. */
  compacto?: boolean;
  /** Dica do navegador ao passar o mouse no card. */
  dica?: string;
  /** Classes de posição na grade (ex.: ocupar 2 colunas). */
  className?: string;
}

export function CardIndicador({
  rotulo,
  valor,
  legenda,
  cor,
  Icone,
  onClick,
  selecionado,
  rotuloEmDuasLinhas = false,
  compacto = false,
  dica,
  className,
}: CardIndicadorProps) {
  const Elemento = onClick ? "button" : "div";
  return (
    <Elemento
      {...(onClick && { type: "button" as const, onClick })}
      {...(onClick && selecionado !== undefined && { "aria-pressed": selecionado })}
      title={dica}
      className={cn(
        "flex min-w-0 items-start justify-between gap-2 rounded-xl border border-border text-left shadow-sm",
        compacto ? "px-4 py-3" : "p-4",
        COR_FUNDO_CARD[cor],
        onClick &&
          "cursor-pointer transition-shadow hover:shadow-md focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none",
        selecionado && cn("ring-2", COR_ANEL[cor]),
        className,
      )}
    >
      <div className="min-w-0">
        <div
          className={cn(
            "text-[11px] font-semibold tracking-wide text-muted-foreground uppercase",
            rotuloEmDuasLinhas === true && "line-clamp-2 min-h-[2lh]",
            rotuloEmDuasLinhas === "2xl" &&
              "sm:truncate 2xl:line-clamp-2 2xl:min-h-[2lh] 2xl:whitespace-normal",
            rotuloEmDuasLinhas === false && "sm:truncate",
          )}
        >
          {rotulo}
        </div>
        {/* Menor no celular, onde os cards vêm em pares: "1.355:52:00" (horas
            da rede) cabe em meia linha a 360 px. Se ainda não couber, corta
            em vez de sair do card. */}
        <div
          className={cn(
            "mt-1 truncate font-bold tabular-nums",
            compacto ? "text-xl" : "text-xl sm:text-2xl",
            COR_TEXTO[cor],
          )}
          title={String(valor)}
        >
          {valor}
        </div>
        <div className="mt-0.5 line-clamp-2 text-[11px] font-medium text-muted-foreground">
          {legenda}
        </div>
      </div>
      <div
        className={cn(
          "hidden size-9 shrink-0 items-center justify-center self-center rounded-full sm:flex",
          COR_FUNDO_ICONE[cor],
          COR_TEXTO[cor],
        )}
      >
        <Icone aria-hidden className="size-4" />
      </div>
    </Elemento>
  );
}
