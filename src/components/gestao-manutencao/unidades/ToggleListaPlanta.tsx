import Link from "next/link";
import { ROTA_LISTA_DAS_UNIDADES, ROTA_PLANTA_DAS_UNIDADES } from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";

const CLASSE_OPCAO =
  "rounded-md px-4 py-1.5 text-[12.5px] font-medium text-muted-foreground outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50";

/**
 * Lista e Planta da tela Unidades, como Mapa e Lista da Legalização
 * (`ToggleMapaLista`): duas rotas, ligadas por links com cara de seletor.
 * A Planta é a padrão (`/unidades`) e mostra uma unidade por vez; a Lista
 * fica em `/unidades/lista`. Quem vê uma unidade só nem chega aqui (vai
 * direto para a página dela).
 */
export function ToggleListaPlanta({
  ativo,
  children,
}: {
  ativo: "lista" | "planta";
  /** À direita do seletor (na Planta, a escolha da unidade). */
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3 sm:px-7">
      <nav aria-label="Visão das unidades" className="flex rounded-md bg-muted p-0.5">
        <Link
          href={ROTA_LISTA_DAS_UNIDADES}
          aria-current={ativo === "lista" ? "page" : undefined}
          className={cn(CLASSE_OPCAO, ativo === "lista" && "bg-card font-semibold text-foreground shadow-xs")}
        >
          Lista
        </Link>
        <Link
          href={ROTA_PLANTA_DAS_UNIDADES}
          aria-current={ativo === "planta" ? "page" : undefined}
          className={cn(CLASSE_OPCAO, ativo === "planta" && "bg-card font-semibold text-foreground shadow-xs")}
        >
          Planta
        </Link>
      </nav>
      {children}
    </div>
  );
}
