"use client";

import useSWR, { useSWRConfig } from "swr";
import { extrairMensagemErro } from "@/lib/erros";
import {
  atualizarOcorrencia,
  buscarHistoricoDaOcorrencia,
  buscarOcorrencia,
  cancelarOcorrencia,
  concluirOcorrencia,
  listarOcorrencias,
  registrarOcorrencia,
  validarOcorrencia,
  type AtualizarOcorrenciaPayload,
  type FiltroOcorrencias,
  type NovaOcorrenciaPayload,
} from "@/lib/ocorrenciasManutencao";

const CHAVE_OCORRENCIAS = "gestao-manutencao-ocorrencias";

function ehChaveDeOcorrencias(chave: unknown): boolean {
  return Array.isArray(chave) && chave[0] === CHAVE_OCORRENCIAS;
}

export function useOcorrencias(filtro: FiltroOcorrencias) {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    [CHAVE_OCORRENCIAS, "lista", filtro.data_de ?? "", filtro.data_ate ?? ""],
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

/** Ações na ocorrência: ao terminar, atualizam a lista, o detalhe e o histórico. */
export function useAcoesDaOcorrencia() {
  const { mutate } = useSWRConfig();
  const atualizarTudo = () => mutate(ehChaveDeOcorrencias);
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
