import api from "./api";
import { ordenarPor, type Ordenacao } from "./ordenacao";
import type {
  ClassificacaoOcorrencia,
  HistoricoDaOcorrencia,
  Ocorrencia,
  OcorrenciaDetalhe,
  OrigemOcorrencia,
  PrioridadeOcorrencia,
  StatusOcorrencia,
  RondaDaOcorrencia,
} from "@/types/gestaoManutencao";

const OCORRENCIAS_URL = "/modulos/gestao-manutencao/ocorrencias/";

export const ROTA_OCORRENCIAS = "/modulos/gestao-manutencao/ocorrencias";
export const ROTA_RECORRENCIA = `${ROTA_OCORRENCIAS}/recorrencia`;
export const ROTA_CONCORDANCIA = "/modulos/gestao-manutencao/concordancia";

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
  validacao: "Validação",
};

export const ROTULO_EVENTO_OCORRENCIA: Record<string, string> = {
  ocorrencia_aberta: "Registrou a ocorrência",
  status_alterado: "Mudou o status",
  classificacao_alterada: "Mudou a classificação",
  prioridade_alterada: "Mudou a prioridade",
  responsavel_alterado: "Trocou o responsável",
  prestador_alterado: "Definiu o terceiro",
  data_acionamento_alterada: "Mudou a data de acionamento",
  prazo_previsto_alterado: "Mudou a previsão de conclusão",
  pedido_f2w_alterado: "Registrou o nº do pedido",
  evidencias_enviadas: "Enviou fotos",
  evidencia_removida: "Removeu uma foto",
  ocorrencia_concluida: "Concluiu",
  ja_corrigi: "Corrigiu na hora",
  conclusao_aprovada: "Aprovou a conclusão",
  conclusao_devolvida: "Devolveu a conclusão",
  ocorrencia_cancelada: "Cancelou",
  constatacao_vinculada: "Vinculou uma constatação",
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

// ── Agrupadas por ronda (STC-1161) ─────────────────────────────────────

/** Uma entrada da lista "Por ronda": a ronda com as ocorrências dela que
 * passaram nos filtros, ou a ocorrência fora da ronda, que tem card próprio. */
export type GrupoDeOcorrencias =
  | {
      tipo: "ronda";
      chave: string;
      ronda: RondaDaOcorrencia;
      unidade: Ocorrencia["unidade"];
      /** As da ronda que passaram nos filtros; as contagens são da ronda inteira. */
      ocorrencias: Ocorrencia[];
      prazo: string | null;
    }
  | { tipo: "avulsa"; chave: string; ocorrencia: Ocorrencia; prazo: string | null };

export function chaveDaRonda(ronda: number): string {
  return `ronda-${ronda}`;
}

/** Agrupa na ordem em que as ocorrências chegam (a primeira de cada ronda
 * define a posição dela). */
export function agruparPorRonda(ocorrencias: Ocorrencia[]): GrupoDeOcorrencias[] {
  const grupos: GrupoDeOcorrencias[] = [];
  const daRonda = new Map<number, Extract<GrupoDeOcorrencias, { tipo: "ronda" }>>();
  for (const ocorrencia of ocorrencias) {
    // `!`: tolera a resposta sem o campo (backend anterior à STC-1160).
    if (!ocorrencia.ronda) {
      grupos.push({
        tipo: "avulsa",
        chave: `ocorrencia-${ocorrencia.id}`,
        ocorrencia,
        prazo: ocorrencia.prazo_do_card,
      });
      continue;
    }
    const existente = daRonda.get(ocorrencia.ronda.id);
    if (existente) {
      existente.ocorrencias.push(ocorrencia);
      continue;
    }
    const grupo = {
      tipo: "ronda" as const,
      chave: chaveDaRonda(ocorrencia.ronda.id),
      ronda: ocorrencia.ronda,
      unidade: ocorrencia.unidade,
      ocorrencias: [ocorrencia],
      prazo: ocorrencia.prazo_do_card,
    };
    daRonda.set(ocorrencia.ronda.id, grupo);
    grupos.push(grupo);
  }
  return grupos;
}

/** As contagens da ronda para a tela: `em aberto` sem as que só esperam a
 * validação, que vêm à parte. */
export function pendenciasDaRonda(ronda: RondaDaOcorrencia) {
  const { total, abertas, aguardando_validacao: faltaValidar } = ronda.ocorrencias;
  return { total, emAberto: Math.max(abertas - faltaValidar, 0), faltaValidar };
}

/** Quantas ainda pedem ação do técnico: na ronda, as em aberto; fora dela, 1 ou 0. */
export function emAbertoNoGrupo(grupo: GrupoDeOcorrencias): number {
  if (grupo.tipo === "ronda") return pendenciasDaRonda(grupo.ronda).emAberto;
  const { status } = grupo.ocorrencia;
  return STATUS_FINAIS_OCORRENCIA.includes(status) || status === "aguardando_validacao" ? 0 : 1;
}

export function dataDoGrupo(grupo: GrupoDeOcorrencias): string {
  return grupo.tipo === "ronda" ? grupo.ronda.data_prevista : grupo.ocorrencia.aberta_em.slice(0, 10);
}

export type CampoOrdenavelGrupos = "data" | "unidade" | "situacao" | "prazo";

/** Sem ordenação escolhida, a mais recente primeiro. */
export function ordenarGrupos(
  grupos: GrupoDeOcorrencias[],
  ordenacao: Ordenacao<CampoOrdenavelGrupos> | null,
): GrupoDeOcorrencias[] {
  return ordenarPor(grupos, ordenacao ?? { campo: "data", direcao: "desc" }, {
    data: dataDoGrupo,
    unidade: (grupo) =>
      (grupo.tipo === "ronda" ? grupo.unidade : grupo.ocorrencia.unidade).nome.toLocaleLowerCase(
        "pt-BR",
      ),
    situacao: emAbertoNoGrupo,
    prazo: (grupo) => grupo.prazo,
  });
}

export interface FiltroOcorrencias {
  data_de?: string;
  data_ate?: string;
  /** As abertas por esta ronda, em qualquer status e data (STC-1146). */
  ronda?: number;
}

/** O link do card da ronda no Gestor de Demandas (backend, cards.py). */
export function rotaDasOcorrenciasDaRonda(ronda: number): string {
  return `${ROTA_OCORRENCIAS}?ronda=${ronda}`;
}

/**
 * Sem período, o backend devolve as abertas e as encerradas dos últimos 90
 * dias; com período, as abertas nele (até 366 dias); com a ronda, todas as
 * dela.
 */
export async function listarOcorrencias(filtro: FiltroOcorrencias): Promise<Ocorrencia[]> {
  const { data } = await api.get<Ocorrencia[]>(OCORRENCIAS_URL, { params: filtro });
  return data;
}

/** As prioridades ativas, na ordem, para o Detalhe da Ocorrência. */
export async function listarPrioridades(): Promise<PrioridadeOcorrencia[]> {
  const { data } = await api.get<PrioridadeOcorrencia[]>(`${OCORRENCIAS_URL}prioridades/`);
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

export interface NovaOcorrenciaPayload {
  /** Da ronda: a inspeção da sala, o equipamento e o item não conforme. */
  inspecao_sala?: number;
  item_verificacao?: number;
  /** Avulsa (fora de rota): a unidade, com sala e equipamento opcionais. */
  unidade?: number;
  sala?: number | null;
  equipamento?: number | null;
  descricao: string;
  classificacao_tratativa: ClassificacaoOcorrencia;
  ja_corrigi?: boolean;
  descricao_servico?: string;
  fotos?: File[];
  fotos_conclusao?: File[];
}

/** Registra a ocorrência; com fotos, vai em multipart. */
export async function registrarOcorrencia(
  payload: NovaOcorrenciaPayload,
): Promise<OcorrenciaDetalhe> {
  const corpo = new FormData();
  for (const [campo, valor] of Object.entries(payload)) {
    if (valor === undefined || valor === null) continue;
    if (Array.isArray(valor)) for (const foto of valor) corpo.append(campo, foto);
    else corpo.append(campo, String(valor));
  }
  const { data } = await api.post<OcorrenciaDetalhe>(OCORRENCIAS_URL, corpo);
  return data;
}

export interface AtualizarOcorrenciaPayload {
  status?: StatusOcorrencia;
  classificacao_tratativa?: ClassificacaoOcorrencia;
  responsavel?: number | null;
  prestador?: number | null;
  data_acionamento?: string | null;
  prazo_previsto?: string | null;
  pedido_f2w?: string;
  /** Só quem gere a unidade (`pode_definir_prioridade`). */
  prioridade?: number | null;
}

/** Status que quem atua na unidade escolhe; os demais vêm da conclusão,
 * da validação e do cancelamento. */
export const STATUS_DO_ACOMPANHAMENTO: StatusOcorrencia[] = [
  "aberta",
  "em_execucao",
  "aguardando_orcamento",
  "aguardando_material",
  "aguardando_terceiro",
];

export async function atualizarOcorrencia(
  id: number,
  payload: AtualizarOcorrenciaPayload,
): Promise<OcorrenciaDetalhe> {
  const { data } = await api.patch<OcorrenciaDetalhe>(`${OCORRENCIAS_URL}${id}/`, payload);
  return data;
}

export async function concluirOcorrencia(
  id: number,
  descricaoServico: string,
  fotos: File[],
): Promise<OcorrenciaDetalhe> {
  const corpo = new FormData();
  corpo.append("descricao_servico", descricaoServico);
  for (const foto of fotos) corpo.append("fotos", foto);
  const { data } = await api.post<OcorrenciaDetalhe>(`${OCORRENCIAS_URL}${id}/concluir/`, corpo);
  return data;
}

export async function validarOcorrencia(
  id: number,
  aprovar: boolean,
  justificativa: string,
): Promise<OcorrenciaDetalhe> {
  const { data } = await api.post<OcorrenciaDetalhe>(`${OCORRENCIAS_URL}${id}/validar/`, {
    aprovar,
    justificativa,
  });
  return data;
}
