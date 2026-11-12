"use client";

import useSWR, { useSWRConfig } from "swr";
import {
  atualizarEquipamento,
  atualizarSala,
  atualizarTipoEquipamento,
  atualizarTipoSala,
  buscarUnidadeManutencao,
  criarEquipamento,
  criarSala,
  criarTipoEquipamento,
  criarTipoSala,
  listarEquipamentos,
  listarSalas,
  listarTiposEquipamento,
  listarTiposSala,
  listarUnidadesManutencao,
  reemitirQrCode,
  salvarPerfilManutencao,
} from "@/lib/gestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import type {
  Equipamento,
  EquipamentoNovo,
  NovaSalaPayload,
  PerfilManutencaoPayload,
  Sala,
  TipoEquipamento,
  TipoEquipamentoPayload,
  TipoSala,
  TipoSalaPayload,
} from "@/types/gestaoManutencao";

const CHAVE_UNIDADES = "gestao-manutencao-unidades";
const CHAVE_UNIDADE = "gestao-manutencao-unidade";
const CHAVE_SALAS = "gestao-manutencao-salas";
const CHAVE_EQUIPAMENTOS = "gestao-manutencao-equipamentos";
const CHAVE_TIPOS_SALA = "gestao-manutencao-tipos-sala";
const CHAVE_TIPOS_EQUIPAMENTO = "gestao-manutencao-tipos-equipamento";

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
export function useSalasManutencao(unidade: number | null) {
  const { data, error, isLoading, mutate } = useSWR(
    unidade === null ? null : [CHAVE_SALAS, unidade],
    () => listarSalas(unidade as number),
  );

  function trocar(sala: Sala) {
    return mutate((lista) => lista?.map((item) => (item.id === sala.id ? sala : item)), {
      revalidate: false,
    });
  }

  async function criar(payload: NovaSalaPayload) {
    const sala = await criarSala(payload);
    await mutate((lista) => [...(lista ?? []), sala], { revalidate: false });
    return sala;
  }

  async function atualizar(id: number, payload: Parameters<typeof atualizarSala>[1]) {
    const sala = await atualizarSala(id, payload);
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
    reemitir,
  };
}

/** Equipamentos da sala; só busca com a sala aberta na tela. */
export function useEquipamentosDaSala(sala: number | null) {
  const { data, error, isLoading, mutate } = useSWR(
    sala === null ? null : [CHAVE_EQUIPAMENTOS, sala],
    () => listarEquipamentos(sala as number),
  );

  async function criar(payload: EquipamentoNovo) {
    const equipamento = await criarEquipamento(sala as number, payload);
    await mutate((lista) => [...(lista ?? []), equipamento], { revalidate: false });
    return equipamento;
  }

  async function atualizar(
    id: number,
    payload: Partial<Pick<Equipamento, "identificacao" | "ativo">>,
  ) {
    const equipamento = await atualizarEquipamento(sala as number, id, payload);
    await mutate((lista) => lista?.map((item) => (item.id === id ? equipamento : item)), {
      revalidate: false,
    });
    return equipamento;
  }

  return {
    equipamentos: data,
    isLoading,
    mensagemErro: error ? extrairMensagemErro(error) : null,
    recarregar: () => void mutate(),
    criar,
    atualizar,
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
