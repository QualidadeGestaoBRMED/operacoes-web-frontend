"use client";

import useSWR, { useSWRConfig } from "swr";
import { toast } from "sonner";
import {
  listarNotificacoes,
  marcarNotificacaoComoLida,
  marcarTodasNotificacoesComoLidas,
} from "@/lib/plataforma";
import { extrairMensagemErro } from "@/lib/erros";
import type { Notificacao, RespostaPaginada } from "@/types";

const CHAVE_LISTA = "notificacoes";
const CHAVE_CONTAGEM = "notificacoes-nao-lidas";
// Sem push/WebSocket (fora do escopo do STC-161/169) -- poll periódico é o
// único jeito do sino saber de notificação nova sem o usuário recarregar a
// página. 10s (era 30s) pra bater com o intervalo dos outros dados
// "colaborativos" da STC-206 (comentários, anexos, board etc.).
const INTERVALO_POLL_MS = 10_000;

// A lista (até 20 mais recentes, único recurso paginado de plataforma) e a
// de não lidas (?lida=false) são duas chaves SWR separadas de propósito: se
// a contagem/lista de não lidas viesse só de filtrar a lista completa
// localmente, um usuário com mais de 20 notificações acumuladas veria o
// número do sino errado (contando só o que coube na primeira página).
// Achado no dogfooding: o painel de notificações virava uma parede de
// itens antigos já lidos -- NotificacoesMenu usa esse "naoLidas" (já
// buscado pra alimentar o sino) como visão padrão, sem precisar de mais
// nenhuma chamada.
//
// A lista completa só é buscada (e atualizada) com `todas`: o menu aberto
// na aba "Todas" (STC-1114). Fechado, o sino só precisa das não lidas, e
// cada página saía com as duas chamadas a cada 10 s.
export function useNotificacoes({ todas = false }: { todas?: boolean } = {}) {
  const { mutate: mutateGlobal } = useSWRConfig();
  const {
    data: lista,
    isLoading,
    error,
  } = useSWR<RespostaPaginada<Notificacao>>(
    todas ? CHAVE_LISTA : null,
    () => listarNotificacoes(),
    { refreshInterval: INTERVALO_POLL_MS },
  );
  const { data: naoLidas } = useSWR<RespostaPaginada<Notificacao>>(
    CHAVE_CONTAGEM,
    () => listarNotificacoes({ lida: false }),
    { refreshInterval: INTERVALO_POLL_MS },
  );

  async function revalidarTudo() {
    await Promise.all([mutateGlobal(CHAVE_LISTA), mutateGlobal(CHAVE_CONTAGEM)]);
  }

  async function marcarComoLida(notificacao: Notificacao) {
    if (notificacao.lida) return;

    mutateGlobal(
      CHAVE_LISTA,
      (atual?: RespostaPaginada<Notificacao>) =>
        atual && {
          ...atual,
          results: atual.results.map((item) =>
            item.id === notificacao.id ? { ...item, lida: true } : item,
          ),
        },
      { revalidate: false },
    );
    mutateGlobal(
      CHAVE_CONTAGEM,
      (atual?: RespostaPaginada<Notificacao>) =>
        atual && {
          ...atual,
          count: Math.max(0, atual.count - 1),
          // results também precisa refletir na hora -- é o que alimenta a
          // visão padrão "não lidas" do menu, não só o número do sino.
          results: atual.results.filter((item) => item.id !== notificacao.id),
        },
      { revalidate: false },
    );

    try {
      await marcarNotificacaoComoLida(notificacao.id);
    } catch (erro) {
      toast.error(extrairMensagemErro(erro));
    } finally {
      void revalidarTudo();
    }
  }

  async function marcarTodasComoLidas() {
    mutateGlobal(
      CHAVE_LISTA,
      (atual?: RespostaPaginada<Notificacao>) =>
        atual && { ...atual, results: atual.results.map((item) => ({ ...item, lida: true })) },
      { revalidate: false },
    );
    mutateGlobal(
      CHAVE_CONTAGEM,
      (atual?: RespostaPaginada<Notificacao>) => atual && { ...atual, count: 0, results: [] },
      { revalidate: false },
    );

    try {
      await marcarTodasNotificacoesComoLidas();
    } catch (erro) {
      toast.error(extrairMensagemErro(erro));
    } finally {
      void revalidarTudo();
    }
  }

  return {
    notificacoes: lista?.results ?? [],
    naoLidas: naoLidas?.results ?? [],
    naoLidasCount: naoLidas?.count ?? 0,
    isLoading,
    error,
    marcarComoLida,
    marcarTodasComoLidas,
  };
}
