import { BookOpen, Building2, FileText, Gauge, type LucideIcon, Users, Wrench } from "lucide-react";
import { FERIAS_ATIVA } from "./gestaoRH";

// Fonte única do roadmap de módulos -- Sidebar e Hub (ModuleTileMutado)
// consomem esta mesma lista pra decidir o que mostrar bloqueado "em breve".
// Achado no review do Tech Lead: antes cada tela tinha sua própria cópia, e
// nada garantia que ficassem sincronizadas.
export interface ModuloFuturo {
  nome: string;
  /** Rótulo da barra inferior do celular, quando o nome não cabe nela. */
  nomeCurto?: string;
  icon: LucideIcon;
  descricao: string;
  larguras?: string[];
  // codigo/rota só existem pros módulos que já têm página construída no
  // frontend -- é o mapeamento "código → rota, ícone" que fica em código,
  // nunca vindo do backend. Sem os dois, o módulo fica bloqueado sempre,
  // não importa o que `Modulo.status` diga (ver useModulosNavegacao.ts) --
  // a checagem de "existe página construída" é decisão do frontend.
  codigo?: string;
  rota?: string;
  // STC-496: item de sidebar expansível, revela as rotas abaixo em vez de um
  // link único (Legalização e Gestão RH). A Sidebar ainda acrescenta os
  // atalhos de Administração por perfil; com um subitem só no fim, vira link
  // direto.
  // `curto`: rótulo das abas do módulo no celular (STC-787), onde o nome
  // inteiro não cabe.
  subitens?: { label: string; rota: string; curto: string }[];
  /**
   * Nome do grupo do menu lateral em que o módulo aparece, um nível abaixo
   * (ex.: a Gestão de Manutenção dentro de "Arquitetura"). O grupo usa o
   * ícone do módulo de mesmo nome desta lista e, enquanto algum módulo dele
   * estiver liberado, esse módulo deixa de aparecer como "em breve".
   */
  grupo?: string;
}

export const MODULOS_FUTUROS: ModuloFuturo[] = [
  {
    nome: "Legalização",
    icon: FileText,
    descricao: "Documentos e conformidade por unidade.",
    codigo: "legalizacao",
    rota: "/modulos/legalizacao",
    subitens: [
      { label: "Matriz de Conformidade", rota: "/modulos/legalizacao", curto: "Matriz" },
      {
        label: "Biblioteca de Documentos",
        rota: "/modulos/legalizacao/biblioteca",
        curto: "Biblioteca",
      },
    ],
  },
  {
    nome: "Gestão RH",
    icon: Users,
    descricao: FERIAS_ATIVA
      ? "Férias, absenteísmo e horas extras por colaborador."
      : "Absenteísmo e horas extras por colaborador.",
    larguras: ["60%"],
    codigo: "gestao-rh",
    rota: "/modulos/gestao-rh",
    // A Sidebar acrescenta os Parâmetros para Admin (STC-728).
    subitens: [
      { label: "Painel de Absenteísmo", rota: "/modulos/gestao-rh", curto: "Absenteísmo" },
      ...(FERIAS_ATIVA
        ? [{ label: "Painel de Férias", rota: "/modulos/gestao-rh/ferias", curto: "Férias" }]
        : []),
      { label: "Horas Extras", rota: "/modulos/gestao-rh/horas-extras", curto: "Horas Extras" },
    ],
  },
  {
    nome: "Gestão de Manutenção",
    nomeCurto: "Manutenção",
    icon: Wrench,
    descricao: "Rondas, inspeção das salas e ocorrências de manutenção.",
    larguras: ["70%"],
    codigo: "gestao-manutencao",
    rota: "/modulos/gestao-manutencao",
    // No menu, dentro de Arquitetura (semanal de 18/11).
    grupo: "Arquitetura",
    // Unidades é só de quem gere alguma unidade (useNavegacao).
    subitens: [
      { label: "Rondas", rota: "/modulos/gestao-manutencao", curto: "Rondas" },
      {
        label: "Ocorrências",
        rota: "/modulos/gestao-manutencao/ocorrencias",
        curto: "Ocorrências",
      },
      { label: "Unidades", rota: "/modulos/gestao-manutencao/unidades", curto: "Unidades" },
    ],
  },
  {
    nome: "Arquitetura",
    icon: Building2,
    descricao: "Projetos e obras em andamento nas unidades.",
  },
  {
    nome: "Diário de Bordo",
    icon: BookOpen,
    descricao: "Registro de ocorrências e passagens de plantão.",
    larguras: ["75%", "50%"],
  },
  {
    nome: "Calibração de Equipamentos",
    icon: Gauge,
    descricao: "Controle de calibração e manutenção preventiva.",
    larguras: ["65%", "40%"],
  },
];
