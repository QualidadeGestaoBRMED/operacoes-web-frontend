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

const NOME_DO_DIA = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
];

function diaUTC(iso: string): Date {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return new Date(Date.UTC(ano, mes - 1, dia));
}

/**
 * Data dos cartões de ronda no celular, em palavras perto de hoje: "hoje",
 * "ontem", "amanhã" e, até 6 dias antes ou depois, o dia por extenso
 * ("quinta-feira"). Mais longe, a data: "10/12" no mesmo ano, "10/12/2025"
 * em outro. O corte é de uma semana porque o nome do dia se repete.
 */
export function dataDaRondaNoCartao(dia: string, hoje = hojeDasRondas()): string {
  const distancia = Math.round((diaUTC(dia).getTime() - diaUTC(hoje).getTime()) / 86_400_000);
  if (distancia === 0) return "hoje";
  if (distancia === -1) return "ontem";
  if (distancia === 1) return "amanhã";
  if (Math.abs(distancia) <= 6) return NOME_DO_DIA[diaUTC(dia).getUTCDay()];
  const data = formatarDataISO(dia);
  return dia.slice(0, 4) === hoje.slice(0, 4) ? data.slice(0, 5) : data;
}

/** O prazo em palavras: "Venceu ontem", "Venceu há 3 dias", "Vence hoje", "Vence em 6 dias". */
export function prazoEmPalavras(prazo: string): string {
  const dias = diasAteOPrazo(prazo);
  if (dias === 0) return "Vence hoje";
  if (dias === 1) return "Vence amanhã";
  if (dias === -1) return "Venceu ontem";
  return dias < 0 ? `Venceu há ${-dias} dias` : `Vence em ${dias} dias`;
}
