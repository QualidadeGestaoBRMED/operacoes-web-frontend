"use client";

import { useState } from "react";
import { Ellipsis, PencilRuler, Search, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { Sala } from "@/types/gestaoManutencao";

// A partir de quantas salas a busca aparece: abaixo disso a lista cabe à vista.
const SALAS_PARA_BUSCAR = 8;

function semAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function Secao({
  titulo,
  quantidade,
  children,
}: {
  titulo: string;
  quantidade: number;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-1">
      {/* Fixo no topo da rolagem enquanto a lista da seção passa. Sobe até a
          borda da rolagem (-top-1.5, o pt-1.5 da lista) para cobrir a faixa
          de cima, onde os nomes passavam por trás; o -mt-1.5 com o pt-2.5
          mantém o mesmo lugar fora da rolagem. */}
      <h3 className="sticky -top-1.5 z-10 -mt-1.5 bg-white px-1 pt-2.5 pb-1 text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
        {titulo} ({quantidade})
      </h3>
      {children}
    </section>
  );
}

/**
 * Lista do Editar planta, ao lado da planta (embaixo no celular), com
 * rolagem própria: muitas salas não empurram a planta para fora da tela.
 * Passar o mouse ou o foco numa sala marcada destaca a área dela.
 */
export function PainelDeEdicao({
  salas,
  erroDasSalas,
  semArea,
  nestaPlanta,
  desenhando,
  onMarcar,
  onCancelar,
  onTirar,
  onDestacar,
}: {
  /** Todas as salas ativas; nulo enquanto carregam ou com erro. */
  salas: Sala[] | null;
  erroDasSalas: string | null;
  semArea: Sala[];
  nestaPlanta: Sala[];
  desenhando: Sala | null;
  onMarcar: (sala: Sala) => void;
  onCancelar: () => void;
  onTirar: (sala: Sala) => void;
  onDestacar: (sala: number | null) => void;
}) {
  const [busca, setBusca] = useState("");

  if (desenhando) {
    return (
      <div className="m-2.5 flex flex-col gap-2 rounded-md border border-secondary/40 bg-secondary/5 p-3 text-[13px]">
        <span className="inline-flex items-center gap-1.5 font-semibold text-secondary">
          <PencilRuler aria-hidden className="size-3.5" />
          Marcando {desenhando.nome}
        </span>
        <p>
          Toque no nome de <strong>{desenhando.nome}</strong> na planta. Sem o nome escrito, toque
          no meio da sala.
        </p>
        <p className="text-[12px] text-muted-foreground">
          Na planta em PDF, o toque vai para o nome mais perto. Esc cancela.
        </p>
        <Button type="button" size="sm" variant="outline" className="w-fit" onClick={onCancelar}>
          Cancelar
        </Button>
      </div>
    );
  }

  if (!salas) {
    // Com erro, o aviso acima da planta já oferece tentar de novo: aqui não
    // fica um carregando que nunca acaba.
    return erroDasSalas ? (
      <p className="p-3.5 text-[12.5px] text-destructive">
        As salas não carregaram: tente de novo no aviso acima da planta.
      </p>
    ) : (
      <div className="p-2.5">
        <Skeleton className="h-32 w-full rounded-md" />
      </div>
    );
  }

  if (salas.length === 0) {
    return (
      <p className="p-3.5 text-[12.5px] text-muted-foreground">
        Nenhuma sala cadastrada na unidade: cadastre as salas para marcá-las na planta.
      </p>
    );
  }

  const termo = semAcento(busca.trim());
  const filtrar = (lista: Sala[]) =>
    termo ? lista.filter((sala) => semAcento(sala.nome).includes(termo)) : lista;
  const fora = filtrar(semArea);
  const marcadas = filtrar(nestaPlanta);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Topo fixo: o título, a instrução e a busca não saem de vista. */}
      <div className="flex shrink-0 flex-col gap-3 border-b border-border/60 p-2.5 pb-3">
        <div className="flex flex-col gap-0.5 px-1">
          <h2 className="text-[13px] font-semibold text-foreground">Salas</h2>
          <p className="text-[12px] text-muted-foreground">
            Escolha uma sala e toque no nome dela na planta. Para corrigir uma sala marcada, use
            Marcar de novo.
          </p>
        </div>
        {salas.length >= SALAS_PARA_BUSCAR && (
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={busca}
              onChange={(evento) => setBusca(evento.target.value)}
              placeholder="Buscar sala"
              aria-label="Buscar sala"
              className="h-8 pl-8 text-[13px]"
            />
          </div>
        )}
      </div>

      <div className="scrollbar-discreta flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-2.5 pt-1.5 pb-2.5">
        <Secao titulo="Fora da planta" quantidade={semArea.length}>
          {semArea.length === 0 ? (
            <p className="px-1 text-[12.5px] text-muted-foreground">Todas as salas estão marcadas.</p>
          ) : fora.length === 0 ? (
            <p className="px-1 text-[12.5px] text-muted-foreground">Nenhuma sala com esse nome.</p>
          ) : (
            <ul className="flex flex-col">
              {fora.map((sala) => (
                <li
                  key={sala.id}
                  className="flex items-center gap-2 rounded-md px-1 py-0.5 text-[13px] hover:bg-muted/60"
                >
                  <span className="min-w-0 flex-1 truncate" title={sala.nome}>
                    {sala.nome}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 shrink-0 text-[12.5px]"
                    aria-label={`Marcar ${sala.nome}`}
                    onClick={() => onMarcar(sala)}
                  >
                    Marcar
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Secao>

        <Secao titulo="Nesta planta" quantidade={nestaPlanta.length}>
          {nestaPlanta.length === 0 ? (
            <p className="px-1 text-[12.5px] text-muted-foreground">Nenhuma sala marcada ainda.</p>
          ) : marcadas.length === 0 ? (
            <p className="px-1 text-[12.5px] text-muted-foreground">Nenhuma sala com esse nome.</p>
          ) : (
            <ul className="flex flex-col" onMouseLeave={() => onDestacar(null)}>
              {marcadas.map((sala) => (
                <li
                  key={sala.id}
                  className="flex items-center gap-2 rounded-md px-1 py-0.5 text-[13px] hover:bg-muted/60"
                  onMouseEnter={() => onDestacar(sala.id)}
                  onFocus={() => onDestacar(sala.id)}
                  onBlur={() => onDestacar(null)}
                >
                  <span className="min-w-0 flex-1 truncate" title={sala.nome}>
                    {sala.nome}
                  </span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="size-7 shrink-0"
                        aria-label={`Ações de ${sala.nome}`}
                      >
                        <Ellipsis aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => onMarcar(sala)}>
                        <PencilRuler aria-hidden className="size-3.5" />
                        Marcar de novo
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => onTirar(sala)}>
                        <Undo2 aria-hidden className="size-3.5" />
                        Tirar da planta
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              ))}
            </ul>
          )}
        </Secao>
      </div>
    </div>
  );
}
