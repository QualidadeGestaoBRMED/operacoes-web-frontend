"use client";

import { Building2 } from "lucide-react";
import type { OrdemNoCelular } from "@/components/OrdenarNoCelular";
import { Skeleton } from "@/components/ui/skeleton";
import {
  hojeDasRondas,
  motivosSemRondas,
  ROTULO_MODELO,
  textoDaFrequencia,
  type CampoOrdenavelUnidades,
} from "@/lib/gestaoManutencao";
import { formatarDataISO } from "@/lib/gestaoRH";
import { cn } from "@/lib/utils";
import type { UnidadeManutencao } from "@/types/gestaoManutencao";

/** A ordem padrão é a do computador (por nome); as outras, o que mais se procura. */
export const ORDENS_DAS_UNIDADES_NO_CELULAR: OrdemNoCelular<CampoOrdenavelUnidades>[] = [
  { valor: "nome", rotulo: "Nome", ordenacao: null },
  {
    valor: "ocorrencias",
    rotulo: "Ocorrências",
    ordenacao: { campo: "ocorrencias", direcao: "desc" },
  },
  {
    valor: "ultima_ronda",
    rotulo: "Última ronda",
    ordenacao: { campo: "ultima_ronda", direcao: "asc" },
  },
];

/** "03/12" no ano corrente; de outro ano, com o ano. */
function dataCurta(dia: string | null): string {
  if (!dia) return "—";
  const data = formatarDataISO(dia);
  return dia.slice(0, 4) === hojeDasRondas().slice(0, 4) ? data.slice(0, 5) : data;
}

/** A linha do perfil do cartão: modelo · frequência · responsável. */
export function textoDoPerfil(unidade: UnidadeManutencao): string {
  const perfil = unidade.perfil;
  if (!perfil) return "Sem perfil de manutenção";
  return [
    ROTULO_MODELO[perfil.modelo_atendimento],
    textoDaFrequencia(perfil),
    unidade.responsavel?.nome ?? "sem responsável",
  ].join(" · ");
}

/** A linha das rondas do cartão. */
/**
 * "Última ronda 04/12 · próxima 08/12". Sem próxima, com o perfil ativo,
 * "sem próxima programada"; sem perfil ativo, só a última (a página já diz
 * por quê).
 */
export function textoDasRondas(unidade: UnidadeManutencao): string {
  const { ultima_ronda: ultima, proxima_ronda: proxima } = unidade;
  if (!ultima && !proxima) return "Nenhuma ronda ainda";
  if (!ultima) return `Próxima ronda ${dataCurta(proxima)}`;
  const texto = `Última ronda ${dataCurta(ultima)}`;
  if (proxima) return `${texto} · próxima ${dataCurta(proxima)}`;
  return unidade.perfil?.ativo ? `${texto} · sem próxima programada` : texto;
}

/** Mesmo desenho das etiquetas da tabela. */
function Etiqueta({ texto, atencao = false }: { texto: string; atencao?: boolean }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded px-1.5 py-px text-[10px] font-bold whitespace-nowrap uppercase",
        atencao ? "bg-amber-600/15 text-amber-800" : "bg-muted text-muted-foreground",
      )}
    >
      {texto}
    </span>
  );
}

function CartaoDaUnidade({
  unidade,
  onAbrir,
}: {
  unidade: UnidadeManutencao;
  onAbrir: (unidade: UnidadeManutencao) => void;
}) {
  const { semResponsavel, semSalaAtiva } = motivosSemRondas(unidade);
  const perfil = unidade.perfil;
  const suspeitas = unidade.salas_duracao_suspeita ?? 0;
  const etiquetas = [
    !unidade.ativa && { texto: "Unidade desativada", atencao: false },
    perfil && !perfil.ativo && { texto: "Perfil desativado", atencao: true },
    semResponsavel && { texto: "Sem responsável", atencao: true },
    semSalaAtiva && { texto: "Sem sala ativa", atencao: true },
  ].filter((etiqueta): etiqueta is { texto: string; atencao: boolean } => Boolean(etiqueta));

  return (
    <article className="rounded-lg border border-border bg-card">
      <button
        type="button"
        onClick={() => onAbrir(unidade)}
        className={cn(
          "flex w-full flex-col gap-1 rounded-lg p-3 text-left focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none",
          !unidade.ativa && "text-muted-foreground",
        )}
      >
        <span className="flex items-start justify-between gap-2">
          <span className="min-w-0 text-[15px] font-semibold break-words">{unidade.nome}</span>
          {etiquetas.length > 0 && (
            <span className="flex shrink-0 flex-wrap justify-end gap-1 pt-0.5">
              {etiquetas.map((etiqueta) => (
                <Etiqueta key={etiqueta.texto} texto={etiqueta.texto} atencao={etiqueta.atencao} />
              ))}
            </span>
          )}
        </span>
        <span className="text-[12.5px] break-words text-muted-foreground">
          {textoDoPerfil(unidade)}
        </span>
        <span className="text-[12.5px] text-muted-foreground tabular-nums">
          {textoDasRondas(unidade)}
        </span>
        {(unidade.ocorrencias_abertas > 0 || suspeitas > 0) && (
          <span className="flex flex-wrap gap-x-3 text-[12.5px] font-semibold">
            {unidade.ocorrencias_abertas > 0 && (
              <span className="text-red-700">
                {unidade.ocorrencias_abertas}{" "}
                {unidade.ocorrencias_abertas === 1 ? "ocorrência aberta" : "ocorrências abertas"}
              </span>
            )}
            {suspeitas > 0 && (
              <span className="text-amber-700">
                {suspeitas} {suspeitas === 1 ? "sala com duração suspeita" : "salas com duração suspeita"}
              </span>
            )}
          </span>
        )}
      </button>
    </article>
  );
}

/**
 * A lista de Unidades no celular (STC-1274): um cartão por unidade com
 * perfil, sempre com as mesmas linhas (perfil, rondas e o que pede ação).
 * As sem perfil vêm depois, abertas, num grupo próprio: não entram nas
 * rondas, e quem gere a unidade cadastra o perfil dali.
 */
export function UnidadesEmCartoes({
  unidades,
  carregandoPrimeiraVez,
  onAbrir,
  onCadastrarPerfil,
}: {
  /** Já filtradas e ordenadas, com as desativadas no fim. */
  unidades: UnidadeManutencao[];
  carregandoPrimeiraVez: boolean;
  onAbrir: (unidade: UnidadeManutencao) => void;
  onCadastrarPerfil: (unidade: UnidadeManutencao) => void;
}) {
  // Desativada sem perfil fica com as demais desativadas, no fim: não há o
  // que cadastrar nela.
  const semPerfil = unidades.filter((unidade) => unidade.ativa && !unidade.perfil);
  const comPerfil = unidades.filter((unidade) => !(unidade.ativa && !unidade.perfil));

  if (carregandoPrimeiraVez) {
    return (
      <div className="flex flex-col gap-3 px-4 pb-6">
        {Array.from({ length: 3 }, (_, indice) => (
          <Skeleton key={indice} className="h-24 w-full rounded-lg" />
        ))}
      </div>
    );
  }

  if (unidades.length === 0) {
    return (
      <div className="px-4 pb-6">
        <div className="flex flex-col items-center gap-2 rounded-lg border border-border bg-card px-4 py-12 text-center text-muted-foreground">
          <Building2 aria-hidden className="size-8" />
          <span className="text-sm font-medium">Nenhuma unidade encontrada</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 px-4 pb-6">
      {comPerfil.map((unidade) => (
        <CartaoDaUnidade key={unidade.id} unidade={unidade} onAbrir={onAbrir} />
      ))}

      {semPerfil.length > 0 && (
        <section aria-labelledby="grupo-sem-perfil" className="flex flex-col gap-2">
          <h2 id="grupo-sem-perfil" className="pt-1 text-[12.5px] text-muted-foreground">
            <span className="font-semibold text-foreground">Sem perfil · {semPerfil.length}</span>
            {" · não entram nas rondas"}
          </h2>
          <ul className="flex flex-col overflow-hidden rounded-lg border border-border bg-card">
            {semPerfil.map((unidade) => (
              <li
                key={unidade.id}
                className="flex items-center gap-2 border-b border-border last:border-b-0"
              >
                <button
                  type="button"
                  onClick={() => onAbrir(unidade)}
                  className="min-w-0 flex-1 truncate px-3 py-3 text-left text-[14px] font-medium focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                >
                  {unidade.nome}
                </button>
                {unidade.pode_gerir && (
                  <button
                    type="button"
                    onClick={() => onCadastrarPerfil(unidade)}
                    aria-label={`Cadastrar perfil de ${unidade.nome}`}
                    className="shrink-0 px-3 py-3 text-[12.5px] font-semibold text-secondary focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                  >
                    Cadastrar perfil ›
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-[12px] text-muted-foreground">
        {unidades.length} {unidades.length === 1 ? "unidade" : "unidades"}
      </p>
    </div>
  );
}
