import api from "./api";
import { ordenarPor, type Ordenacao } from "./ordenacao";
import type {
  ClassificacaoOcorrencia,
  HistoricoDaOcorrencia,
  Ocorrencia,
  OcorrenciaDetalhe,
  OrigemOcorrencia,
  StatusOcorrencia,
} from "@/types/gestaoManutencao";

const OCORRENCIAS_URL = "/modulos/gestao-manutencao/ocorrencias/";

export const ROTA_OCORRENCIAS = "/modulos/gestao-manutencao/ocorrencias";

/** Mesmo link do card da corretiva no Gestor de Demandas (backend, cards.py). */
export function rotaDaOcorrencia(id: number): string {
  return `${ROTA_OCORRENCIAS}?ocorrencia=${id}`;
}

export const ORDEM_STATUS_OCORRENCIA: StatusOcorrencia[] = [
  "aberta",
  "em_execucao",
  "aguardando_orcamento",
  "aguardando_material",
  "aguardando_terceiro",
  "aguardando_validacao",
  "concluida",
  "cancelada",
];

export const ROTULO_STATUS_OCORRENCIA: Record<StatusOcorrencia, string> = {
  aberta: "Aberta",
  em_execucao: "Em execução",
  aguardando_orcamento: "Aguardando orçamento",
  aguardando_material: "Aguardando material",
  aguardando_terceiro: "Aguardando terceiro",
  aguardando_validacao: "Aguardando validação",
  concluida: "Concluída",
  cancelada: "Cancelada",
};

export const STATUS_FINAIS_OCORRENCIA: StatusOcorrencia[] = ["concluida", "cancelada"];

export const ORDEM_CLASSIFICACAO_OCORRENCIA: ClassificacaoOcorrencia[] = [
  "correcao_imediata",
  "depende_orcamento",
  "depende_material",
  "depende_terceiro",
];

export const ROTULO_CLASSIFICACAO_OCORRENCIA: Record<ClassificacaoOcorrencia, string> = {
  correcao_imediata: "Correção imediata",
  depende_orcamento: "Depende de orçamento",
  depende_material: "Depende de material",
  depende_terceiro: "Depende de terceiro",
};

export const ROTULO_ORIGEM_OCORRENCIA: Record<OrigemOcorrencia, string> = {
  ronda: "Ronda",
  avulsa: "Fora de rota",
};

export const ROTULO_EVENTO_OCORRENCIA: Record<string, string> = {
  ocorrencia_aberta: "Registrou a ocorrência",
  status_alterado: "Mudou o status",
  classificacao_alterada: "Mudou a classificação",
  prioridade_alterada: "Mudou a prioridade",
  responsavel_alterado: "Trocou o responsável",
  prestador_alterado: "Definiu o terceiro",
  data_acionamento_alterada: "Mudou a data de acionamento",
  prazo_previsto_alterado: "Mudou o prazo previsto",
  pedido_f2w_alterado: "Registrou o pedido no F2W",
  evidencias_enviadas: "Enviou fotos",
  evidencia_removida: "Removeu uma foto",
  ocorrencia_concluida: "Concluiu",
  conclusao_aprovada: "Aprovou a conclusão",
  conclusao_devolvida: "Devolveu a conclusão",
  ocorrencia_cancelada: "Cancelou",
  constatacao_desvinculada: "Desvinculou uma constatação",
};

/** Onde: sala · equipamento, ou a unidade na ocorrência sem sala. */
export function localDaOcorrencia(ocorrencia: Ocorrencia): string {
  const equipamento = ocorrencia.equipamento
    ? ocorrencia.equipamento.identificacao
      ? `${ocorrencia.equipamento.nome} (${ocorrencia.equipamento.identificacao})`
      : ocorrencia.equipamento.nome
    : null;
  return [ocorrencia.sala?.nome, equipamento].filter(Boolean).join(" · ") || "Sem sala";
}

export type CampoOrdenavelOcorrencias =
  | "aberta_em"
  | "unidade"
  | "local"
  | "classificacao"
  | "status"
  | "responsavel";

export function ordenarOcorrencias(
  ocorrencias: Ocorrencia[],
  ordenacao: Ordenacao<CampoOrdenavelOcorrencias> | null,
): Ocorrencia[] {
  return ordenarPor(ocorrencias, ordenacao, {
    aberta_em: (ocorrencia) => ocorrencia.aberta_em,
    unidade: (ocorrencia) => ocorrencia.unidade.nome,
    local: (ocorrencia) => localDaOcorrencia(ocorrencia),
    classificacao: (ocorrencia) =>
      ORDEM_CLASSIFICACAO_OCORRENCIA.indexOf(ocorrencia.classificacao_tratativa),
    status: (ocorrencia) => ORDEM_STATUS_OCORRENCIA.indexOf(ocorrencia.status),
    responsavel: (ocorrencia) => ocorrencia.responsavel?.nome ?? null,
  });
}

export interface FiltroOcorrencias {
  data_de?: string;
  data_ate?: string;
}

/**
 * Sem período, o backend devolve as abertas e as encerradas dos últimos 90
 * dias; com período, as abertas nele (até 366 dias).
 */
export async function listarOcorrencias(filtro: FiltroOcorrencias): Promise<Ocorrencia[]> {
  const { data } = await api.get<Ocorrencia[]>(OCORRENCIAS_URL, { params: filtro });
  return data;
}

export async function buscarOcorrencia(id: number): Promise<OcorrenciaDetalhe> {
  const { data } = await api.get<OcorrenciaDetalhe>(`${OCORRENCIAS_URL}${id}/`);
  return data;
}

export async function buscarHistoricoDaOcorrencia(id: number): Promise<HistoricoDaOcorrencia> {
  const { data } = await api.get<HistoricoDaOcorrencia>(`${OCORRENCIAS_URL}${id}/historico/`);
  return data;
}

export async function cancelarOcorrencia(
  id: number,
  justificativa: string,
): Promise<OcorrenciaDetalhe> {
  const { data } = await api.post<OcorrenciaDetalhe>(`${OCORRENCIAS_URL}${id}/cancelar/`, {
    justificativa,
  });
  return data;
}
