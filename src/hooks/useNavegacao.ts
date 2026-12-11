"use client";

import { ClipboardList, Home, type LucideIcon } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  useAcessoAosModulos,
  useAlcanceNoModulo,
  useModulosNavegacao,
  veSoOsProprios,
} from "@/hooks/useModulosNavegacao";
import { redesEmQueAtua } from "@/lib/redes";

export interface SubitemDeNavegacao {
  label: string;
  rota: string;
  /** Rótulo das abas do módulo no celular, onde o nome inteiro não cabe. */
  curto: string;
}

export interface ModuloDeNavegacao {
  codigo: string;
  nome: string;
  /** Rótulo da barra inferior do celular. */
  nomeCurto: string;
  rota: string;
  icon: LucideIcon;
  subitens: SubitemDeNavegacao[];
  /** Grupo do menu lateral em que aparece (ver `ModuloFuturo.grupo`). */
  grupo?: string;
}

// Hub escondido por enquanto (bloqueado de vez, ver src/app/(app)/hub/page.tsx):
// com um só módulo ativo, um painel agregador não tem o que agregar ainda.
// Componentes ficam intactos em src/app/(app)/hub/HubContent.tsx -- reativar:
// trocar o redirect de hub/page.tsx e mover "Hub" de volta pra cima como
// módulo ativo (e apontar os redirects de login/raiz pra "/hub" de novo).
// Fica sempre bloqueado, sempre primeiro -- não é um Modulo real do backend,
// não passa pelo cruzamento de status que useModulosNavegacao faz.
const HUB_BLOQUEADO = { nome: "Hub", icon: Home };

const ROTA_BIBLIOTECA = "/modulos/legalizacao/biblioteca";
const ROTA_UNIDADES_MANUTENCAO = "/modulos/gestao-manutencao/unidades";

const GESTAO_DE_DEMANDAS: ModuloDeNavegacao = {
  codigo: "gestao-demandas",
  nome: "Gestão de Demandas",
  nomeCurto: "Demandas",
  rota: "/modulos/gestao-demandas",
  icon: ClipboardList,
  subitens: [],
};

/**
 * O que cada pessoa vê na navegação, pelo cargo: o menu lateral (computador)
 * e a barra inferior (celular, STC-787) leem daqui, para a regra não ficar
 * em dois lugares.
 */
export function useNavegacao() {
  const { user, isAdminQG, isAdminOps, administraRedePadrao, isCoordenacaoUnidade, isSetorLeg } =
    useAuth();
  // Módulos com página pronta (codigo/rota em modulos-futuros.ts) e
  // Modulo.status === "ativo" no backend viram link de verdade; o resto
  // (sem rota configurada, ou status "em_breve"/"inativo") fica bloqueado.
  const modulosNavegacao = useModulosNavegacao();
  const { carregando, temAcesso } = useAcessoAosModulos();
  const catalogoNaManutencao = !!modulosNavegacao
    .find((modulo) => modulo.codigo === "gestao-manutencao")
    ?.configuracoes?.includes("catalogo");
  const soOsPropriosNaLegalizacao = veSoOsProprios(useAlcanceNoModulo("legalizacao"));
  const soOsPropriosNaManutencao = veSoOsProprios(useAlcanceNoModulo("gestao-manutencao"));

  // Subitens do módulo, com os atalhos de Administração por perfil.
  function subitensDoModulo(codigo: string | undefined, todos: SubitemDeNavegacao[]) {
    // STC-976: quem vê só os próprios documentos não tem a Biblioteca (os
    // arquivos vigentes de todas as unidades).
    // Na Manutenção, quem não gere nenhuma unidade (o profissional) fica sem
    // Unidades: tem só Inspeções, onde vê as próprias rondas (sem a aba
    // Ocorrências, ver AbasInspecoes).
    const base =
      codigo === "legalizacao" && soOsPropriosNaLegalizacao
        ? todos.filter((subitem) => subitem.rota !== ROTA_BIBLIOTECA)
        : codigo === "gestao-manutencao" && soOsPropriosNaManutencao
          ? todos.filter((subitem) => subitem.rota !== ROTA_UNIDADES_MANUTENCAO)
          : todos;
    // STC-514/STC-519/STC-521: Coordenador, Admin e Setor de Legalização
    // ganham o Catálogo de Legalização como subitem. Rota própria
    // (/admin/permissoes/catalogo-legalizacao, não /admin/permissoes com
    // query string): sem isso, pathname.startsWith() não distinguia este
    // atalho do link "Administração" (mesmo pathname).
    if (codigo === "legalizacao" && (isCoordenacaoUnidade || isAdminOps || isSetorLeg)) {
      return [
        ...base,
        {
          label: "Catálogo de Legalização",
          rota: "/admin/permissoes/catalogo-legalizacao",
          curto: "Catálogo",
        },
      ];
    }
    // STC-728: Parâmetros de Gestão RH (Importação, Equipes, Absenteísmo),
    // só do Admin, como a própria tela; mesma rota própria do Catálogo. Todo
    // Admin, cada um na sua rede (STC-907).
    // Parâmetros de Manutenção (STC-1032): do Admin da rede própria, onde o
    // módulo vale.
    if (codigo === "gestao-manutencao" && isAdminOps && administraRedePadrao) {
      return [
        ...base,
        {
          // Já dentro de "Gestão de Manutenção" no menu: o nome curto cabe.
          label: "Parâmetros",
          rota: "/admin/permissoes/parametros-manutencao",
          curto: "Parâmetros",
        },
      ];
    }
    // STC-1173: com a permissão individual do catálogo, a mesma seção, só
    // com o catálogo.
    if (codigo === "gestao-manutencao" && !isAdminOps && catalogoNaManutencao) {
      return [
        ...base,
        {
          label: "Catálogo",
          rota: "/admin/permissoes/parametros-manutencao",
          curto: "Catálogo",
        },
      ];
    }
    if (codigo === "gestao-rh" && isAdminOps) {
      return [
        ...base,
        {
          label: "Parâmetros de Gestão RH",
          rota: "/admin/permissoes/parametros-gestao-rh",
          curto: "Parâmetros",
        },
      ];
    }
    return base;
  }

  const liberados: ModuloDeNavegacao[] = [
    // O Gestão de Demandas também depende do acesso (STC-973): quem não tem
    // nada no Kanban não o vê.
    ...(temAcesso(GESTAO_DE_DEMANDAS.codigo) ? [GESTAO_DE_DEMANDAS] : []),
    ...modulosNavegacao
      .filter((modulo) => modulo.ativo)
      // rota as string: useModulosNavegacao só marca ativo=true quando a
      // rota também está preenchida (ver ModuloNavegacao.ativo).
      .flatMap((modulo) => {
        // Quem só configura algo do módulo (STC-1173) não tem as páginas
        // dele: só o subitem da configuração, que vira também a rota.
        const subitens = subitensDoModulo(
          modulo.codigo,
          modulo.soConfiguracao ? [] : (modulo.subitens ?? []),
        );
        const rota = modulo.soConfiguracao ? subitens[0]?.rota : modulo.rota;
        if (!rota) return [];
        return [
          {
            codigo: modulo.codigo as string,
            nome: modulo.nome,
            nomeCurto: modulo.nomeCurto ?? modulo.nome,
            rota,
            icon: modulo.icon,
            subitens,
            grupo: modulo.grupo,
          },
        ];
      }),
  ];
  // Enquanto a lista de módulos não chega, nenhum módulo no menu, em vez de
  // mostrar um que depois some.
  const modulos = carregando ? [] : liberados;

  // O módulo que dá nome a um grupo em uso (Arquitetura, com a Manutenção
  // dentro) não aparece também como "em breve".
  const gruposEmUso = new Set(modulos.flatMap((modulo) => (modulo.grupo ? [modulo.grupo] : [])));
  const bloqueados = [
    HUB_BLOQUEADO,
    ...(carregando
      ? []
      : modulosNavegacao.filter((modulo) => !modulo.ativo && !gruposEmUso.has(modulo.nome))),
  ];

  return {
    modulos,
    bloqueados,
    // isAdminOps (Admin de alguma rede): a tela de Administração.
    temAdministracao: isAdminOps,
    // Público das Novidades por rede (STC-952).
    redes: redesEmQueAtua(user),
    // Django Admin, só do Admin Q&G. NEXT_PUBLIC_API_URL é inlined no build:
    // sem a env, não mostra o link (falha fechada) em vez de um link para
    // "undefined/admin".
    linkDjangoAdmin:
      isAdminQG && process.env.NEXT_PUBLIC_API_URL
        ? `${process.env.NEXT_PUBLIC_API_URL}/admin`
        : null,
  };
}

/**
 * Subitem ativo: o prefixo mais longo que bate. "/modulos/legalizacao"
 * (Matriz) é prefixo de "/modulos/legalizacao/biblioteca" também.
 */
export function subitemAtivo(subitens: SubitemDeNavegacao[], pathname: string) {
  return [...subitens]
    .sort((a, b) => b.rota.length - a.rota.length)
    .find((subitem) => pathname.startsWith(subitem.rota));
}

/**
 * Módulo em que a pessoa está: pela rota dele ou por um subitem (o Catálogo
 * e os Parâmetros ficam em /admin/permissoes/..., mas são do módulo). A
 * Administração em si (/admin/permissoes) não é de módulo nenhum.
 */
export function moduloAtivo(modulos: ModuloDeNavegacao[], pathname: string) {
  return modulos.find(
    (modulo) => pathname.startsWith(modulo.rota) || Boolean(subitemAtivo(modulo.subitens, pathname)),
  );
}
