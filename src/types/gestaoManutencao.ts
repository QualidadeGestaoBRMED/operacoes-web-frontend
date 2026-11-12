// Contrato das rotas de cadastro da Gestão de Manutenção (STC-1029/1030),
// prefixo api/modulos/gestao-manutencao/.

export type ModeloAtendimento = "fixo" | "itinerante" | "terceirizado";
export type TipoFrequencia = "dias_semana" | "intervalo";
export type CategoriaEquipamento =
  | "infraestrutura"
  | "equipamento_clinico"
  | "mobiliario"
  | "outros";

export interface OpcaoResponsavel {
  id: number;
  nome: string;
}

/** Perfil de manutenção da unidade. `dias_semana` de 0 (segunda) a 6 (domingo). */
export interface PerfilManutencao {
  modelo_atendimento: ModeloAtendimento;
  responsavel_usuario: number | null;
  responsavel_prestador: number | null;
  tipo_frequencia: TipoFrequencia;
  dias_semana: number[] | null;
  intervalo_dias: number | null;
  ativo: boolean;
}

/** Linha da tela Unidades. O id é o da unidade da plataforma. */
export interface UnidadeManutencao {
  id: number;
  nome: string;
  codigo: string;
  ativa: boolean;
  /** Vazio enquanto o perfil não foi cadastrado. */
  perfil: PerfilManutencao | null;
  responsavel: OpcaoResponsavel | null;
  ultima_ronda: string | null;
  proxima_ronda: string | null;
  ocorrencias_abertas: number;
  /** Só vem para quem gere a manutenção da unidade. */
  salas_duracao_suspeita: number | null;
  /** A tela mostra os botões de cadastro só com ele. */
  pode_gerir: boolean;
}

export interface UnidadeManutencaoDetalhe extends UnidadeManutencao {
  /** Só para quem gere a unidade. */
  opcoes_de_responsavel: {
    usuarios: OpcaoResponsavel[];
    prestadores: OpcaoResponsavel[];
  } | null;
}

export type PerfilManutencaoPayload = Partial<PerfilManutencao>;

export interface Sala {
  id: number;
  unidade: number;
  tipo_sala: number;
  tipo_sala_nome: string;
  nome: string;
  ativa: boolean;
}

export interface EquipamentoNovo {
  tipo_equipamento: number;
  identificacao?: string;
}

export interface NovaSalaPayload {
  unidade: number;
  tipo_sala: number;
  nome: string;
  equipamentos: EquipamentoNovo[];
}

export interface Equipamento {
  id: number;
  sala: number;
  tipo_equipamento: number;
  tipo_equipamento_nome: string;
  categoria: CategoriaEquipamento;
  identificacao: string;
  ativo: boolean;
}

export interface EquipamentoPadrao {
  tipo_equipamento: number;
  tipo_equipamento_nome: string;
  quantidade_padrao: number;
}

export interface TipoSala {
  id: number;
  nome: string;
  ativo: boolean;
  equipamentos_padrao: EquipamentoPadrao[];
}

export interface ItemVerificacao {
  id: number;
  descricao: string;
  criterio_conformidade: string;
  created_at: string;
}

export interface TipoEquipamento {
  id: number;
  nome: string;
  categoria: CategoriaEquipamento;
  ativo: boolean;
  /** Só os itens ativos, na ordem de criação. */
  itens: ItemVerificacao[];
  /** Versão do checklist (SRS §5.2): última vez que um item mudou. */
  itens_alterados_em: string | null;
}

/** Na escrita, `equipamentos_padrao` substitui a lista inteira. */
export interface TipoSalaPayload {
  nome?: string;
  ativo?: boolean;
  equipamentos_padrao?: { tipo_equipamento: number; quantidade_padrao: number }[];
}

/**
 * Na escrita, `itens` é o checklist completo: item sem id é criado; com id e
 * texto mudado, corrigido (ou, se já respondido, substituído por um novo);
 * item ativo fora da lista é desativado.
 */
export interface TipoEquipamentoPayload {
  nome?: string;
  categoria?: CategoriaEquipamento;
  ativo?: boolean;
  itens?: { id?: number; descricao: string; criterio_conformidade: string }[];
}
