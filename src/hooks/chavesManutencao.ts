/**
 * Chaves do SWR que os dois hooks do módulo usam: as listas que contam as
 * ocorrências abertas (rondas, ronda e equipamentos da sala) e as
 * prioridades. Ficam aqui porque useGestaoManutencao importa
 * useOcorrenciasManutencao, e o caminho contrário faria um ciclo.
 */
export const CHAVE_EQUIPAMENTOS = "gestao-manutencao-equipamentos";
export const CHAVE_RONDAS = "gestao-manutencao-rondas";
export const CHAVE_RONDA = "gestao-manutencao-ronda";
/** Fora das chaves das ocorrências: as ações nelas não buscam a lista de novo. */
export const CHAVE_PRIORIDADES = "gestao-manutencao-prioridades";
