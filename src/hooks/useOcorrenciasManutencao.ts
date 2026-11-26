"use client";

import useSWR, { useSWRConfig } from "swr";
import { extrairMensagemErro } from "@/lib/erros";
import { buscarIndicadores, buscarRecorrencia } from "@/lib/gestaoManutencao";
import {
  atualizarOcorrencia,
  buscarHistoricoDaOcorrencia,
  buscarOcorrencia,
  cancelarOcorrencia,
  concluirOcorrencia,
  listarOcorrencias,
  listarPrioridades,
  registrarOcorrencia,
  validarOcorrencia,
  type AtualizarOcorrenciaPayload,
  type FiltroOcorrencias,
  type NovaOcorrenciaPayload,
} from "@/lib/ocorrenciasManutencao";
import type { FiltroIndicadores } from "@/types/gestaoManutencao";

const CHAVE_OCORRENCIAS = "gestao-manutencao-ocorrencias";

function ehChaveDeOcorrencias(chave: unknown): boolean {
  return Array.isArray(chave) && chave[0] === CHAVE_OCORRENCIAS;
}

/**
 * Os indicadores contam rondas e ocorrências: ficam sob a chave das
 * ocorrências (as ações nelas já os atualizam), e as ações na ronda os
 * atualizam por este teste.
 */
export function ehChaveDosIndicadores(chave: unknown): boolean {
  return ehChaveDeOcorrencias(chave) && (chave as unknown[])[1] === "indicadores";
}

/** Cartões de Rondas e Ocorrências; `ativo` falso não busca. */
export function useIndicadoresManutencao(filtro: FiltroIndicadores, ativo = true) {
  const { data, error, isLoading, mutate } = useSWR(
    ativo
      ? [CHAVE_OCORRENCIAS, "indicadores", filtro.data_de ?? "", filtro.data_ate ?? "", filtro.unidade ?? ""]
      : null,
    () => buscarIndicadores(filtro),
    { keepPreviousData: true },
  );
  // Nada de números de outra busca: com keepPreviousData, `data` ainda é a
  // anterior (outro período ou unidade) na falha e enquanto a busca do filtro
  // novo não volta (`isLoading`, sem dado em cache para a chave nova). A tela
  // mostra o carregando nos dois momentos, sem rotular números velhos com o
  // filtro novo. A revalidação da mesma busca (foco na aba) não pisca.
  return {
    indicadores: error || isLoading ? undefined : data,
    carregando: isLoading,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
  };
}

export function useRecorrencia(filtro: FiltroIndicadores & { categoria?: string }) {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    [
      CHAVE_OCORRENCIAS,
      "recorrencia",
      filtro.data_de ?? "",
      filtro.data_ate ?? "",
      filtro.unidade ?? "",
      filtro.categoria ?? "",
    ],
    () => buscarRecorrencia(filtro),
    { keepPreviousData: true },
  );
  // Na falha, nada da busca anterior: com keepPreviousData, `data` ainda
  // seria a de outro filtro, e as linhas já abririam a lista no filtro novo.
  const recorrencia = error ? undefined : data;
  return {
    recorrencia,
    carregandoPrimeiraVez: isLoading && !data,
    atualizando: isValidating && !!recorrencia,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
  };
}

export function useOcorrencias(filtro: FiltroOcorrencias) {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    [CHAVE_OCORRENCIAS, "lista", filtro.data_de ?? "", filtro.data_ate ?? "", filtro.ronda ?? ""],
    () => listarOcorrencias(filtro),
    { keepPreviousData: true },
  );
  return {
    ocorrencias: data,
    carregandoPrimeiraVez: isLoading && !data,
    atualizando: isValidating && !!data,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
  };
}

/** As prioridades ativas; `ativo` falso (quem não define a prioridade) não busca. */
export function usePrioridades(ativo = true) {
  const { data, error } = useSWR(ativo ? [CHAVE_OCORRENCIAS, "prioridades"] : null, listarPrioridades);
  return { prioridades: data, mensagemErro: error ? extrairMensagemErro(error) : null };
}

export function useOcorrencia(id: number | null) {
  const { data, error, isLoading, mutate } = useSWR(
    id === null ? null : [CHAVE_OCORRENCIAS, "detalhe", id],
    () => buscarOcorrencia(id as number),
  );
  return {
    ocorrencia: data,
    carregando: isLoading,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
  };
}

export function useHistoricoDaOcorrencia(id: number | null) {
  const { data, error } = useSWR(
    id === null ? null : [CHAVE_OCORRENCIAS, "historico", id],
    () => buscarHistoricoDaOcorrencia(id as number),
  );
  return { historico: data, mensagemErro: error ? extrairMensagemErro(error) : null };
}

/**
 * Listas que contam as ocorrências abertas (STC-1146): rondas, ronda e
 * equipamentos da sala. Os nomes são os de useGestaoManutencao, escritos aqui
 * porque aquele módulo já importa este.
 */
const CHAVES_COM_CONTAGEM = new Set([
  "gestao-manutencao-rondas",
  "gestao-manutencao-ronda",
  "gestao-manutencao-equipamentos",
]);

function ehChaveComContagem(chave: unknown): boolean {
  return Array.isArray(chave) && CHAVES_COM_CONTAGEM.has(chave[0]);
}

/**
 * Ações na ocorrência: ao terminar, atualizam a lista, o detalhe, o
 * histórico e as contagens de ocorrências abertas das rondas e dos
 * equipamentos.
 */
export function useAcoesDaOcorrencia() {
  const { mutate } = useSWRConfig();
  const atualizarTudo = () =>
    Promise.all([mutate(ehChaveDeOcorrencias), mutate(ehChaveComContagem)]);
  return {
    registrar: async (payload: NovaOcorrenciaPayload) => {
      const ocorrencia = await registrarOcorrencia(payload);
      await atualizarTudo();
      return ocorrencia;
    },
    atualizar: async (id: number, payload: AtualizarOcorrenciaPayload) => {
      const ocorrencia = await atualizarOcorrencia(id, payload);
      await atualizarTudo();
      return ocorrencia;
    },
    concluir: async (id: number, descricaoServico: string, fotos: File[]) => {
      const ocorrencia = await concluirOcorrencia(id, descricaoServico, fotos);
      await atualizarTudo();
      return ocorrencia;
    },
    validar: async (id: number, aprovar: boolean, justificativa: string) => {
      const ocorrencia = await validarOcorrencia(id, aprovar, justificativa);
      await atualizarTudo();
      return ocorrencia;
    },
    cancelar: async (id: number, justificativa: string) => {
      const ocorrencia = await cancelarOcorrencia(id, justificativa);
      await atualizarTudo();
      return ocorrencia;
    },
  };
}
