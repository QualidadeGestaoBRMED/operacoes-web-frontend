import { isAxiosError } from "axios";
import api from "./api";
import { extrairMensagemErro } from "./erros";
import { hojeNoFusoDoServidor } from "./kanban";
import { buscarArquivo, type ArquivoBaixado } from "./download";
import { ordenarPor, type Ordenacao } from "./ordenacao";
import { enviarArquivo, type AoProgredir } from "./uploadDireto";
import type {
  AreaNaPlanta,
  PontoNaPlanta,
  Prestador,
  PrestadorPayload,
  InspecaoSala,
  LeituraDoQr,
  RespostaGravada,
  ResultadoDoItem,
  PlantaUnidade,
  SalasLidas,
  EscolhaDoNome,
  SituacaoDaSala,
  CategoriaEquipamento,
  Equipamento,
  EquipamentoNovo,
  FiltroIndicadores,
  FiltroRondas,
  IndicadoresManutencao,
  ModeloAtendimento,
  NovaRondaPayload,
  NovaSalaPayload,
  OrigemRonda,
  PerfilManutencao,
  PerfilManutencaoPayload,
  RecorrenciaManutencao,
  RemarcarRondaPayload,
  Ronda,
  RondaDetalhe,
  Sala,
  SituacaoRonda,
  SituacaoSalaDaRonda,
  TipoEquipamento,
  TipoEquipamentoPayload,
  TipoSala,
  TipoSalaPayload,
  UnidadeManutencao,
  UnidadeManutencaoDetalhe,
  ParametrosManutencao,
  DivergenciaDaValidacao,
  UltimaValidadaDoItem,
} from "@/types/gestaoManutencao";

const MODULO_URL = "/modulos/gestao-manutencao/";
const UNIDADES_URL = `${MODULO_URL}unidades-manutencao/`;
const SALAS_URL = `${MODULO_URL}salas/`;
const RONDAS_URL = `${MODULO_URL}rondas/`;
const PLANTAS_URL = `${MODULO_URL}plantas/`;

export const ROTA_RONDAS = "/modulos/gestao-manutencao";
export const ROTA_UNIDADES = "/modulos/gestao-manutencao/unidades";

/** Tela Ronda (STC-1038): as salas da ronda e a situação de cada uma. */
export function rotaDaRonda(ronda: number): string {
  return `${ROTA_RONDAS}/rondas/${ronda}`;
}

/** Validação da ronda pelo coordenador (STC-1227). */
export function rotaDaValidacao(ronda: number): string {
  return `${rotaDaRonda(ronda)}/validar`;
}

/** "1 divergência", "3 divergências", "sem divergência". */
export function textoDasDivergencias(total: number): string {
  if (total === 0) return "sem divergência";
  return total === 1 ? "1 divergência" : `${total} divergências`;
}

/** Inspeção da Sala (STC-1038), em execução ou em consulta. */
export function rotaDaInspecao(inspecao: number): string {
  return `${ROTA_RONDAS}/inspecoes/${inspecao}`;
}

/**
 * Página aberta pela câmera do celular ao ler a etiqueta da sala; é o
 * endereço gravado no QR Code (STC-1030).
 */
export function rotaDaSalaPeloQr(codigo: string): string {
  return `${ROTA_RONDAS}/sala/${encodeURIComponent(codigo)}`;
}

/** Rondas já filtradas pela unidade: o atalho da tela Unidades. */
export function rotaDasRondasDaUnidade(unidade: number): string {
  return `${ROTA_RONDAS}?unidade=${unidade}`;
}

/**
 * Rondas do período de um técnico ou prestador (`responsavel` como
 * "usuario:12") ou de uma unidade, só as validadas com divergência quando
 * `soComDivergencia`: o toque na lista da Concordância no celular (STC-1272).
 */
export function rotaDasRondasDaConcordancia(filtros: {
  data_de: string;
  data_ate: string;
  unidade?: number;
  responsavel?: string;
  soComDivergencia: boolean;
}): string {
  const params = new URLSearchParams({ data_de: filtros.data_de, data_ate: filtros.data_ate });
  if (filtros.soComDivergencia) params.set("divergencia", "1");
  if (filtros.unidade !== undefined) params.set("unidade", String(filtros.unidade));
  if (filtros.responsavel) params.set("responsavel", filtros.responsavel);
  return `${ROTA_RONDAS}?${params}`;
}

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
  payload: Partial<Pick<Sala, "nome" | "tipo_sala" | "ativa" | "planta" | "area">>,
): Promise<Sala> {
  const { data } = await api.patch<Sala>(`${SALAS_URL}${id}/`, payload);
  return data;
}

/**
 * Roteiro sugerido da ronda (STC-1110): os ids de todas as salas ativas da
 * unidade, na ordem nova. Devolve as salas já na ordem.
 */
export async function reordenarSalas(unidade: number, salas: number[]): Promise<Sala[]> {
  const { data } = await api.post<Sala[]>(`${SALAS_URL}reordenar/`, { unidade, salas });
  return data;
}

/**
 * Ativas primeiro, na ordem do roteiro; as desativadas depois, na ordem em
 * que estavam (como o servidor guarda).
 */
export function naOrdemDoRoteiro<T extends { ordem: number; id: number }>(
  itens: T[],
  ativo: (item: T) => boolean,
): T[] {
  return itens.toSorted(
    (a, b) => Number(ativo(b)) - Number(ativo(a)) || a.ordem - b.ordem || a.id - b.id,
  );
}

/**
 * Aviso de ordem não salva. A recusa (400) vem quando a lista mudou por
 * outro lado (sala ou equipamento criado, reativado ou desativado em outra
 * tela): diz isso, em vez dos ids que o servidor cita.
 */
export function mensagemDaOrdem(falha: unknown, lista: "salas" | "equipamentos"): string {
  if (isAxiosError(falha) && falha.response?.status === 400) {
    return `A lista de ${lista} mudou enquanto você reordenava. Confira a ordem e tente de novo.`;
  }
  return `A ordem não foi salva: ${extrairMensagemErro(falha)}`;
}

/** A lista com o item de `de` levado para a posição `para`. */
export function mover<T>(lista: T[], de: number, para: number): T[] {
  const nova = [...lista];
  const [item] = nova.splice(de, 1);
  nova.splice(para, 0, item);
  return nova;
}

// ── Parâmetros de Manutenção (STC-1039) ───────────────────────────────

const PARAMETROS_URL = `${MODULO_URL}parametros/`;

export async function buscarParametrosManutencao(): Promise<ParametrosManutencao> {
  const { data } = await api.get<ParametrosManutencao>(PARAMETROS_URL);
  return data;
}

/** Só o Admin da rede. Envio parcial; vale para as salas iniciadas depois. */
export async function salvarParametrosManutencao(
  payload: Partial<ParametrosManutencao>,
): Promise<ParametrosManutencao> {
  const { data } = await api.patch<ParametrosManutencao>(PARAMETROS_URL, payload);
  return data;
}

// ── Planta da unidade (STC-1098) ───────────────────────────────────────

export function rotaDaUnidade(unidade: number): string {
  return `${ROTA_UNIDADES}/${unidade}`;
}

/** A página da unidade com o perfil de manutenção já aberto. */
export function rotaDoPerfilDaUnidade(unidade: number): string {
  return `${rotaDaUnidade(unidade)}?perfil=abrir`;
}

/**
 * Planta das unidades, para quem vê várias (Lista | Planta, STC-1098): a
 * visão padrão de Unidades. A Lista (a tabela) fica em `/unidades/lista`.
 */
export const ROTA_PLANTA_DAS_UNIDADES = ROTA_UNIDADES;
export const ROTA_LISTA_DAS_UNIDADES = `${ROTA_UNIDADES}/lista`;

export function rotaDaPlantaDaUnidade(unidade: number): string {
  return `${ROTA_PLANTA_DAS_UNIDADES}?unidade=${unidade}`;
}

export async function listarPlantas(unidade: number): Promise<PlantaUnidade[]> {
  const { data } = await api.get<PlantaUnidade[]>(PLANTAS_URL, { params: { unidade } });
  return data;
}

/** PDF, PNG ou JPG; o PDF vira imagem no backend. Direto ao R2 quando há
 * bucket, multipart em dev. */
export function enviarPlanta(
  unidade: number,
  andar: { nome: string; ordem: number },
  arquivo: File,
  aoProgredir?: AoProgredir,
): Promise<PlantaUnidade> {
  return enviarArquivo<PlantaUnidade>(
    PLANTAS_URL,
    arquivo,
    aoProgredir,
    { unidade: String(unidade), nome: andar.nome, ordem: String(andar.ordem) },
    {
      noPreparar: { unidade: String(unidade) },
      naConfirmacao: {
        unidade: String(unidade),
        nome_do_andar: andar.nome,
        ordem: String(andar.ordem),
      },
    },
  );
}

/** Salas lidas da planta pelo nome (STC-1136). */
export async function lerSalasDaPlanta(id: number): Promise<SalasLidas> {
  const { data } = await api.get<SalasLidas>(`${PLANTAS_URL}${id}/salas-lidas/`);
  return data;
}

/** Liga os nomes escolhidos às salas ou cria as salas novas; devolve a leitura de novo. */
export async function confirmarSalasDaPlanta(
  id: number,
  escolhas: EscolhaDoNome[],
): Promise<SalasLidas> {
  const { data } = await api.post<SalasLidas>(`${PLANTAS_URL}${id}/salas-lidas/`, { escolhas });
  return data;
}

export async function atualizarPlanta(
  id: number,
  payload: Partial<Pick<PlantaUnidade, "nome" | "ordem">>,
): Promise<PlantaUnidade> {
  const { data } = await api.patch<PlantaUnidade>(`${PLANTAS_URL}${id}/`, payload);
  return data;
}

export async function removerPlanta(id: number): Promise<void> {
  await api.delete(`${PLANTAS_URL}${id}/`);
}

/** Marca a sala pelo nome com um toque na planta (STC-1176): na planta em
 * PDF, o backend leva o ponto ao nome escrito mais perto. */
export async function marcarSalaNaPlanta(
  sala: number,
  planta: number,
  ponto: PontoNaPlanta,
): Promise<Sala> {
  const { data } = await api.post<Sala>(`${SALAS_URL}${sala}/marcar-na-planta/`, {
    planta,
    x: ponto.x,
    y: ponto.y,
  });
  return data;
}

export async function desenharSala(
  sala: number,
  planta: number | null,
  area: AreaNaPlanta | null,
): Promise<Sala> {
  return atualizarSala(sala, { planta, area });
}

const INSPECOES_URL = `${MODULO_URL}inspecoes-sala/`;
const PRESTADORES_URL = `${MODULO_URL}prestadores/`;

/** Prestadores das unidades que a pessoa gere (STC-1044). */
export async function listarPrestadores(): Promise<Prestador[]> {
  const { data } = await api.get<Prestador[]>(PRESTADORES_URL);
  return data;
}

export async function criarPrestador(payload: PrestadorPayload): Promise<Prestador> {
  const { data } = await api.post<Prestador>(PRESTADORES_URL, payload);
  return data;
}

export async function alterarPrestador(id: number, payload: PrestadorPayload): Promise<Prestador> {
  const { data } = await api.patch<Prestador>(`${PRESTADORES_URL}${id}/`, payload);
  return data;
}

/** A senha nova, que o servidor mostra só nesta resposta. */
export async function gerarSenhaDoPrestador(id: number): Promise<string> {
  const { data } = await api.post<{ senha: string }>(`${PRESTADORES_URL}${id}/senha/`);
  return data.senha;
}

export async function buscarInspecao(id: number): Promise<InspecaoSala> {
  const { data } = await api.get<InspecaoSala>(`${INSPECOES_URL}${id}/`);
  return data;
}

// ── Execução da ronda pelo QR Code (STC-1038) ──────────────────────────

/** O que quem leu o QR Code pode fazer na sala hoje (sem alterar nada). */
export async function lerQrDaSala(codigo: string): Promise<LeituraDoQr> {
  const { data } = await api.get<LeituraDoQr>(
    `${SALAS_URL}qr/${encodeURIComponent(codigo)}/`,
  );
  return data;
}

/**
 * Inicia a inspeção: com o `codigo` lido no QR Code ou, para a sala
 * liberada sem QR Code pela tela Ronda, com a `sala`. A hora é a do
 * servidor, no toque.
 */
export async function iniciarInspecao(
  payload: { ronda: number } & ({ codigo: string } | { sala: number }),
): Promise<InspecaoSala> {
  const { data } = await api.post<InspecaoSala>(INSPECOES_URL, payload);
  return data;
}

/** Ronda não programada, de hoje e de quem leu o QR Code. */
export async function criarRondaNaoProgramada(unidade: number): Promise<RondaDetalhe> {
  const { data } = await api.post<RondaDetalhe>(RONDAS_URL, {
    origem: "nao_programada",
    unidade,
  });
  return data;
}

/** Grava a resposta de um item; o reenvio substitui a anterior. */
export async function responderItem(
  inspecao: number,
  payload: {
    equipamento: number;
    item_verificacao: number;
    resultado: ResultadoDoItem;
    /** Vincula a constatação a uma ocorrência aberta do equipamento. */
    ocorrencia?: number;
  },
): Promise<RespostaGravada> {
  const { data } = await api.put<RespostaGravada>(`${INSPECOES_URL}${inspecao}/respostas/`, payload);
  return data;
}

/**
 * Grava o Conforme com foto e observação (STC-1226). Sem foto nova, o
 * servidor mantém as que o item já tinha no mesmo Conforme.
 */
export async function responderConforme(
  inspecao: number,
  payload: { equipamento: number; item_verificacao: number; fotos: File[]; observacao: string },
): Promise<RespostaGravada> {
  const corpo = new FormData();
  corpo.append("equipamento", String(payload.equipamento));
  corpo.append("item_verificacao", String(payload.item_verificacao));
  corpo.append("resultado", "conforme");
  corpo.append("observacao", payload.observacao);
  for (const foto of payload.fotos) corpo.append("fotos", foto);
  const { data } = await api.put<RespostaGravada>(`${INSPECOES_URL}${inspecao}/respostas/`, corpo);
  return data;
}

/** Finaliza a sala: com o código lido no QR Code, ou sem ele na liberada. */
export async function finalizarInspecao(inspecao: number, codigo?: string): Promise<InspecaoSala> {
  const { data } = await api.post<InspecaoSala>(
    `${INSPECOES_URL}${inspecao}/finalizar/`,
    codigo ? { codigo } : {},
  );
  return data;
}

/** Foto de início (multipart ou direto ao R2, como a planta). */
export function enviarFotoInicio(inspecao: number, arquivo: File): Promise<InspecaoSala> {
  return enviarArquivo<InspecaoSala>(`${INSPECOES_URL}${inspecao}/foto-inicio/`, arquivo);
}

/** Quem gere a unidade libera a sala da ronda de hoje sem o QR Code. */
export async function liberarSalaSemQr(
  ronda: number,
  payload: { sala: number; justificativa: string },
): Promise<RondaDetalhe> {
  const { data } = await api.post<RondaDetalhe>(`${RONDAS_URL}${ronda}/liberar-sem-qr/`, payload);
  return data;
}

export const ROTULO_SITUACAO_DA_SALA: Record<SituacaoDaSala, string> = {
  ocorrencia_aberta: "Ocorrência aberta",
  nao_conforme: "Não conforme na última inspeção",
  conforme: "Conforme",
  sem_inspecao: "Sem inspeção há 30 dias",
};

export const ORDEM_SITUACAO_DA_SALA: SituacaoDaSala[] = [
  "ocorrencia_aberta",
  "nao_conforme",
  "conforme",
  "sem_inspecao",
];

/** Limite do arquivo no backend (`core/arquivos.py`, TAMANHO_MAXIMO_ANEXO). */
export const TAMANHO_MAXIMO_PLANTA = 35 * 1024 * 1024;
const EXTENSOES_PLANTA = ["pdf", "png", "jpg", "jpeg"];

/** O que impede enviar este arquivo como planta, conferido na escolha (o
 * backend confere de novo): formato e tamanho. Nulo se puder enviar. */
export function problemaNoArquivoDaPlanta(arquivo: Pick<File, "name" | "size">): string | null {
  const extensao = arquivo.name.includes(".") ? arquivo.name.split(".").pop()!.toLowerCase() : "";
  if (extensao === "dwg" || extensao === "dxf") {
    return "Arquivo do AutoCAD: gere o PDF pelo próprio AutoCAD (Plotar para PDF) e envie o PDF.";
  }
  if (!EXTENSOES_PLANTA.includes(extensao)) return "Envie a planta em PDF, PNG ou JPG.";
  if (arquivo.size > TAMANHO_MAXIMO_PLANTA) return "Arquivo maior que o limite de 35 MB.";
  return null;
}

/** Andar já usado na unidade, como o backend compara (sem diferença de
 * maiúscula e sem espaços nas pontas). */
export function andarRepetido(nome: string, plantas: Pick<PlantaUnidade, "nome">[]): boolean {
  const procurado = nome.trim().toLocaleLowerCase("pt-BR");
  return (
    procurado !== "" &&
    plantas.some((planta) => planta.nome.trim().toLocaleLowerCase("pt-BR") === procurado)
  );
}

/** Nome sugerido para a próxima planta: "Térreo" na primeira, depois o
 * andar seguinte ao número de plantas. */
export function nomeSugeridoDoAndar(plantas: Pick<PlantaUnidade, "nome">[]): string {
  if (plantas.length === 0) return "Térreo";
  const nomes = new Set(plantas.map((planta) => planta.nome.toLowerCase()));
  for (let andar = plantas.length; andar < plantas.length + 20; andar += 1) {
    const nome = `${andar}º andar`;
    if (!nomes.has(nome.toLowerCase())) return nome;
  }
  return "";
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

/** Quantas unidades do mesmo tipo incluir de uma vez na sala (STC-1117). */
export const MAXIMO_POR_INCLUSAO = 20;

/**
 * Várias unidades do mesmo tipo na sala, num pedido só (STC-1117): cada uma
 * é um equipamento, no fim da ordem da sala. Devolve os criados.
 */
export async function criarEquipamentos(
  sala: number,
  tipoEquipamento: number,
  quantidade: number,
): Promise<Equipamento[]> {
  const { data } = await api.post<Equipamento[]>(`${SALAS_URL}${sala}/equipamentos/`, {
    tipo_equipamento: tipoEquipamento,
    quantidade,
  });
  return data;
}

/** Ordem dos equipamentos na inspeção (STC-1110): os ids de todos os ativos da sala. */
export async function reordenarEquipamentos(sala: number, equipamentos: number[]): Promise<Equipamento[]> {
  const { data } = await api.post<Equipamento[]>(`${SALAS_URL}${sala}/equipamentos/reordenar/`, {
    equipamentos,
  });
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

// ── Rondas ─────────────────────────────────────────────────────────────

export async function listarRondas(filtro: FiltroRondas): Promise<Ronda[]> {
  const { data } = await api.get<Ronda[]>(RONDAS_URL, { params: filtro });
  return data;
}

/** Rondas da unidade num dia: o aviso de ronda a mais na Nova ronda. */
export async function listarRondasDoDia(unidade: number, data: string): Promise<Ronda[]> {
  const { data: rondas } = await api.get<Ronda[]>(RONDAS_URL, {
    params: { unidade, data_de: data, data_ate: data },
  });
  return rondas;
}

/** Cartões de Rondas e Ocorrências (RF-018), das unidades que a pessoa vê. */
export async function buscarIndicadores(filtro: FiltroIndicadores): Promise<IndicadoresManutencao> {
  const { data } = await api.get<IndicadoresManutencao>(`${MODULO_URL}indicadores/`, {
    params: filtro,
  });
  return data;
}

/** Aba Recorrência (RF-016); `categoria` aceita uma ou mais, separadas por vírgula. */
export async function buscarRecorrencia(
  filtro: FiltroIndicadores & { categoria?: string },
): Promise<RecorrenciaManutencao> {
  const { data } = await api.get<RecorrenciaManutencao>(`${MODULO_URL}recorrencia/`, {
    params: filtro,
  });
  return data;
}

export async function buscarRonda(id: number): Promise<RondaDetalhe> {
  const { data } = await api.get<RondaDetalhe>(`${RONDAS_URL}${id}/`);
  return data;
}

/** Ronda manual, por quem gere a unidade. */
/** Ronda surpresa (STC-1222): de quem cria, no dia escolhido (STC-1247). */
export async function criarRondaSurpresa(
  unidade: number,
  dataPrevista: string,
): Promise<RondaDetalhe> {
  const { data } = await api.post<RondaDetalhe>(RONDAS_URL, {
    origem: "surpresa",
    unidade,
    data_prevista: dataPrevista,
  });
  return data;
}

export async function criarRonda(payload: NovaRondaPayload): Promise<RondaDetalhe> {
  const { data } = await api.post<RondaDetalhe>(RONDAS_URL, { origem: "manual", ...payload });
  return data;
}

export async function remarcarRonda(
  id: number,
  payload: RemarcarRondaPayload,
): Promise<RondaDetalhe> {
  const { data } = await api.patch<RondaDetalhe>(`${RONDAS_URL}${id}/`, payload);
  return data;
}

/** Encerra a ronda Em andamento (só quem gere a unidade, STC-1258): com sala
 * faltando, o motivo é obrigatório. */
export async function encerrarRonda(id: number, motivo = ""): Promise<RondaDetalhe> {
  const { data } = await api.post<RondaDetalhe>(`${RONDAS_URL}${id}/encerrar/`, { motivo });
  return data;
}

/** Valida a ronda encerrada (STC-1221). Sem divergência: concorda com tudo. */
export async function validarRonda(
  id: number,
  divergencias: DivergenciaDaValidacao[],
): Promise<RondaDetalhe> {
  const { data } = await api.post<RondaDetalhe>(`${RONDAS_URL}${id}/validar/`, { divergencias });
  return data;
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
  mobiliario: "Mobiliário",
  outros: "Outros",
};

export const ORDEM_CATEGORIA: CategoriaEquipamento[] = [
  "infraestrutura",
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

/** "seg". */
export function diaDaSemanaCurto(iso: string): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return NOME_CURTO_DO_DIA[new Date(Date.UTC(ano, mes - 1, dia)).getUTCDay()];
}

/** "seg 16/11". */
export function rotuloCurtoDaData(iso: string): string {
  const [, mes, dia] = iso.split("-").map(Number);
  return `${diaDaSemanaCurto(iso)} ${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}`;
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

export const ROTULO_SITUACAO_RONDA: Record<SituacaoRonda, string> = {
  prevista: "Prevista",
  em_andamento: "Em andamento",
  realizada: "Realizada",
  realizada_parcialmente: "Realizada parcialmente",
  nao_realizada: "Não realizada",
};

export const ORDEM_SITUACAO_RONDA: SituacaoRonda[] = [
  "prevista",
  "em_andamento",
  "realizada",
  "realizada_parcialmente",
  "nao_realizada",
];

export const ROTULO_ORIGEM_RONDA: Record<OrigemRonda, string> = {
  programada: "Programada",
  nao_programada: "Não programada",
  // A ronda que quem gere inclui à mão (Nova ronda).
  manual: "Fora da programação",
  // A da gestão, para comparar com o que o técnico registrou (STC-1222).
  surpresa: "Surpresa",
};

export const ROTULO_SITUACAO_SALA: Record<SituacaoSalaDaRonda, string> = {
  pendente: "Pendente",
  em_inspecao: "Em inspeção",
  finalizada: "Finalizada",
  interrompida: "Interrompida",
  nao_inspecionada: "Não inspecionada",
};

/** Só Prevista e Não realizada mudam de data ou de responsável. */
export function podeRemarcar(ronda: Ronda): boolean {
  // A surpresa só muda de dia enquanto não aconteceu (STC-1247).
  if (ronda.origem === "surpresa") return ronda.pode_gerir && ronda.situacao === "prevista";
  return ronda.pode_gerir && (ronda.situacao === "prevista" || ronda.situacao === "nao_realizada");
}

/**
 * Até quantos dias à frente a surpresa pode ser marcada: o horizonte das
 * rondas dos Parâmetros (30 por padrão). Quem gere não lê os Parâmetros,
 * então o calendário usa o padrão; mudado lá, o servidor recusa com a data
 * certa ("Escolha um dia até ...").
 */
export const DIAS_ATE_O_LIMITE_DA_SURPRESA = 30;

/** Item Não conforme agora que estava Conforme na última ronda validada. */
export function naoApontadoAntes(
  resultado: ResultadoDoItem | null,
  anterior: UltimaValidadaDoItem | null | undefined,
): boolean {
  return resultado === "nao_conforme" && anterior?.resultado === "conforme";
}

/** Em andamento: só quem gere a unidade encerra (STC-1258). Quem executa
 * fecha a ronda finalizando a última sala. */
export function podeEncerrar(ronda: Ronda): boolean {
  return ronda.situacao === "em_andamento" && ronda.pode_gerir;
}

/**
 * Como a ronda fica ao encerrar (a mesma regra da API): sem sala finalizada
 * nem interrompida, Não realizada; com todas finalizadas, Realizada; senão,
 * Realizada parcialmente.
 */
export function situacaoAoEncerrar(salas: { situacao: SituacaoSalaDaRonda }[]): SituacaoRonda {
  const finalizadas = salas.filter((sala) => sala.situacao === "finalizada").length;
  const interrompidas = salas.filter(
    (sala) => sala.situacao === "em_inspecao" || sala.situacao === "interrompida",
  ).length;
  if (finalizadas === 0 && interrompidas === 0) return "nao_realizada";
  if (finalizadas === salas.length) return "realizada";
  return "realizada_parcialmente";
}

/**
 * Hoje para as rondas: a data de São Paulo, a mesma que a API usa para
 * gerar, remarcar e encerrar, e não a do relógio do navegador.
 */
export function hojeDasRondas(): string {
  return hojeNoFusoDoServidor();
}

const FORMATO_DA_HORA = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});

/** "08:12", no fuso do servidor. */
export function horaCurta(iso: string): string {
  return FORMATO_DA_HORA.format(new Date(iso));
}

/** Duração da sala: "menos de 1 min", "12 min" ou "1 h 05 min". */
export function duracaoLegivel(segundos: number): string {
  const minutos = Math.floor(segundos / 60);
  if (minutos < 1) return "menos de 1 min";
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  return `${horas} h ${String(minutos % 60).padStart(2, "0")} min`;
}

/**
 * Tempo de uma ocorrência (em aberto, até a conclusão): minutos e horas como
 * `duracaoLegivel`; de 2 dias em diante, só os dias ("3 dias").
 */
export function tempoLegivel(segundos: number): string {
  const horas = Math.floor(segundos / 3600);
  if (horas < 48) return horas < 1 ? duracaoLegivel(segundos) : `${horas} h`;
  return `${Math.floor(horas / 24)} dias`;
}

/** Percentual dos indicadores (0 a 100, uma casa): "87,5%". */
export function percentualLegivel(valor: number): string {
  return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

const FORMATO_DA_DATA_CURTA = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  timeZone: "America/Sao_Paulo",
});

/** "17/11", no fuso do servidor, de um instante (data e hora). */
export function dataCurta(iso: string): string {
  return FORMATO_DA_DATA_CURTA.format(new Date(iso));
}

export type SituacaoNaUltimaInspecao = "conforme" | "nao_conforme" | "nao_inspecionado";

export const ROTULO_SITUACAO_NA_ULTIMA: Record<SituacaoNaUltimaInspecao, string> = {
  conforme: "Conforme",
  nao_conforme: "Não conforme",
  nao_inspecionado: "Não inspecionado",
};

/**
 * Nome de cada equipamento na tela. Mais de um do mesmo tipo sem
 * identificação ganha um número, na ordem da lista ("Ar-condicionado 1",
 * "Ar-condicionado 2"), para a aba Salas e a Inspeção da Sala falarem do
 * mesmo aparelho. Com identificação, o nome é o do tipo (a identificação
 * aparece ao lado). Só na tela: o cadastro não muda.
 */
export function nomesDosEquipamentos(
  equipamentos: { id: number; tipo_equipamento_nome: string; identificacao: string }[],
): Map<number, string> {
  const semIdentificacao = equipamentos.filter((item) => !item.identificacao.trim());
  const quantosDoTipo = new Map<string, number>();
  for (const item of semIdentificacao) {
    quantosDoTipo.set(item.tipo_equipamento_nome, (quantosDoTipo.get(item.tipo_equipamento_nome) ?? 0) + 1);
  }
  const contados = new Map<string, number>();
  const nomes = new Map<number, string>();
  for (const item of equipamentos) {
    const nome = item.tipo_equipamento_nome;
    if (item.identificacao.trim() || (quantosDoTipo.get(nome) ?? 0) < 2) {
      nomes.set(item.id, nome);
      continue;
    }
    const numero = (contados.get(nome) ?? 0) + 1;
    contados.set(nome, numero);
    nomes.set(item.id, `${nome} ${numero}`);
  }
  return nomes;
}

/**
 * Tipos com mais de um equipamento sem identificação, e quantos: o aviso
 * para preencher o patrimônio.
 */
export function iguaisSemIdentificacao(
  equipamentos: { tipo_equipamento_nome: string; identificacao: string }[],
): { nome: string; quantidade: number }[] {
  const quantos = new Map<string, number>();
  for (const item of equipamentos) {
    if (!item.identificacao.trim()) {
      quantos.set(item.tipo_equipamento_nome, (quantos.get(item.tipo_equipamento_nome) ?? 0) + 1);
    }
  }
  return [...quantos]
    .filter(([, quantidade]) => quantidade > 1)
    .map(([nome, quantidade]) => ({ nome, quantidade }));
}

/**
 * Como o equipamento ficou na inspeção: Não conforme com algum item Não
 * conforme; fora dela (incluído depois) ou sem nenhuma resposta nela, Não
 * inspecionado.
 */
export function situacaoNaInspecao(
  inspecao: Pick<InspecaoSala, "equipamentos">,
  equipamento: number,
): SituacaoNaUltimaInspecao {
  const naInspecao = inspecao.equipamentos.find((item) => item.id === equipamento);
  if (!naInspecao || naInspecao.itens.every((item) => item.resultado === null)) {
    return "nao_inspecionado";
  }
  return naInspecao.itens.some((item) => item.resultado === "nao_conforme")
    ? "nao_conforme"
    : "conforme";
}

export const ROTULO_RESULTADO: Record<ResultadoDoItem, string> = {
  conforme: "Conforme",
  nao_conforme: "Não conforme",
  nao_se_aplica: "Não se aplica",
};

/**
 * Quando a ronda aconteceu (RF-008): "desde 08:12" em andamento e "08:12 às
 * 09:05" depois de encerrada com alguma sala feita. Sem início, nada.
 */
export function horarioDaRonda(ronda: Pick<Ronda, "situacao" | "inicio" | "fim">): string | null {
  if (!ronda.inicio) return null;
  const inicio = FORMATO_DA_HORA.format(new Date(ronda.inicio));
  if (ronda.situacao === "em_andamento") return `desde ${inicio}`;
  if (
    ronda.fim &&
    (ronda.situacao === "realizada" || ronda.situacao === "realizada_parcialmente")
  ) {
    return `${inicio} às ${FORMATO_DA_HORA.format(new Date(ronda.fim))}`;
  }
  return null;
}

/** Soma dias a uma data AAAA-MM-DD, sem passar pelo fuso. */
export function somarDias(iso: string, dias: number): string {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

// ── Ordenação da tela Rondas ───────────────────────────────────────────

export type CampoOrdenavelRondas =
  | "data"
  | "unidade"
  | "responsavel"
  | "situacao"
  | "salas"
  | "ocorrencias";

export function ordenarRondas(
  rondas: Ronda[],
  ordenacao: Ordenacao<CampoOrdenavelRondas> | null,
): Ronda[] {
  return ordenarPor(rondas, ordenacao, {
    data: (ronda) => ronda.data_prevista,
    unidade: (ronda) => ronda.unidade_nome,
    responsavel: (ronda) => ronda.responsavel.nome,
    situacao: (ronda) => ORDEM_SITUACAO_RONDA.indexOf(ronda.situacao),
    salas: (ronda) =>
      ronda.salas_total ? (ronda.salas_finalizadas ?? 0) / ronda.salas_total : null,
    ocorrencias: (ronda) => ronda.ocorrencias_abertas,
  });
}

/**
 * Por que uma unidade ativa, com perfil ativo, parou de receber rondas: o
 * responsável não vale mais (desligado, saiu da unidade, prestador que não a
 * atende) ou não há sala ativa. Sem perfil, perfil desativado ou unidade
 * desativada, a tela já mostra o motivo, e estes ficam de fora.
 */
export function motivosSemRondas(unidade: UnidadeManutencao): {
  semResponsavel: boolean;
  semSalaAtiva: boolean;
} {
  const configurada = unidade.ativa && Boolean(unidade.perfil?.ativo);
  return {
    semResponsavel: configurada && unidade.responsavel_valido === false,
    semSalaAtiva: configurada && !unidade.tem_sala_ativa,
  };
}

export function semRondas(unidade: UnidadeManutencao): boolean {
  const { semResponsavel, semSalaAtiva } = motivosSemRondas(unidade);
  return semResponsavel || semSalaAtiva;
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
