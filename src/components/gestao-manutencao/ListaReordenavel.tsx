"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  closestCenter,
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { GripVertical } from "lucide-react";
import { mover } from "@/lib/gestaoManutencao";
import { cn } from "@/lib/utils";

interface PropsDaLista<T extends { id: number }> {
  itens: T[];
  /** Nome do item para a alça e para o aviso do leitor de tela. */
  rotulo: (item: T) => string;
  /** Sem permissão, ou com a lista filtrada: a alça some e nada se move. */
  habilitado: boolean;
  /** Os ids na ordem nova. */
  onReordenar: (ids: number[]) => void;
  /** O conteúdo de cada item; `alca` vai onde a pessoa pega para arrastar. */
  children: (item: T, alca: ReactNode) => ReactNode;
  className?: string;
  classNameDoItem?: string;
}

function ItemReordenavel({
  id,
  habilitado,
  className,
  children,
}: {
  id: number;
  habilitado: boolean;
  className?: string;
  children: (alca: { ref: (no: HTMLElement | null) => void; props: object; arrastando: boolean }) => ReactNode;
}) {
  const { setNodeRef, setActivatorNodeRef, listeners, transform, transition, isDragging } =
    useSortable({ id, disabled: !habilitado });
  // Só na vertical: a lista não anda para os lados ao arrastar.
  const estilo: CSSProperties = {
    transform: transform ? `translate3d(0, ${Math.round(transform.y)}px, 0)` : undefined,
    transition,
  };
  return (
    <li
      ref={setNodeRef}
      style={estilo}
      className={cn(className, isDragging && "relative z-20 shadow-lg")}
    >
      {children({
        ref: setActivatorNodeRef,
        // Os atributos de "botão arrastável" do dnd-kit ficam de fora: a alça
        // já é um botão, com o próprio nome e as setas.
        props: { ...listeners },
        arrastando: isDragging,
      })}
    </li>
  );
}

/**
 * Lista que quem gere a unidade reordena (STC-1111): arrastando pela alça
 * (mouse e toque) ou, com a alça em foco, pelas setas para cima e para
 * baixo. Cada movimento é anunciado ao leitor de tela.
 */
export function ListaReordenavel<T extends { id: number }>({
  itens,
  rotulo,
  habilitado,
  onReordenar,
  children,
  className,
  classNameDoItem,
}: PropsDaLista<T>) {
  // Distância mínima: um toque na alça não vira arraste, e a rolagem da
  // página no celular continua pelo resto da linha.
  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const alcas = useRef(new Map<number, HTMLButtonElement>());
  const [aviso, setAviso] = useState("");
  const ids = itens.map((item) => item.id);

  function moverPara(de: number, para: number, comFoco: boolean) {
    if (para < 0 || para >= itens.length || de === para) return;
    const item = itens[de];
    onReordenar(mover(ids, de, para));
    setAviso(`${rotulo(item)} na posição ${para + 1} de ${itens.length}.`);
    // O React leva o elemento para o lugar novo e o foco pode se perder:
    // volta para a alça do item movido.
    if (comFoco) requestAnimationFrame(() => alcas.current.get(item.id)?.focus());
  }

  // Avisos do arraste ao leitor de tela, em português (o padrão do dnd-kit
  // é em inglês).
  const nomeDe = (id: UniqueIdentifier) => {
    const item = itens.find((atual) => atual.id === Number(id));
    return item ? rotulo(item) : "";
  };
  const posicaoDe = (id: UniqueIdentifier) => `posição ${ids.indexOf(Number(id)) + 1} de ${itens.length}`;
  const acessibilidade = {
    screenReaderInstructions: {
      draggable: "Arraste para mudar a ordem, ou use as setas para cima e para baixo.",
    },
    announcements: {
      onDragStart: ({ active }: { active: { id: UniqueIdentifier } }) => `${nomeDe(active.id)} em movimento.`,
      onDragOver: ({ active, over }: { active: { id: UniqueIdentifier }; over: { id: UniqueIdentifier } | null }) =>
        over ? `${nomeDe(active.id)} sobre a ${posicaoDe(over.id)}.` : undefined,
      onDragEnd: ({ active, over }: { active: { id: UniqueIdentifier }; over: { id: UniqueIdentifier } | null }) =>
        over ? `${nomeDe(active.id)} na ${posicaoDe(over.id)}.` : `${nomeDe(active.id)} não mudou de lugar.`,
      onDragCancel: ({ active }: { active: { id: UniqueIdentifier } }) =>
        `${nomeDe(active.id)} não mudou de lugar.`,
    },
  };

  function aoSoltar({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    moverPara(ids.indexOf(Number(active.id)), ids.indexOf(Number(over.id)), false);
  }

  return (
    <DndContext
      sensors={sensores}
      collisionDetection={closestCenter}
      onDragEnd={aoSoltar}
      accessibility={acessibilidade}
    >
      {/* `relative`: o aviso `sr-only` tem posição absoluta e, sem um bloco
          posicionado em volta, ficaria preso à janela, no ponto em que a
          lista termina; com a lista longa, abaixo da tela, esticando a página. */}
      <div className="relative">
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ul className={className}>
            {itens.map((item, indice) => (
              <ItemReordenavel key={item.id} id={item.id} habilitado={habilitado} className={classNameDoItem}>
                {({ ref, props, arrastando }) =>
                  children(
                    item,
                    habilitado ? (
                      <button
                        type="button"
                        ref={(no) => {
                          ref(no);
                          if (no) alcas.current.set(item.id, no);
                          else alcas.current.delete(item.id);
                        }}
                        {...props}
                        aria-label={`Mover ${rotulo(item)}, posição ${indice + 1} de ${itens.length}`}
                        title="Arraste para mudar a ordem (ou use as setas para cima e para baixo)"
                        onKeyDown={(evento) => {
                          if (evento.key === "ArrowUp" || evento.key === "ArrowDown") {
                            evento.preventDefault();
                            moverPara(indice, indice + (evento.key === "ArrowUp" ? -1 : 1), true);
                          }
                        }}
                        className={cn(
                          "flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none",
                          arrastando && "cursor-grabbing",
                        )}
                      >
                        <GripVertical aria-hidden className="size-4" />
                      </button>
                    ) : null,
                  )
                }
              </ItemReordenavel>
            ))}
          </ul>
        </SortableContext>
        <p role="status" aria-live="polite" className="sr-only">
          {aviso}
        </p>
      </div>
    </DndContext>
  );
}
