"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { ROTULO_RESULTADO } from "@/lib/gestaoManutencao";
import { rotaDaOcorrencia } from "@/lib/ocorrenciasManutencao";
import { cn } from "@/lib/utils";
import type {
  CategoriaEquipamento,
  EquipamentoDaInspecao,
  OcorrenciaAbertaDaSala,
  ResultadoDoItem,
} from "@/types/gestaoManutencao";
import { TituloDaCategoria } from "../TituloDaCategoria";
import { useModoPrestador } from "./ModoPrestador";
import { COR_DO_RESULTADO, FotoEObservacao } from "./RespostaDoItem";

interface GrupoDaConsulta {
  categoria: CategoriaEquipamento;
  equipamentos: EquipamentoDaInspecao[];
}

function idDoItem(equipamentoId: number, itemId: number) {
  return `item-${equipamentoId}-${itemId}`;
}

/** A ocorrência aberta que nasceu deste item (mesmo equipamento e item). */
function ocorrenciaDoItem(
  abertas: OcorrenciaAbertaDaSala[],
  equipamentoId: number,
  itemId: number,
): OcorrenciaAbertaDaSala | undefined {
  return abertas.find(
    (ocorrencia) => ocorrencia.equipamento === equipamentoId && ocorrencia.item_verificacao === itemId,
  );
}

function plural(quantidade: number, singular: string, varios: string) {
  return `${quantidade} ${quantidade === 1 ? singular : varios}`;
}

/**
 * Inspeção da Sala em consulta: uma linha por item, com o resultado à
 * direita, numa coluna só. Na inspeção finalizada, o resumo no topo leva
 * a cada Não conforme e à ocorrência aberta por ele. A execução (o técnico
 * respondendo) segue com os cartões por equipamento.
 */
export function ConsultaDaInspecao({
  grupos,
  nomes,
  abertas,
  finalizada,
}: {
  grupos: GrupoDaConsulta[];
  nomes: Map<number, string>;
  abertas: OcorrenciaAbertaDaSala[];
  /** Inspeção encerrada (finalizada ou interrompida): mostra o resumo. */
  finalizada: boolean;
}) {
  const prestador = useModoPrestador();
  const itens = grupos.flatMap((grupo) =>
    grupo.equipamentos.flatMap((equipamento) =>
      equipamento.itens.map((item) => ({ equipamento, item })),
    ),
  );
  const contar = (resultado: ResultadoDoItem) =>
    itens.filter(({ item }) => item.resultado === resultado).length;
  const naoConformes = itens.filter(({ item }) => item.resultado === "nao_conforme");
  const semResposta = itens.filter(({ item }) => item.resultado === null).length;

  return (
    <div className="flex flex-col gap-5">
      {finalizada && itens.length > 0 && (
        <section
          aria-label="Resumo da inspeção"
          className="flex flex-col gap-2 rounded-lg border border-border bg-card px-4 py-3"
        >
          <p className="text-[13px] text-foreground">
            <span className="font-semibold">{plural(itens.length, "item", "itens")}</span>
            {" · "}
            {plural(contar("conforme"), "conforme", "conformes")}
            {" · "}
            <span className={cn(naoConformes.length > 0 && "font-semibold text-red-700")}>
              {plural(naoConformes.length, "não conforme", "não conformes")}
            </span>
            {contar("nao_se_aplica") > 0 && ` · ${contar("nao_se_aplica")} não se aplica`}
            {/* A inspeção interrompida pode ter item sem resposta: entra na
                conta, para o total bater com as partes. */}
            {semResposta > 0 && ` · ${semResposta} sem resposta`}
          </p>
          {naoConformes.length > 0 && (
            <ul className="flex flex-col gap-1 border-t border-border pt-2">
              {naoConformes.map(({ equipamento, item }) => {
                const ocorrencia = ocorrenciaDoItem(abertas, equipamento.id, item.id);
                return (
                  <li key={idDoItem(equipamento.id, item.id)} className="flex flex-wrap items-baseline gap-x-3 text-[13px]">
                    <a
                      href={`#${idDoItem(equipamento.id, item.id)}`}
                      className="font-medium text-secondary underline-offset-2 hover:underline"
                    >
                      {nomes.get(equipamento.id) ?? equipamento.tipo_equipamento_nome} · {item.descricao}
                    </a>
                    {ocorrencia && !prestador && (
                      <Link
                        href={rotaDaOcorrencia(ocorrencia.id)}
                        className="text-[12.5px] font-medium text-secondary underline-offset-2 hover:underline"
                      >
                        Ver ocorrência
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {grupos.map((grupo) => (
        <section key={grupo.categoria} className="flex flex-col gap-2">
          <TituloDaCategoria categoria={grupo.categoria} quantidade={grupo.equipamentos.length} />
          <div className="divide-y divide-border rounded-lg border border-border bg-card">
            {grupo.equipamentos.map((equipamento) => {
              const nome = nomes.get(equipamento.id) ?? equipamento.tipo_equipamento_nome;
              return (
                <div
                  key={equipamento.id}
                  className="grid gap-x-4 gap-y-1 px-4 py-2.5 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]"
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="text-[13.5px] font-semibold break-words text-foreground">
                      {nome}
                      {equipamento.identificacao && (
                        <span className="ml-1.5 font-mono text-[11px] font-normal text-muted-foreground">
                          {equipamento.identificacao}
                        </span>
                      )}
                    </p>
                    {/* Toda ocorrência aberta do equipamento (desta ronda ou de antes). */}
                    {abertas
                      .filter((ocorrencia) => ocorrencia.equipamento === equipamento.id)
                      .map((ocorrencia) =>
                        // O prestador não abre as ocorrências: só o aviso.
                        prestador ? (
                          <p
                            key={ocorrencia.id}
                            className="flex items-start gap-1 text-[12px] text-red-700"
                          >
                            <AlertTriangle aria-hidden className="mt-0.5 size-3 shrink-0" />
                            <span>Ocorrência aberta: {ocorrencia.descricao}</span>
                          </p>
                        ) : (
                          <Link
                            key={ocorrencia.id}
                            href={rotaDaOcorrencia(ocorrencia.id)}
                            className="flex items-start gap-1 text-[12px] text-red-700 underline-offset-2 hover:underline"
                          >
                            <AlertTriangle aria-hidden className="mt-0.5 size-3 shrink-0" />
                            <span>Ocorrência aberta: {ocorrencia.descricao}</span>
                          </Link>
                        ),
                      )}
                  </div>
                  <ul className="flex flex-col">
                    {equipamento.itens.map((item) => {
                      return (
                        <li
                          key={item.id}
                          id={idDoItem(equipamento.id, item.id)}
                          className="-mx-2 flex scroll-mt-4 items-start justify-between gap-3 rounded-md px-2 py-1 target:bg-red-600/10"
                        >
                          <div className="flex min-w-0 flex-col gap-1.5">
                            <span className="text-[13px] text-foreground">{item.descricao}</span>
                            {item.resultado === "conforme" && <FotoEObservacao item={item} />}
                          </div>
                          {item.resultado ? (
                            <span
                              className={cn(
                                "shrink-0 rounded-full px-2 py-0.5 text-[11.5px] font-semibold",
                                COR_DO_RESULTADO[item.resultado],
                              )}
                            >
                              {ROTULO_RESULTADO[item.resultado]}
                            </span>
                          ) : (
                            <span role="img" aria-label="Sem resposta" className="flex h-5 shrink-0 items-center px-2">
                              <span className="h-px w-4 bg-muted-foreground/40" />
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
