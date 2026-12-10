// Título de cada tela pra Topbar exibir qual módulo está aberto -- sem isso,
// nada na tela avisava onde o usuário estava além do item destacado na
// sidebar (gap identificado comparando com o ProntuAI).
export interface PaginaConfig {
  prefixo: string;
  titulo: string;
}

export const PAGINAS: PaginaConfig[] = [
  { prefixo: "/modulos/gestao-demandas", titulo: "Gestão de Demandas" },
  { prefixo: "/modulos/legalizacao", titulo: "Legalização" },
  { prefixo: "/modulos/gestao-rh", titulo: "Gestão RH" },
  { prefixo: "/modulos/gestao-manutencao", titulo: "Gestão de Manutenção" },
  // Os Parâmetros de Manutenção moram na Administração, mas abrem pelas abas
  // do módulo: o topo diz o módulo (STC-1275).
  { prefixo: "/admin/permissoes/parametros-manutencao", titulo: "Gestão de Manutenção" },
  { prefixo: "/novidades", titulo: "Novidades" },
  { prefixo: "/ajuda", titulo: "Ajuda" },
];
