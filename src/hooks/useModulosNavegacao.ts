"use client";

import { useModulos } from "@/hooks/useModulos";
import { MODULOS_FUTUROS, type ModuloFuturo } from "@/config/modulos-futuros";

export interface ModuloNavegacao extends ModuloFuturo {
  ativo: boolean;
  // O que a pessoa configura no módulo (Modulo.configuracoes, STC-1173).
  configuracoes?: string[];
  // Sem acesso ao módulo, mas com alguma configuração dele.
  soConfiguracao?: boolean;
}

// STC-423: cruza o mapeamento local (codigo/rota -- só o que o frontend já
// tem página pronta pra, ver modulos-futuros.ts) com o status real vindo da
// API (Modulo.status). "ativo" exige as duas coisas: rota configurada aqui
// E Modulo.status === "ativo" no backend -- ativar um módulo sem rota
// pronta (ou um módulo que nem existe ainda como Modulo real) nunca destrava
// o link, por decisão da própria issue.
//
// STC-973: módulo a que a pessoa não tem acesso (`tem_acesso: false`, STC-972)
// sai da lista inteira -- nem link, nem "em breve". A exceção é quem só
// configura algo do módulo (o catálogo da Manutenção, STC-1173): o módulo
// fica, marcado soConfiguracao, só para levar até essa configuração.
// As configurações que têm tela para quem não acessa o módulo.
const CONFIGURACOES_COM_TELA = ["catalogo"];

export function useModulosNavegacao(): ModuloNavegacao[] {
  const { modulos } = useModulos();

  return MODULOS_FUTUROS.flatMap((moduloFuturo) => {
    const moduloReal = moduloFuturo.codigo
      ? modulos.find((modulo) => modulo.codigo === moduloFuturo.codigo)
      : undefined;
    const semAcesso = moduloReal?.tem_acesso === false;
    // Só as configurações que o menu sabe levar: outra qualquer deixaria o
    // módulo no menu sem destino.
    const soConfiguracao =
      semAcesso &&
      (moduloReal?.configuracoes ?? []).some((item) => CONFIGURACOES_COM_TELA.includes(item));
    if (semAcesso && !soConfiguracao) return [];
    return [
      {
        ...moduloFuturo,
        ativo: !!moduloFuturo.rota && moduloReal?.status === "ativo",
        ...(moduloReal?.configuracoes ? { configuracoes: moduloReal.configuracoes } : {}),
        ...(soConfiguracao ? { soConfiguracao } : {}),
      },
    ];
  });
}

/**
 * Acesso da pessoa a cada módulo (STC-972). `carregando` enquanto a lista
 * de módulos não chegou: até lá não se sabe o que esconder. Com a lista
 * falhando, ninguém perde o que já via (`temAcesso` dá true).
 */
export function useAcessoAosModulos() {
  const { modulos, isLoading, error } = useModulos();
  return {
    carregando: isLoading && modulos.length === 0 && !error,
    temAcesso: (codigo: string) =>
      modulos.find((modulo) => modulo.codigo === codigo)?.tem_acesso !== false,
  };
}

export type AlcanceNoModulo = "completo" | "proprios" | "responsavel";

/**
 * O que a pessoa acompanha no módulo (STC-975). "proprios" e "responsavel"
 * veem só o que é delas: na Legalização, sem Mapa, Biblioteca nem a lista
 * de todas as unidades; "responsavel" também sem os controles de edição.
 * Sem a lista (carregando, falha ou backend anterior), o módulo inteiro: o
 * backend continua filtrando o dado.
 */
export function useAlcanceNoModulo(codigo: string): AlcanceNoModulo {
  const { modulos } = useModulos();
  return modulos.find((modulo) => modulo.codigo === codigo)?.alcance ?? "completo";
}

export function veSoOsProprios(alcance: AlcanceNoModulo): boolean {
  return alcance !== "completo";
}
