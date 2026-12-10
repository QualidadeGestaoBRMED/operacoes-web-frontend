import { diaDaSemanaCurto, hojeDasRondas } from "@/lib/gestaoManutencao";
import { formatarDataISO } from "@/lib/gestaoRH";
import { diasAteOPrazo } from "@/lib/kanban";

const DIA_EM_SAO_PAULO = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });

/** O dia (AAAA-MM-DD) de uma data com hora, no fuso do backend. */
export function diaDaDataHora(dataHora: string): string {
  return DIA_EM_SAO_PAULO.format(new Date(dataHora));
}

/**
 * Data dos cartões do celular (STC-1215): sempre com o ano, porque uma
 * ocorrência em aberto pode ser de qualquer data; o dia de hoje vira "hoje".
 * Com o dia da semana: "02/12/2026 qua".
 */
export function dataNoCartao(dia: string, comDiaDaSemana = false): string {
  if (dia === hojeDasRondas()) return "hoje";
  const data = formatarDataISO(dia);
  return comDiaDaSemana ? `${data} ${diaDaSemanaCurto(dia)}` : data;
}

/** O prazo em palavras: "Venceu ontem", "Venceu há 3 dias", "Vence hoje", "Vence em 6 dias". */
export function prazoEmPalavras(prazo: string): string {
  const dias = diasAteOPrazo(prazo);
  if (dias === 0) return "Vence hoje";
  if (dias === 1) return "Vence amanhã";
  if (dias === -1) return "Venceu ontem";
  return dias < 0 ? `Venceu há ${-dias} dias` : `Vence em ${dias} dias`;
}
