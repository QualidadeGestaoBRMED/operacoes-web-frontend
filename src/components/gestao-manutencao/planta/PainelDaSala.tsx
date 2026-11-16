"use client";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useEquipamentosDaSala, useInspecao } from "@/hooks/useGestaoManutencao";
import { ROTULO_CATEGORIA } from "@/lib/gestaoManutencao";
import type { Sala } from "@/types/gestaoManutencao";
import { SeloSituacaoDaSala } from "./SeloSituacaoDaSala";

const FORMATO_DATA_HORA = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
        {titulo}
      </h3>
      {children}
    </section>
  );
}

function duracaoEmMinutos(segundos: number | null): string | null {
  if (segundos === null) return null;
  const minutos = Math.max(1, Math.round(segundos / 60));
  return `${minutos} min`;
}

/**
 * Painel da sala clicada na planta: a situação, a última inspeção
 * finalizada com o resultado de cada equipamento e as ocorrências abertas.
 * Sem inspeção finalizada, os equipamentos cadastrados.
 */
export function PainelDaSala({
  sala,
  unidadeNome,
  onFechar,
  onVerNaLista,
}: {
  sala: Sala | null;
  unidadeNome: string;
  onFechar: () => void;
  onVerNaLista: () => void;
}) {
  return (
    <Sheet open={sala !== null} onOpenChange={(aberto) => !aberto && onFechar()}>
      <SheetContent>
        {sala && (
          <ConteudoDoPainel sala={sala} unidadeNome={unidadeNome} onVerNaLista={onVerNaLista} />
        )}
      </SheetContent>
    </Sheet>
  );
}

function ConteudoDoPainel({
  sala,
  unidadeNome,
  onVerNaLista,
}: {
  sala: Sala;
  unidadeNome: string;
  onVerNaLista: () => void;
}) {
  const ultima = sala.ultima_inspecao;
  const { inspecao, isLoading, mensagemErro } = useInspecao(ultima?.id ?? null);
  // Sem inspeção finalizada, os equipamentos vêm do cadastro da sala.
  const {
    equipamentos,
    isLoading: carregandoEquipamentos,
    mensagemErro: erroDosEquipamentos,
  } = useEquipamentosDaSala(ultima ? null : sala.id);

  return (
    <div className="scrollbar-discreta flex flex-col gap-5 overflow-y-auto p-6">
      <div className="flex flex-col gap-1.5 pr-6">
        <SheetTitle className="text-[17px] font-semibold">{sala.nome}</SheetTitle>
        <SheetDescription className="text-[12.5px]">
          {sala.tipo_sala_nome} · {unidadeNome}
        </SheetDescription>
        {sala.situacao && <SeloSituacaoDaSala situacao={sala.situacao} />}
      </div>

      <Secao titulo="Última inspeção">
        <p className="text-[13px]">
          {ultima
            ? [
                FORMATO_DATA_HORA.format(new Date(ultima.fim)),
                duracaoEmMinutos(inspecao?.duracao_segundos ?? null),
              ]
                .filter(Boolean)
                .join(" · ")
            : "Nenhuma inspeção finalizada."}
        </p>
      </Secao>

      <Secao titulo="Equipamentos e estrutura">
        {(ultima ? isLoading : carregandoEquipamentos) ? (
          <Skeleton className="h-24 w-full rounded-md" />
        ) : mensagemErro ? (
          <p className="text-[12.5px] text-destructive">
            Não foi possível carregar a inspeção: {mensagemErro}
          </p>
        ) : !ultima && erroDosEquipamentos ? (
          <p className="text-[12.5px] text-destructive">
            Não foi possível carregar os equipamentos: {erroDosEquipamentos}
          </p>
        ) : inspecao ? (
          <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
            {inspecao.equipamentos.map((equipamento) => {
              const naoConformes = equipamento.itens.filter(
                (item) => item.resultado === "nao_conforme",
              ).length;
              return (
                <li key={equipamento.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">
                      {equipamento.tipo_equipamento_nome}
                      {equipamento.identificacao && (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          · {equipamento.identificacao}
                        </span>
                      )}
                    </p>
                    <p className="text-[11.5px] text-muted-foreground">
                      {ROTULO_CATEGORIA[equipamento.categoria]}
                    </p>
                  </div>
                  <span
                    className={
                      naoConformes > 0
                        ? "inline-flex w-fit rounded-full bg-amber-600/15 px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap text-amber-800"
                        : "inline-flex w-fit rounded-full bg-emerald-600/12 px-2 py-0.5 text-[12px] font-semibold whitespace-nowrap text-emerald-800"
                    }
                  >
                    {naoConformes > 0
                      ? `${naoConformes} não ${naoConformes === 1 ? "conforme" : "conformes"}`
                      : "Sem não conformidade"}
                  </span>
                </li>
              );
            })}
            {inspecao.equipamentos.length === 0 && (
              <li className="px-3 py-2 text-[13px] text-muted-foreground">
                Sala sem equipamentos cadastrados.
              </li>
            )}
          </ul>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
            {(equipamentos ?? [])
              .filter((equipamento) => equipamento.ativo)
              .map((equipamento) => (
                <li key={equipamento.id} className="px-3 py-2">
                  <p className="truncate text-[13px] font-medium">
                    {equipamento.tipo_equipamento_nome}
                    {equipamento.identificacao && (
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        · {equipamento.identificacao}
                      </span>
                    )}
                  </p>
                  <p className="text-[11.5px] text-muted-foreground">
                    {ROTULO_CATEGORIA[equipamento.categoria]}
                  </p>
                </li>
              ))}
            {equipamentos?.length === 0 && (
              <li className="px-3 py-2 text-[13px] text-muted-foreground">
                Sala sem equipamentos cadastrados.
              </li>
            )}
          </ul>
        )}
      </Secao>

      {/* Só sem inspeção finalizada a origem é certa: com ela, carregando ou
          com erro, a lista da inspeção é que diz quais são as ocorrências. */}
      {!ultima && sala.situacao === "ocorrencia_aberta" && (
        <Secao titulo="Ocorrências abertas">
          <p className="text-[13px]">A sala tem ocorrência aberta, registrada fora de uma ronda.</p>
        </Secao>
      )}

      {inspecao && (
        <Secao titulo="Ocorrências abertas">
          {inspecao.ocorrencias_abertas.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">Nenhuma ocorrência aberta.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {inspecao.ocorrencias_abertas.map((ocorrencia) => (
                <li
                  key={ocorrencia.id}
                  className="rounded-md border border-red-600/20 bg-red-600/5 px-3 py-2"
                >
                  <p className="text-[13px] font-medium">{ocorrencia.descricao}</p>
                  <p className="text-[11.5px] text-muted-foreground">
                    Aberta em {FORMATO_DATA_HORA.format(new Date(ocorrencia.aberta_em))}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Secao>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        <Button type="button" variant="outline" size="sm" onClick={onVerNaLista}>
          Ver em Salas e equipamentos
        </Button>
      </div>
    </div>
  );
}
