"use client";

import { useEffect, useRef, useState } from "react";
import useSWR, { useSWRConfig, type KeyedMutator } from "swr";
import {
  atualizarEquipamento,
  atualizarPlanta,
  atualizarSala,
  atualizarTipoEquipamento,
  atualizarTipoSala,
  buscarInspecao,
  buscarParametrosManutencao,
  lerQrDaSala,
  buscarRonda,
  buscarUnidadeManutencao,
  criarEquipamento,
  criarEquipamentos,
  criarRonda,
  criarRondaSurpresa,
  criarSala,
  criarTipoEquipamento,
  criarTipoSala,
  desenharSala,
  encerrarRonda,
  validarRonda,
  enviarPlanta,
  hojeDasRondas,
  listarEquipamentos,
  listarPlantas,
  listarRondas,
  listarRondasDoDia,
  listarSalas,
  reordenarEquipamentos,
  reordenarSalas,
  salvarParametrosManutencao,
  listarTiposEquipamento,
  listarTiposSala,
  listarUnidadesManutencao,
  reemitirQrCode,
  removerPlanta,
  marcarSalaNaPlanta,
  confirmarSalasDaPlanta,
  remarcarRonda,
  salvarPerfilManutencao,
  alterarPrestador,
  criarPrestador,
  gerarSenhaDoPrestador,
  listarPrestadores,
  somarDias,
} from "@/lib/gestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { CHAVE_EQUIPAMENTOS, CHAVE_RONDA, CHAVE_RONDAS } from "./chavesManutencao";
import { ehChaveDosIndicadores } from "./useOcorrenciasManutencao";
import type {
  Equipamento,
  EquipamentoNovo,
  FiltroRondas,
  NovaRondaPayload,
  NovaSalaPayload,
  PerfilManutencaoPayload,
  Prestador,
  PrestadorPayload,
  RemarcarRondaPayload,
  Ronda,
  RondaDetalhe,
  Sala,
  TipoEquipamento,
  TipoEquipamentoPayload,
  TipoSala,
  TipoSalaPayload,
  EscolhaDoNome,
  DivergenciaDaValidacao,
} from "@/types/gestaoManutencao";

const CHAVE_UNIDADES = "gestao-manutencao-unidades";
const CHAVE_UNIDADE = "gestao-manutencao-unidade";
const CHAVE_SALAS = "gestao-manutencao-salas";
const CHAVE_TIPOS_SALA = "gestao-manutencao-tipos-sala";
const CHAVE_TIPOS_EQUIPAMENTO = "gestao-manutencao-tipos-equipamento";
const CHAVE_PLANTAS = "gestao-manutencao-plantas";
const CHAVE_INSPECAO = "gestao-manutencao-inspecao";
const CHAVE_LEITURA_DO_QR = "gestao-manutencao-leitura-do-qr";
const CHAVE_PRESTADORES = "gestao-manutencao-prestadores";
// A mesma de `useOcorrenciasManutencao`: a validação abre ocorrências.
const CHAVE_OCORRENCIAS_DA_RONDA = "gestao-manutencao-ocorrencias";

/** Troca o tipo gravado na lista em cache, ou o acrescenta se é novo. */
function comOGravado<T extends { id: number }>(lista: T[] | undefined, gravado: T): T[] {
  const atual = lista ?? [];
  return atual.some((tipo) => tipo.id === gravado.id)
    ? atual.map((tipo) => (tipo.id === gravado.id ? gravado : tipo))
    : [...atual, gravado];
}

export function useUnidadesManutencao() {
  const { data, error, isLoading, mutate } = useSWR(
    CHAVE_UNIDADES,
    listarUnidadesManutencao,
  );
  return {
    unidades: data,
    carregandoPrimeiraVez: isLoading && !data,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
  };
}

/**
 * Detalhe da unidade, com as opções de responsável para quem gere. Salvar o
 * perfil troca o detalhe pela resposta e atualiza a lista da tela Unidades.
 */
export function useUnidadeManutencao(id: number | null) {
  const { mutate: mutateGlobal } = useSWRConfig();
  const { data, error, isLoading, mutate } = useSWR(
    id === null ? null : [CHAVE_UNIDADE, id],
    () => buscarUnidadeManutencao(id as number),
  );

  async function salvarPerfil(payload: PerfilManutencaoPayload) {
    const atualizada = await salvarPerfilManutencao(id as number, payload);
    await mutate(atualizada, { revalidate: false });
    // A linha da tela Unidades se atualiza em segundo plano.
    void mutateGlobal(CHAVE_UNIDADES);
    return atualizada;
  }

  return {
    unidade: data,
    isLoading,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
    salvarPerfil,
  };
}

/** Salas da unidade (ativas e desativadas), em ordem de nome. */
/**
 * Reordenar uma lista em cache (STC-1111): ela muda na hora, na ordem nova,
 * e a resposta do servidor só vale se for do último pedido. Com vários
 * movimentos seguidos, uma resposta atrasada não devolve a tela a uma ordem
 * antiga. A falha do último pedido busca a lista de novo e chega a quem
 * chamou; a de um pedido já superado não importa (o último decide).
 */
function useReordenacao<T extends { id: number; ordem: number }>(
  mutate: KeyedMutator<T[]>,
  enviar: (ids: number[]) => Promise<T[]>,
) {
  const ultimo = useRef(0);
  return async function reordenar(ids: number[]) {
    const pedido = ++ultimo.current;
    const posicao = new Map(ids.map((id, indice) => [id, indice]));
    await mutate(
      (lista) =>
        lista?.map((item) => (posicao.has(item.id) ? { ...item, ordem: posicao.get(item.id)! } : item)),
      { revalidate: false },
    );
    try {
      const lista = await enviar(ids);
      if (pedido === ultimo.current) await mutate(lista, { revalidate: false });
    } catch (falha) {
      if (pedido !== ultimo.current) return;
      void mutate();
      throw falha;
    }
  };
}

export function useSalasManutencao(unidade: number | null) {
  const { mutate: mutateGlobal } = useSWRConfig();
  const { data, error, isLoading, mutate } = useSWR(
    unidade === null ? null : [CHAVE_SALAS, unidade],
    () => listarSalas(unidade as number),
  );

  function trocar(sala: Sala) {
    return mutate((lista) => lista?.map((item) => (item.id === sala.id ? sala : item)), {
      revalidate: false,
    });
  }

  // Sala nova, desativada ou reativada muda o "Sem sala ativa" da unidade:
  // a lista de Unidades e o detalhe se atualizam em segundo plano.
  function atualizarUnidade() {
    void mutateGlobal(CHAVE_UNIDADES);
    if (unidade !== null) void mutateGlobal([CHAVE_UNIDADE, unidade]);
  }

  async function criar(payload: NovaSalaPayload) {
    const sala = await criarSala(payload);
    await mutate((lista) => [...(lista ?? []), sala], { revalidate: false });
    // A resposta da criação vem sem a cor da planta (`situacao`): a lista
    // de novo a traz.
    void mutate();
    atualizarUnidade();
    return sala;
  }

  async function atualizar(id: number, payload: Parameters<typeof atualizarSala>[1]) {
    const sala = await atualizarSala(id, payload);
    await trocar(sala);
    if (payload.ativa !== undefined) atualizarUnidade();
    return sala;
  }

  /**
   * Roteiro da ronda (STC-1111): a lista muda na hora, na ordem nova, e
   * volta à do servidor se a gravação falhar.
   */
  const reordenar = useReordenacao(mutate, (ids) => reordenarSalas(unidade as number, ids));

  /** Desenha a sala na planta, ou tira dela (`planta` nula). */
  async function desenhar(
    id: number,
    planta: Parameters<typeof desenharSala>[1],
    area: Parameters<typeof desenharSala>[2],
  ) {
    const sala = await desenharSala(id, planta, area);
    await trocar(sala);
    return sala;
  }

  /** Marca a sala pelo nome com um toque na planta (STC-1140). A resposta
   * já vem com a cor da sala (`situacao`), como no PATCH. */
  async function marcarNaPlanta(
    id: number,
    planta: number,
    ponto: Parameters<typeof marcarSalaNaPlanta>[2],
  ) {
    const sala = await marcarSalaNaPlanta(id, planta, ponto);
    await trocar(sala);
    return sala;
  }

  async function reemitir(id: number) {
    const sala = await reemitirQrCode(id);
    await trocar(sala);
    return sala;
  }

  const salas = data?.toSorted(
    (a, b) => Number(b.ativa) - Number(a.ativa) || a.nome.localeCompare(b.nome),
  );

  return {
    salas,
    isLoading,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
    criar,
    atualizar,
    reordenar,
    desenhar,
    marcarNaPlanta,
    reemitir,
  };
}

/** Plantas da unidade, uma por andar, em ordem (STC-1098). */
export function usePlantas(unidade: number | null) {
  const { mutate: mutateGlobal } = useSWRConfig();
  // Sem nova busca na volta à aba nem na volta da conexão: as URLs da
  // imagem e do SVG vêm assinadas e mudam a cada busca, e o navegador
  // baixaria a planta inteira de novo (cerca de 6 MB no Centro), no 4G do
  // técnico. A planta quase nunca muda; envio, edição e remoção já
  // atualizam a lista, e abrir a tela de novo ainda busca.
  const { data, error, isLoading, mutate } = useSWR(
    unidade === null ? null : [CHAVE_PLANTAS, unidade],
    () => listarPlantas(unidade as number),
    { revalidateOnFocus: false, revalidateOnReconnect: false },
  );

  async function enviar(
    andar: { nome: string; ordem: number },
    arquivo: File,
    aoProgredir?: (fracao: number) => void,
  ) {
    const planta = await enviarPlanta(unidade as number, andar, arquivo, aoProgredir);
    await mutate((lista) => [...(lista ?? []), planta], { revalidate: false });
    return planta;
  }

  async function renomear(id: number, nome: string) {
    const planta = await atualizarPlanta(id, { nome });
    await mutate((lista) => lista?.map((item) => (item.id === id ? planta : item)), {
      revalidate: false,
    });
    return planta;
  }

  async function remover(id: number) {
    await removerPlanta(id);
    await mutate((lista) => lista?.filter((item) => item.id !== id), { revalidate: false });
    // As salas desenhadas nela saem da planta no backend.
    if (unidade !== null) void mutateGlobal([CHAVE_SALAS, unidade]);
  }

  /** Confirma as salas lidas da planta (STC-1138): salas ligadas e criadas. */
  async function confirmarSalas(id: number, escolhas: EscolhaDoNome[]) {
    const lidas = await confirmarSalasDaPlanta(id, escolhas);
    if (unidade !== null) {
      void mutateGlobal([CHAVE_SALAS, unidade]);
      // Sala nova muda o "Sem sala ativa" da unidade.
      void mutateGlobal(CHAVE_UNIDADES);
      void mutateGlobal([CHAVE_UNIDADE, unidade]);
    }
    return lidas;
  }

  const plantas = data?.toSorted((a, b) => a.ordem - b.ordem || a.id - b.id);

  return {
    plantas,
    isLoading,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    // Promessa: a imagem que falhou espera as URLs novas para carregar de
    // novo (`ImagemDaPlanta`).
    recarregar: async () => {
      await mutate();
    },
    enviar,
    renomear,
    remover,
    confirmarSalas,
  };
}

/**
 * Inspeção da sala: a última finalizada no painel da planta, ou a da tela
 * Inspeção da Sala (STC-1038), em execução ou em consulta.
 */
export function useInspecao(id: number | null) {
  const { data, error, isLoading, mutate } = useSWR(
    id === null ? null : [CHAVE_INSPECAO, id],
    () => buscarInspecao(id as number),
  );
  return {
    inspecao: data,
    isLoading,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
    /** Troca a inspeção do cache (resposta gravada, foto, fim). */
    mutate,
  };
}

/**
 * O que quem leu o QR Code pode fazer na sala hoje (STC-1038). Não busca
 * de novo sozinha: a ação muda pelo que a pessoa faz na própria página.
 */
export function useLeituraDoQr(codigo: string | null) {
  const { data, error, isLoading, mutate } = useSWR(
    codigo === null ? null : [CHAVE_LEITURA_DO_QR, codigo],
    () => lerQrDaSala(codigo as string),
    { revalidateOnFocus: false },
  );
  return {
    leitura: data,
    isLoading,
    erro: error,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
  };
}

/** Equipamentos da sala; só busca com a sala aberta na tela. */
export function useEquipamentosDaSala(sala: number | null) {
  const { mutate: mutateGlobal } = useSWRConfig();
  const { data, error, isLoading, mutate } = useSWR(
    sala === null ? null : [CHAVE_EQUIPAMENTOS, sala],
    () => listarEquipamentos(sala as number),
  );

  // Equipamento incluído, desativado ou reativado muda o resumo da sala na
  // lista de salas ("4 equipamentos · 5 itens"): ela é buscada de novo.
  function atualizarResumoDaSala() {
    void mutateGlobal((chave) => Array.isArray(chave) && chave[0] === CHAVE_SALAS);
  }

  async function criar(payload: EquipamentoNovo) {
    const equipamento = await criarEquipamento(sala as number, payload);
    await mutate((lista) => [...(lista ?? []), equipamento], { revalidate: false });
    atualizarResumoDaSala();
    return equipamento;
  }

  /** Várias unidades do mesmo tipo num pedido só (STC-1118). */
  async function criarVarios(tipoEquipamento: number, quantidade: number) {
    const criados = await criarEquipamentos(sala as number, tipoEquipamento, quantidade);
    await mutate((lista) => [...(lista ?? []), ...criados], { revalidate: false });
    atualizarResumoDaSala();
    return criados;
  }

  async function atualizar(
    id: number,
    payload: Partial<Pick<Equipamento, "identificacao" | "ativo">>,
  ) {
    const equipamento = await atualizarEquipamento(sala as number, id, payload);
    await mutate((lista) => lista?.map((item) => (item.id === id ? equipamento : item)), {
      revalidate: false,
    });
    if (payload.ativo !== undefined) atualizarResumoDaSala();
    return equipamento;
  }

  /** Ordem dos equipamentos na inspeção (STC-1111), na hora; volta se falhar. */
  const reordenar = useReordenacao(mutate, (ids) => reordenarEquipamentos(sala as number, ids));

  return {
    equipamentos: data,
    isLoading,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
    criar,
    atualizar,
    criarVarios,
    reordenar,
  };
}

/** Catálogo inteiro, ativos e desativados. A escrita é só do Admin. */
export function useTiposSalaManutencao(ativo: boolean) {
  const { data, error, isLoading, mutate } = useSWR(ativo ? CHAVE_TIPOS_SALA : null, listarTiposSala);

  async function gravar(id: number | null, payload: TipoSalaPayload): Promise<TipoSala> {
    const gravado = id === null ? await criarTipoSala(payload) : await atualizarTipoSala(id, payload);
    await mutate((atual) => comOGravado(atual, gravado), { revalidate: false });
    return gravado;
  }

  return {
    tiposSala: data,
    isLoading,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
    gravar,
  };
}

export function useTiposEquipamentoManutencao(ativo: boolean) {
  const { mutate: mutateGlobal } = useSWRConfig();
  const { data, error, isLoading, mutate } = useSWR(
    ativo ? CHAVE_TIPOS_EQUIPAMENTO : null,
    listarTiposEquipamento,
  );

  async function gravar(
    id: number | null,
    payload: TipoEquipamentoPayload,
  ): Promise<TipoEquipamento> {
    const gravado =
      id === null ? await criarTipoEquipamento(payload) : await atualizarTipoEquipamento(id, payload);
    await mutate((atual) => comOGravado(atual, gravado), { revalidate: false });
    // Os tipos de sala trazem o nome de cada equipamento padrão.
    if (id !== null) void mutateGlobal(CHAVE_TIPOS_SALA);
    return gravado;
  }

  return {
    tiposEquipamento: data,
    isLoading,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
    gravar,
  };
}

/**
 * Rondas do período. A API já filtra pelo que a pessoa vê: quem gere, todas
 * as das unidades que gere; o profissional, só as dele.
 */
export function useRondas(filtro: FiltroRondas) {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    [CHAVE_RONDAS, filtro.data_de, filtro.data_ate],
    () => listarRondas(filtro),
    { keepPreviousData: true },
  );
  return {
    rondas: data,
    carregandoPrimeiraVez: isLoading && !data,
    atualizando: isValidating && !!data,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
  };
}

/** Até onde a fila de validação olha para trás: o período máximo da lista. */
export const DIAS_DA_FILA_DE_VALIDACAO = 119;

/**
 * Rondas aguardando validação nos últimos 120 dias, fora do período da tela:
 * uma ronda de semanas atrás ainda sem validar continua na fila. Só busca
 * com `ativo` (quem gere alguma unidade).
 */
export function useRondasAguardandoValidacao(ativo: boolean) {
  const hoje = useHojeDasRondas();
  const { data, error, isLoading, mutate } = useSWR(
    ativo ? [CHAVE_RONDAS, "validacao-pendente", hoje] : null,
    () =>
      listarRondas({
        data_de: somarDias(hoje, -DIAS_DA_FILA_DE_VALIDACAO),
        data_ate: hoje,
        validacao: "pendente",
      }),
    { keepPreviousData: true },
  );
  return {
    rondas: data,
    carregando: isLoading && !data,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
  };
}

/**
 * Rondas da unidade no dia; só busca com os dois escolhidos. Com
 * `atualizarACada` (ms), busca de novo nesse intervalo com a aba visível;
 * como função, o intervalo sai das rondas da última busca.
 */
export function useRondasDoDia(
  unidade: number | null,
  data: string | null,
  opcoes: { atualizarACada?: number | ((rondas: Ronda[] | undefined) => number) } = {},
) {
  const { data: rondas, error } = useSWR(
    unidade === null || !data ? null : [CHAVE_RONDAS, "dia", unidade, data],
    () => listarRondasDoDia(unidade as number, data as string),
    { refreshInterval: opcoes.atualizarACada ?? 0 },
  );
  return { rondas, falhou: Boolean(error) && !rondas };
}

/**
 * Hoje das rondas que acompanha a virada do dia com a tela aberta (o
 * celular do profissional costuma ficar na mesma tela): confere a cada
 * minuto e ao voltar para a aba.
 */
export function useHojeDasRondas(): string {
  const [hoje, setHoje] = useState(hojeDasRondas);
  useEffect(() => {
    const conferir = () => setHoje(hojeDasRondas());
    const intervalo = window.setInterval(conferir, 60_000);
    document.addEventListener("visibilitychange", conferir);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", conferir);
    };
  }, []);
  return hoje;
}

/**
 * Detalhe da ronda (salas e histórico); só busca com o id. Com
 * `atualizarACada` (ms), busca de novo nesse intervalo com a aba visível.
 */
export function useRonda(id: number | null, opcoes: { atualizarACada?: number } = {}) {
  const { data, error, isLoading, isValidating, mutate } = useSWR(
    id === null ? null : [CHAVE_RONDA, id],
    () => buscarRonda(id as number),
    { refreshInterval: opcoes.atualizarACada ?? 0 },
  );
  return {
    ronda: data,
    isLoading,
    /** Buscando de novo com um detalhe do cache na tela. */
    validando: isValidating && Boolean(data),
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
  };
}

/**
 * Criar, remarcar e encerrar. Depois de cada uma, as listas de rondas de
 * qualquer período e a tela Unidades (última e próxima ronda) se atualizam.
 */
export function useAcoesDaRonda() {
  const { mutate } = useSWRConfig();

  function recarregarListas() {
    void mutate((chave) => Array.isArray(chave) && chave[0] === CHAVE_RONDAS);
    void mutate(ehChaveDosIndicadores);
    void mutate(CHAVE_UNIDADES);
  }

  async function atualizarListas(ronda: RondaDetalhe) {
    await mutate([CHAVE_RONDA, ronda.id], ronda, { revalidate: false });
    recarregarListas();
    return ronda;
  }

  // A recusa costuma vir de uma ronda que mudou com a tela aberta (o
  // encerramento das 00:05, outra pessoa que encerrou ou remarcou): a lista
  // se atualiza junto com a mensagem de erro.
  async function executar(id: number | null, acao: () => Promise<RondaDetalhe>) {
    try {
      return await atualizarListas(await acao());
    } catch (erro) {
      recarregarListas();
      if (id !== null) void mutate([CHAVE_RONDA, id]);
      throw erro;
    }
  }

  return {
    criar: (payload: NovaRondaPayload) => executar(null, () => criarRonda(payload)),
    criarSurpresa: (unidade: number, data: string) =>
      executar(null, () => criarRondaSurpresa(unidade, data)),
    remarcar: (id: number, payload: RemarcarRondaPayload) =>
      executar(id, () => remarcarRonda(id, payload)),
    encerrar: (id: number, motivo = "") => executar(id, () => encerrarRonda(id, motivo)),
    // Cada divergência abre uma ocorrência: as listas de ocorrências também
    // se atualizam.
    validar: async (id: number, divergencias: DivergenciaDaValidacao[]) => {
      const ronda = await executar(id, () => validarRonda(id, divergencias));
      void mutate((chave) => Array.isArray(chave) && chave[0] === CHAVE_OCORRENCIAS_DA_RONDA);
      return ronda;
    },
  };
}

const CHAVE_PARAMETROS = "gestao-manutencao-parametros";

/** Parâmetros de Manutenção (STC-1039): a gravação troca o cache pela resposta. */
export function useParametrosManutencao(ativo = true) {
  const { data, error, isLoading, mutate } = useSWR(
    ativo ? CHAVE_PARAMETROS : null,
    buscarParametrosManutencao,
  );

  async function salvar(payload: Parameters<typeof salvarParametrosManutencao>[0]) {
    const parametros = await salvarParametrosManutencao(payload);
    await mutate(parametros, { revalidate: false });
    return parametros;
  }

  return {
    parametros: data,
    isLoading,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
    salvar,
  };
}

/**
 * Prestadores das unidades que a pessoa gere (STC-1044). Cadastrar ou
 * alterar atualiza também o detalhe da unidade, que lista os prestadores
 * como opção de responsável.
 */
export function usePrestadores(ativo: boolean) {
  const { mutate: mutateGlobal } = useSWRConfig();
  const { data, error, isLoading, mutate } = useSWR(
    ativo ? CHAVE_PRESTADORES : null,
    listarPrestadores,
  );

  async function gravado(prestador: Prestador) {
    await mutate((lista) => comOGravado(lista, prestador), { revalidate: false });
    void mutateGlobal((chave) => Array.isArray(chave) && chave[0] === CHAVE_UNIDADE);
    return prestador;
  }

  return {
    prestadores: data,
    isLoading,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
    criar: async (payload: PrestadorPayload) => gravado(await criarPrestador(payload)),
    alterar: async (id: number, payload: PrestadorPayload) =>
      gravado(await alterarPrestador(id, payload)),
    gerarSenha: async (id: number) => {
      const senha = await gerarSenhaDoPrestador(id);
      void mutate();
      return senha;
    },
  };
}
