// Contrato das rotas de cadastro da Gestão de Manutenção (STC-1029/1030),
// prefixo api/modulos/gestao-manutencao/.

export type ModeloAtendimento = "fixo" | "itinerante" | "terceirizado";
export type TipoFrequencia = "dias_semana" | "intervalo";
// Sem equipamento clínico: fica fora das rondas e é acompanhado pela
// Legalização (semanal de 18/11).
export type CategoriaEquipamento = "infraestrutura" | "mobiliario" | "outros";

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
  /** Quem gere a unidade e o setor Arquitetura fazem a ronda surpresa. */
  pode_fazer_surpresa: boolean;
  /** Planta e salas: quem gere a unidade e o setor Arquitetura. */
  pode_cuidar_da_planta: boolean;
  /**
   * O responsável do perfil ainda pode fazer a ronda (STC-1088); sem ele, a
   * geração não cria ronda. Nulo sem perfil.
   */
  responsavel_valido: boolean | null;
  /** A unidade tem ao menos uma sala ativa; sem nenhuma, não recebe rondas. */
  tem_sala_ativa: boolean;
}

export interface UnidadeManutencaoDetalhe extends UnidadeManutencao {
  /** Só para quem gere a unidade. */
  opcoes_de_responsavel: {
    usuarios: OpcaoResponsavel[];
    prestadores: OpcaoResponsavel[];
  } | null;
}

export type PerfilManutencaoPayload = Partial<PerfilManutencao>;

/** Canto da área da sala, relativo à imagem (0 a 1). */
export interface PontoNaPlanta {
  x: number;
  y: number;
}

/**
 * Área da sala na planta (STC-1108): os cantos em ordem ao longo das
 * paredes, de 3 a 50. Uma sala retangular são 4 cantos.
 */
export interface AreaNaPlanta {
  pontos: PontoNaPlanta[];
}

/** O que pinta a sala na planta (STC-1097). */
export type SituacaoDaSala = "ocorrencia_aberta" | "nao_conforme" | "conforme" | "sem_inspecao";

export interface Sala {
  id: number;
  unidade: number;
  tipo_sala: number;
  tipo_sala_nome: string;
  nome: string;
  ativa: boolean;
  /** Planta do andar onde a sala foi desenhada; nula fora da planta. */
  planta: number | null;
  area: AreaNaPlanta | null;
  /**
   * O nome da sala marcado na planta (STC-1136), no lugar da área: ponto no
   * centro e tamanho, relativos à imagem. Desenhar a área o substitui.
   */
  rotulo?: RotuloNaPlanta | null;
  /** O nome com o número e a área escritos em volta dele (STC-1257): a
   * caixa que a tela cobre embaixo da pílula. Nula sem nome escrito. */
  rotulo_inteiro?: RotuloNaPlanta | null;
  /** Nula logo depois de criada; a lista seguinte traz a cor. */
  situacao: SituacaoDaSala | null;
  ultima_inspecao: { id: number; fim: string } | null;
  /** Resumo da sala fechada (STC-1116): equipamentos ativos e os itens deles. */
  equipamentos_ativos: number;
  itens_verificacao: number;
  /** Posição no roteiro sugerido da ronda (STC-1110); as desativadas vêm depois. */
  ordem: number;
  /** O que a sala tem pendente (STC-1273), para a lista do celular. Pode
   * faltar numa resposta antiga ou fora da lista. */
  pendencias?: PendenciasDaSala | null;
}

export interface PendenciasDaSala {
  ocorrencias_abertas: number;
  ocorrencia_mais_antiga: { descricao: string; aberta_em: string } | null;
  nao_conformes: number;
  /** "Equipamento identificação · item". */
  primeiro_nao_conforme: string | null;
  /** A mais recente nos últimos 30 dias; nula para quem não gere a unidade. */
  duracao_suspeita: { minutos: number; responsavel: string | null; fim: string } | null;
}

/** Planta baixa de um andar (STC-1097), sempre imagem. */
export interface PlantaUnidade {
  id: number;
  unidade: number;
  nome: string;
  ordem: number;
  /** URL da imagem. */
  imagem: string;
  /**
   * URL da planta em vetor, gerada do PDF (STC-1123): nítida em qualquer
   * zoom. Vazia na planta enviada como imagem e nas antigas.
   */
  svg?: string | null;
  /** No envio: planta pequena, que vai ficar borrada no zoom (STC-1123). */
  aviso?: string | null;
  /** Se a planta tem texto para ler as salas pelo nome (STC-1136): a enviada em PDF. */
  le_salas?: boolean;
  largura: number;
  altura: number;
  created_at: string;
}

/** O nome da sala na planta: ponto no centro e tamanho, de 0 a 1 (STC-1136). */
export interface RotuloNaPlanta {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export interface SalaResumida {
  id: number;
  nome: string;
  /** Já marcada nesta planta, pelo nome ou pela área desenhada. */
  marcada: boolean;
}

/** Um nome lido na planta; `linhas` é o que a confirmação devolve. */
export interface NomeLido {
  linhas: number[];
  texto: string;
  rotulo: RotuloNaPlanta;
}

/** Salas lidas da planta pelo nome, comparadas com as salas ativas (STC-1136). */
export interface SalasLidas {
  le_salas: boolean;
  ligadas: (NomeLido & { sala: SalaResumida })[];
  novas: (NomeLido & { mesmo_nome_de: SalaResumida | null })[];
  sem_nome: SalaResumida[];
}

/** O que fazer com um nome lido; o que não vai na confirmação é ignorado. */
export type EscolhaDoNome =
  | { linhas: number[]; acao: "ligar"; sala: number }
  | { linhas: number[]; acao: "criar"; tipo_sala: number; nome?: string };

// ── Inspeção da sala pelo QR Code (STC-1036, STC-1037, STC-1038) ─────────

export type ResultadoDoItem = "conforme" | "nao_conforme" | "nao_se_aplica";

/** O que quem leu o QR Code pode fazer na sala hoje. */
export type AcaoDoQr =
  | "iniciar"
  | "continuar"
  | "finalizar"
  | "iniciar_ronda_nao_programada"
  | "consultar"
  | "sem_permissao";

export interface SalaDaInspecao {
  id: number;
  nome: string;
  unidade: number;
  unidade_nome: string;
  tipo_sala_nome: string;
}

export interface RondaDaInspecao {
  id: number;
  origem: OrigemRonda;
  situacao: SituacaoRonda;
  data_prevista: string;
  responsavel: ResponsavelDaRonda;
}

/** Leitura do QR Code (`salas/qr/{codigo}/`). Sem permissão, só a ação. */
export interface LeituraDoQr {
  acao: AcaoDoQr;
  sala: SalaDaInspecao | null;
  ronda: RondaDaInspecao | null;
  inspecao: number | null;
  /** Para o modo consulta: a última inspeção finalizada da sala. */
  ultima_inspecao: number | null;
}

export interface ItemDaInspecao {
  id: number;
  descricao: string;
  criterio_conformidade: string;
  /** Como fotografar o item (STC-1223); vazia sem orientação cadastrada. */
  orientacao_foto: string;
  resultado: ResultadoDoItem | null;
  /** Só do Conforme. */
  observacao: string;
  /** Endereços das fotos do Conforme; vazio para quem não gere a unidade nem é o responsável. */
  fotos: string[];
  /**
   * Links das fotos do Conforme que já foram para o Google Drive, depois de
   * 15 dias (STC-1220). Ausente em servidor anterior a isso.
   */
  fotos_no_drive?: string[];
  /**
   * Ronda surpresa, para quem gere a unidade (STC-1222): o item na última
   * ronda validada da sala. Nulo sem ronda validada ou fora da surpresa.
   */
  ultima_validada?: UltimaValidadaDoItem | null;
}

export interface UltimaValidadaDoItem {
  data: string;
  /** Não conforme também quando o coordenador discordou do Conforme (`divergente`). */
  resultado: ResultadoDoItem;
  divergente: boolean;
}

export interface EquipamentoDaInspecao {
  id: number;
  tipo_equipamento_nome: string;
  categoria: CategoriaEquipamento;
  identificacao: string;
  itens: ItemDaInspecao[];
}

export interface OcorrenciaAbertaDaSala {
  id: number;
  descricao: string;
  status: string;
  /** Nulo na ocorrência da sala sem equipamento. */
  equipamento: number | null;
  item_verificacao: number | null;
  aberta_em: string;
}

/**
 * Inspeção da sala nos dois modos: `execucao` para o responsável com a
 * sala Em inspeção; `consulta` nos demais casos.
 */
export interface InspecaoSala {
  id: number;
  ronda: RondaDaInspecao;
  sala: SalaDaInspecao;
  situacao: SituacaoSalaDaRonda;
  origem: "qr_code" | "liberada_sem_qr";
  liberada_por: string | null;
  justificativa_liberacao: string;
  inicio: string | null;
  fim: string | null;
  duracao_segundos: number | null;
  /** Só para quem gere a unidade. */
  duracao_suspeita: boolean | null;
  /** URL da foto de início, para o responsável e quem gere. */
  foto_inicio: string | null;
  falta_foto_inicio: boolean;
  controles: {
    foto_inicio_obrigatoria?: boolean;
    fotos_so_camera?: boolean;
    /** A sala só finaliza com a leitura do QR Code dela (STC-1243). */
    qr_para_finalizar?: boolean;
    duracao_suspeita_ativa?: boolean;
    tempo_minimo_sala_segundos?: number;
  };
  modo: "execucao" | "consulta";
  itens_sem_resposta: number;
  equipamentos: EquipamentoDaInspecao[];
  /**
   * Todas as ocorrências abertas da sala, e não só as desta inspeção:
   * inclusive as registradas fora de ronda (`ocorrencias_abertas_da_sala`
   * no backend, STC-1036).
   */
  ocorrencias_abertas: OcorrenciaAbertaDaSala[];
}

/** O que o painel da sala na planta usa da inspeção. */
export type InspecaoSalaResumo = Pick<
  InspecaoSala,
  "id" | "situacao" | "inicio" | "fim" | "duracao_segundos" | "duracao_suspeita" | "equipamentos" | "ocorrencias_abertas"
>;

/** A resposta gravada de um item (`inspecoes-sala/{id}/respostas/`). */
export interface RespostaGravada {
  equipamento: number;
  item_verificacao: number;
  resultado: ResultadoDoItem;
  ocorrencia: number | null;
  respondida_em: string;
  itens_sem_resposta: number;
  observacao: string;
  fotos: string[];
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
  /** Posição na inspeção da sala (STC-1110); os desativados vêm depois. */
  ordem: number;
  /** Ocorrências do equipamento ainda não Concluídas nem Canceladas (STC-1146). */
  ocorrencias_abertas: number;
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
  /** Como fotografar o item (STC-1223): muda no mesmo item, sem criar outro. */
  orientacao_foto: string;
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
  itens?: {
    id?: number;
    descricao: string;
    criterio_conformidade: string;
    orientacao_foto: string;
  }[];
}

// ── Rondas (STC-1034) ──────────────────────────────────────────────────

export type OrigemRonda = "programada" | "nao_programada" | "manual" | "surpresa";
export type SituacaoRonda =
  | "prevista"
  | "em_andamento"
  | "realizada"
  | "realizada_parcialmente"
  | "nao_realizada";
export type SituacaoSalaDaRonda =
  | "pendente"
  | "em_inspecao"
  | "finalizada"
  | "interrompida"
  | "nao_inspecionada";

export interface ResponsavelDaRonda {
  tipo: "usuario" | "prestador";
  id: number;
  nome: string;
}

/** Linha da lista de Rondas. */
export interface Ronda {
  id: number;
  unidade: number;
  unidade_nome: string;
  origem: OrigemRonda;
  situacao: SituacaoRonda;
  data_prevista: string;
  /** Preenchida na primeira remarcação. */
  data_prevista_original: string | null;
  remarcada: boolean;
  responsavel: ResponsavelDaRonda;
  inicio: string | null;
  fim: string | null;
  /** Nulos antes de a ronda começar: as salas só entram nela no início. */
  salas_total: number | null;
  salas_finalizadas: number | null;
  /**
   * Salas finalizadas com duração suspeita. Só para quem gere a unidade e
   * depois de a ronda começar; nulo para os demais.
   */
  salas_duracao_suspeita: number | null;
  /** Ocorrências abertas pela ronda ainda não Concluídas nem Canceladas (STC-1146). */
  ocorrencias_abertas: number;
  /** Das abertas, as concluídas pelo profissional que esperam validação. */
  ocorrencias_aguardando_validacao: number;
  /** Quem gere a unidade: mostra Remarcar. */
  pode_gerir: boolean;
  /** Validação da ronda (STC-1221): quem validou e quando. Nulos antes. */
  validada_por: string | null;
  validada_em: string | null;
  /** Itens Conforme de que quem validou discordou. */
  itens_divergentes: number;
  /** Encerrada, não validada, e quem vê gere a unidade. */
  pode_validar: boolean;
}

/** Item Conforme de que quem valida discorda, com o motivo (STC-1227). */
export interface DivergenciaDaValidacao {
  inspecao_sala: number;
  equipamento: number;
  item_verificacao: number;
  motivo: string;
}

export interface SalaDaRonda {
  /** A inspeção da sala na ronda; nula antes de a sala entrar nela. */
  inspecao: number | null;
  sala: number;
  nome: string;
  situacao: SituacaoSalaDaRonda;
  origem: "qr_code" | "liberada_sem_qr" | null;
  inicio: string | null;
  fim: string | null;
  /** Só para quem gere a unidade. */
  duracao_suspeita: boolean | null;
}

export interface HistoricoDaRonda {
  acao: string;
  autor: string | null;
  valor_anterior: string;
  valor_novo: string;
  justificativa: string;
  created_at: string;
}

/**
 * O card da Manutenção no Gestor de Demandas (STC-1158): a demanda, o prazo
 * e se quem vê pode alterá-lo (pelo PATCH da demanda, só o prazo).
 */
export interface CardDaManutencao {
  demanda: number;
  prazo: string | null;
  pode_alterar_prazo: boolean;
  /** Quantas ocorrências o card tem: o da ronda sem não conformidade não tem nenhuma. */
  ocorrencias: number;
}

/** Antes de iniciada, as salas são as ativas da unidade, Pendentes. */
export interface RondaDetalhe extends Ronda {
  salas: SalaDaRonda[];
  historico: HistoricoDaRonda[];
  /** O card das não conformidades; nulo sem não conformidade. */
  card: CardDaManutencao | null;
}

export interface FiltroRondas {
  data_de: string;
  data_ate: string;
  /** "pendente": só as encerradas que a pessoa ainda pode validar. */
  validacao?: "pendente";
}

/** Responsável: um dos dois, o outro fica vazio. */
export interface ResponsavelPayload {
  responsavel_usuario?: number | null;
  responsavel_prestador?: number | null;
}

export interface NovaRondaPayload extends ResponsavelPayload {
  unidade: number;
  data_prevista: string;
}

export interface RemarcarRondaPayload extends ResponsavelPayload {
  data_prevista?: string;
}

/**
 * Parâmetros de Manutenção (STC-1039, aba Controles da ronda): uma linha só,
 * para todo o módulo. Quem não gere nenhuma unidade não recebe os dois
 * campos da duração suspeita.
 */
export interface ParametrosManutencao {
  duracao_suspeita_ativa?: boolean;
  tempo_minimo_sala_segundos?: number;
  foto_inicio_obrigatoria: boolean;
  fotos_so_camera: boolean;
  qr_para_finalizar: boolean;
  validacao_conclusao: boolean;
  foto_conclusao_obrigatoria: boolean;
  horizonte_rondas_dias: number;
}

/* Ocorrências (P5, STC-1043) */

export type StatusOcorrencia =
  | "aberta"
  | "em_execucao"
  | "aguardando_orcamento"
  | "aguardando_material"
  | "aguardando_terceiro"
  | "aguardando_validacao"
  | "concluida"
  | "cancelada";

export type ClassificacaoOcorrencia =
  | "correcao_imediata"
  | "depende_orcamento"
  | "depende_material"
  | "depende_terceiro";

/** Validação: item Conforme de que o coordenador discordou (STC-1221). */
export type OrigemOcorrencia = "ronda" | "avulsa" | "validacao";

export interface ReferenciaManutencao {
  id: number;
  nome: string;
}

export interface Ocorrencia {
  id: number;
  unidade: ReferenciaManutencao;
  sala: ReferenciaManutencao | null;
  equipamento: {
    id: number;
    nome: string;
    identificacao: string;
    categoria: CategoriaEquipamento;
  } | null;
  item_verificacao: { id: number; descricao: string } | null;
  inspecao_sala: number | null;
  origem: OrigemOcorrencia;
  descricao: string;
  classificacao_tratativa: ClassificacaoOcorrencia;
  prioridade: ReferenciaManutencao | null;
  status: StatusOcorrencia;
  responsavel: ReferenciaManutencao | null;
  aberta_por: string;
  aberta_em: string;
  prazo_previsto: string | null;
  /** Constatações de outras rondas vinculadas a esta ocorrência. */
  constatacoes_vinculadas: number;
  /** A ronda em que foi registrada, com as contagens da ronda inteira (STC-1160); nula fora da ronda. */
  ronda: RondaDaOcorrencia | null;
  /** Prazo do card no Gestor de Demandas: o da ronda, ou o próprio fora dela. */
  prazo_do_card: string | null;
}

export interface RondaDaOcorrencia {
  id: number;
  data_prevista: string;
  /** Quem fez a ronda: usuário ou prestador. */
  responsavel: string;
  ocorrencias: {
    /** Sem as canceladas. */
    total: number;
    /** Nem Concluídas nem Canceladas: inclui as que esperam validação. */
    abertas: number;
    aguardando_validacao: number;
  };
}

export interface EvidenciaOcorrencia {
  id: number;
  tipo: "abertura" | "conclusao";
  url: string;
  enviada_por: string;
  created_at: string;
}

export interface OcorrenciaDetalhe extends Ocorrencia {
  prestador: ReferenciaManutencao | null;
  data_acionamento: string | null;
  pedido_f2w: string;
  descricao_servico: string;
  concluida_por: string | null;
  concluida_em: string | null;
  validada_por: string | null;
  validada_em: string | null;
  justificativa_cancelamento: string;
  evidencias: EvidenciaOcorrencia[];
  pode_atualizar: boolean;
  pode_definir_prioridade: boolean;
  pode_concluir: boolean;
  pode_validar: boolean;
  pode_cancelar: boolean;
  pode_remover_foto: boolean;
  /** O card em que a ocorrência entrou (o da ronda, ou o próprio); nulo sem card. */
  card: CardDaManutencao | null;
}

export interface HistoricoDaOcorrencia {
  eventos: {
    acao: string;
    autor: string;
    valor_anterior: string;
    valor_novo: string;
    justificativa: string;
    created_at: string;
  }[];
  constatacoes: {
    inspecao_sala: number;
    sala: string;
    data_da_ronda: string;
    responsavel: string;
    item_verificacao: string;
    respondida_em: string;
  }[];
}

/** Período dos indicadores e da recorrência: até 366 dias; padrão, os últimos 30. */
export interface FiltroIndicadores {
  data_de?: string;
  data_ate?: string;
  unidade?: number;
}

export interface RecorrenciaPorUnidade {
  unidade: number;
  nome: string;
  quantidade: number;
}

export interface RecorrenciaPorSala {
  sala: number;
  nome: string;
  unidade: number;
  unidade_nome: string;
  quantidade: number;
}

export interface RecorrenciaPorEquipamento {
  equipamento: number;
  /** Como a tela mostra o equipamento (identificação ou numeração). */
  nome: string;
  categoria: CategoriaEquipamento;
  sala: number;
  sala_nome: string;
  unidade: number;
  unidade_nome: string;
  quantidade: number;
}

/** Aba Recorrência: da maior quantidade para a menor. */
export interface RecorrenciaManutencao {
  periodo: { data_de: string; data_ate: string };
  por_unidade: RecorrenciaPorUnidade[];
  por_sala: RecorrenciaPorSala[];
  por_equipamento: RecorrenciaPorEquipamento[];
}

/** Itens que o técnico respondeu e o coordenador conferiu na validação (STC-1224). */
export interface ContagemDaConcordancia {
  rondas_validadas: number;
  /** Conformes e Não conformes das salas finalizadas das rondas validadas. */
  itens_validados: number;
  /** Itens Conformes de que o coordenador discordou. */
  itens_divergentes: number;
  /** De 0 a 100; nulo sem item validado. */
  percentual: number | null;
}

export interface ConcordanciaPorResponsavel extends ContagemDaConcordancia {
  tipo: "usuario" | "prestador";
  id: number;
  nome: string;
}

export interface ConcordanciaPorUnidade extends ContagemDaConcordancia {
  unidade: number;
  nome: string;
}

/** Rondas validadas no período, sem a surpresa; listas em ordem de nome. */
export interface ConcordanciaDaValidacao extends ContagemDaConcordancia {
  por_responsavel: ConcordanciaPorResponsavel[];
  por_unidade: ConcordanciaPorUnidade[];
}

export interface IndicadoresDasRondas {
  /** Programadas e manuais de dias já fechados. */
  previstas: number;
  realizadas: number;
  realizadas_parcialmente: number;
  nao_realizadas: number;
  nao_programadas: number;
  /** De 0 a 100; nulo sem ronda prevista. */
  percentual_realizadas: number | null;
  concordancia: ConcordanciaDaValidacao;
  salas: {
    total: number;
    inspecionadas: number;
    /** Não inspecionadas e interrompidas. */
    nao_inspecionadas: number;
    percentual_inspecionadas: number | null;
    duracao_suspeita: number;
    duracao_media_segundos: number | null;
    duracao_media_por_tipo_sala: {
      tipo_sala: number;
      nome: string;
      quantidade: number;
      duracao_media_segundos: number | null;
    }[];
  };
}

export interface IndicadoresDasOcorrencias {
  registradas: number;
  fora_de_rota: number;
  concluidas: number;
  canceladas: number;
  tempo_medio_ate_conclusao_segundos: number | null;
  /** As em aberto hoje, sem o recorte do período. */
  em_aberto: {
    total: number;
    tempo_medio_em_aberto_segundos: number | null;
    por_status: Record<Exclude<StatusOcorrencia, "concluida" | "cancelada">, number>;
    por_classificacao: Record<ClassificacaoOcorrencia, number>;
    por_categoria: Record<CategoriaEquipamento | "sem_equipamento", number>;
  };
  equipamentos_mais_recorrentes: RecorrenciaPorEquipamento[];
}

export interface IndicadoresManutencao {
  periodo: { data_de: string; data_ate: string };
  /** Só para quem gere a unidade (ou alguma, sem o filtro); nulo para os demais. */
  rondas: IndicadoresDasRondas | null;
  ocorrencias: IndicadoresDasOcorrencias;
}

/** Prioridade que quem gere a unidade escolhe na ocorrência (STC-1146). */
export interface PrioridadeOcorrencia {
  id: number;
  nome: string;
  ordem: number;
}


/**
 * Prestador terceirizado (STC-1044), para quem gere as unidades dele.
 * `unidades` traz só as que quem pede gere; a senha nunca vem, só
 * `tem_senha`.
 */
export interface Prestador {
  id: number;
  nome: string;
  cnpj: string;
  contato: string;
  codigo_acesso: string;
  ativo: boolean;
  unidades: number[];
  tem_senha: boolean;
  termo_aceito_em: string | null;
  bloqueado: boolean;
}

export interface PrestadorPayload {
  nome?: string;
  cnpj?: string;
  contato?: string;
  ativo?: boolean;
  unidades?: number[];
}

/** Sessão do prestador terceirizado depois do login pelo QR Code. */
export interface SessaoDoPrestador {
  prestador: { id: number; nome: string };
}
