import api from "./api";
import { buscarArquivo, type ArquivoBaixado } from "./download";
import { ordenarPor, type Ordenacao } from "./ordenacao";
import type {
  CategoriaEquipamento,
  Equipamento,
  EquipamentoNovo,
  ModeloAtendimento,
  NovaSalaPayload,
  PerfilManutencao,
  PerfilManutencaoPayload,
  Sala,
  TipoEquipamento,
  TipoEquipamentoPayload,
  TipoSala,
  TipoSalaPayload,
  UnidadeManutencao,
  UnidadeManutencaoDetalhe,
} from "@/types/gestaoManutencao";

const MODULO_URL = "/modulos/gestao-manutencao/";
const UNIDADES_URL = `${MODULO_URL}unidades-manutencao/`;
const SALAS_URL = `${MODULO_URL}salas/`;

export const ROTA_UNIDADES = "/modulos/gestao-manutencao/unidades";

// ── Unidades e perfil ──────────────────────────────────────────────────

export async function listarUnidadesManutencao(): Promise<UnidadeManutencao[]> {
  const { data } = await api.get<UnidadeManutencao[]>(UNIDADES_URL);
  return data;
}

export async function buscarUnidadeManutencao(id: number): Promise<UnidadeManutencaoDetalhe> {
  const { data } = await api.get<UnidadeManutencaoDetalhe>(`${UNIDADES_URL}${id}/`);
  return data;
}

/** O primeiro envio cria o perfil; os seguintes alteram. */
export async function salvarPerfilManutencao(
  id: number,
  payload: PerfilManutencaoPayload,
): Promise<UnidadeManutencaoDetalhe> {
  const { data } = await api.patch<UnidadeManutencaoDetalhe>(`${UNIDADES_URL}${id}/`, payload);
  return data;
}

// ── Salas e equipamentos ───────────────────────────────────────────────

export async function listarSalas(unidade: number): Promise<Sala[]> {
  const { data } = await api.get<Sala[]>(SALAS_URL, { params: { unidade } });
  return data;
}

export async function criarSala(payload: NovaSalaPayload): Promise<Sala> {
  const { data } = await api.post<Sala>(SALAS_URL, payload);
  return data;
}

export async function atualizarSala(
  id: number,
  payload: Partial<Pick<Sala, "nome" | "tipo_sala" | "ativa">>,
): Promise<Sala> {
  const { data } = await api.patch<Sala>(`${SALAS_URL}${id}/`, payload);
  return data;
}

export async function listarEquipamentos(sala: number): Promise<Equipamento[]> {
  const { data } = await api.get<Equipamento[]>(`${SALAS_URL}${sala}/equipamentos/`);
  return data;
}

export async function criarEquipamento(sala: number, payload: EquipamentoNovo): Promise<Equipamento> {
  const { data } = await api.post<Equipamento>(`${SALAS_URL}${sala}/equipamentos/`, payload);
  return data;
}

export async function atualizarEquipamento(
  sala: number,
  id: number,
  payload: Partial<Pick<Equipamento, "identificacao" | "ativo">>,
): Promise<Equipamento> {
  const { data } = await api.patch<Equipamento>(
    `${SALAS_URL}${sala}/equipamentos/${id}/`,
    payload,
  );
  return data;
}

/** Código novo: a etiqueta antiga deixa de levar à sala. */
export async function reemitirQrCode(sala: number): Promise<Sala> {
  const { data } = await api.post<Sala>(`${SALAS_URL}${sala}/reemitir-qrcode/`);
  return data;
}

/** PDF de etiquetas: da unidade inteira (salas ativas) ou de uma sala. */
export function buscarEtiquetas(
  filtro: { unidade: number } | { sala: number },
): Promise<ArquivoBaixado> {
  return buscarArquivo(`${SALAS_URL}etiquetas/`, filtro, "etiquetas-qr-code.pdf");
}

// ── Catálogo ───────────────────────────────────────────────────────────

export async function listarTiposSala(): Promise<TipoSala[]> {
  const { data } = await api.get<TipoSala[]>(`${MODULO_URL}tipos-sala/`);
  return data;
}

export async function listarTiposEquipamento(): Promise<TipoEquipamento[]> {
  const { data } = await api.get<TipoEquipamento[]>(`${MODULO_URL}tipos-equipamento/`);
  return data;
}

export async function criarTipoSala(payload: TipoSalaPayload): Promise<TipoSala> {
  const { data } = await api.post<TipoSala>(`${MODULO_URL}tipos-sala/`, payload);
  return data;
}

export async function atualizarTipoSala(id: number, payload: TipoSalaPayload): Promise<TipoSala> {
  const { data } = await api.patch<TipoSala>(`${MODULO_URL}tipos-sala/${id}/`, payload);
  return data;
}

export async function criarTipoEquipamento(
  payload: TipoEquipamentoPayload,
): Promise<TipoEquipamento> {
  const { data } = await api.post<TipoEquipamento>(`${MODULO_URL}tipos-equipamento/`, payload);
  return data;
}

export async function atualizarTipoEquipamento(
  id: number,
  payload: TipoEquipamentoPayload,
): Promise<TipoEquipamento> {
  const { data } = await api.patch<TipoEquipamento>(
    `${MODULO_URL}tipos-equipamento/${id}/`,
    payload,
  );
  return data;
}

// ── Rótulos ────────────────────────────────────────────────────────────

/** Busca sem diferenciar acento nem maiúscula. */
export function normalizarBusca(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

const FORMATO_DA_VERSAO = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Sao_Paulo",
});

/** Versão do checklist (SRS §5.2): a data da última alteração dos itens. */
export function rotuloDaVersao(itensAlteradosEm: string | null): string | null {
  return itensAlteradosEm ? FORMATO_DA_VERSAO.format(new Date(itensAlteradosEm)) : null;
}

export const ROTULO_MODELO: Record<ModeloAtendimento, string> = {
  fixo: "Fixo",
  itinerante: "Itinerante",
  terceirizado: "Terceirizado",
};

export const DESCRICAO_MODELO: Record<ModeloAtendimento, string> = {
  fixo: "Profissional de manutenção da própria unidade.",
  itinerante: "Profissional que atende mais de uma unidade.",
  terceirizado: "Prestador de serviço contratado.",
};

export const ROTULO_CATEGORIA: Record<CategoriaEquipamento, string> = {
  infraestrutura: "Infraestrutura",
  equipamento_clinico: "Equipamento clínico",
  mobiliario: "Mobiliário",
  outros: "Outros",
};

export const ORDEM_CATEGORIA: CategoriaEquipamento[] = [
  "infraestrutura",
  "equipamento_clinico",
  "mobiliario",
  "outros",
];

/** De 0 (segunda) a 6 (domingo), como a API. */
export const DIAS_DA_SEMANA = [
  { valor: 0, curto: "Seg", nome: "segunda" },
  { valor: 1, curto: "Ter", nome: "terça" },
  { valor: 2, curto: "Qua", nome: "quarta" },
  { valor: 3, curto: "Qui", nome: "quinta" },
  { valor: 4, curto: "Sex", nome: "sexta" },
  { valor: 5, curto: "Sáb", nome: "sábado" },
  { valor: 6, curto: "Dom", nome: "domingo" },
];

export const DIAS_UTEIS = [0, 1, 2, 3, 4];

const NOME_CURTO_DO_DIA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

/**
 * As próximas datas (a partir de `hoje`, inclusive) que caem nos dias da
 * semana escolhidos: a prévia do que a frequência vai gerar.
 */
export function proximasDatasDaSemana(dias: number[], hoje: string, quantidade = 4): string[] {
  if (dias.length === 0) return [];
  const [ano, mes, dia] = hoje.split("-").map(Number);
  const datas: string[] = [];
  for (let deslocamento = 0; datas.length < quantidade && deslocamento < 14; deslocamento++) {
    const data = new Date(Date.UTC(ano, mes - 1, dia + deslocamento));
    // getUTCDay: 0 = domingo; a API usa 0 = segunda.
    if (dias.includes((data.getUTCDay() + 6) % 7)) datas.push(data.toISOString().slice(0, 10));
  }
  return datas;
}

/** "seg 16/11". */
export function rotuloCurtoDaData(iso: string): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  const semana = NOME_CURTO_DO_DIA[new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()];
  return `${semana} ${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`;
}

/** "Seg, Qua e Sex", "Todos os dias", "A cada 3 dias". */
export function textoDaFrequencia(perfil: PerfilManutencao): string {
  if (perfil.tipo_frequencia === "intervalo") {
    const dias = perfil.intervalo_dias ?? 0;
    return dias === 1 ? "Todos os dias" : `A cada ${dias} dias`;
  }
  const dias = [...(perfil.dias_semana ?? [])].sort((a, b) => a - b);
  if (dias.length === 7) return "Todos os dias";
  const nomes = dias.map((dia) => DIAS_DA_SEMANA[dia]?.curto ?? String(dia));
  if (nomes.length <= 1) return nomes.join("");
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

// ── Ordenação da tela Unidades ─────────────────────────────────────────

export type CampoOrdenavelUnidades =
  | "unidade"
  | "modelo"
  | "responsavel"
  | "frequencia"
  | "ultima_ronda"
  | "proxima_ronda"
  | "ocorrencias"
  | "duracao_suspeita";

/** Rondas por semana: compara "Seg e Qui" com "A cada 3 dias". */
function rondasPorSemana(perfil: PerfilManutencao): number {
  if (perfil.tipo_frequencia === "intervalo") return 7 / (perfil.intervalo_dias || 7);
  return perfil.dias_semana?.length ?? 0;
}

export function ordenarUnidades(
  unidades: UnidadeManutencao[],
  ordenacao: Ordenacao<CampoOrdenavelUnidades> | null,
): UnidadeManutencao[] {
  return ordenarPor(unidades, ordenacao, {
    unidade: (unidade) => unidade.nome,
    modelo: (unidade) => (unidade.perfil ? ROTULO_MODELO[unidade.perfil.modelo_atendimento] : null),
    responsavel: (unidade) => unidade.responsavel?.nome ?? null,
    frequencia: (unidade) => (unidade.perfil ? rondasPorSemana(unidade.perfil) : null),
    ultima_ronda: (unidade) => unidade.ultima_ronda,
    proxima_ronda: (unidade) => unidade.proxima_ronda,
    ocorrencias: (unidade) => unidade.ocorrencias_abertas,
    duracao_suspeita: (unidade) => unidade.salas_duracao_suspeita,
  });
}
