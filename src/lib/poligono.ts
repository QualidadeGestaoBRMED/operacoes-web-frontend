import type { PontoNaPlanta } from "@/types/gestaoManutencao";

/**
 * Geometria da área da sala na planta (STC-1109): polígono de cantos
 * relativos à imagem (0 a 1), com as mesmas regras do backend (STC-1108):
 * de 3 a 50 cantos, sem área zero e sem bordas que se cruzam.
 */

export const CANTOS_MINIMOS = 3;
export const CANTOS_MAXIMOS = 50;

/** Quatro casas, como o backend guarda. */
function arredondar(valor: number): number {
  return Math.round(valor * 10000) / 10000;
}

function prender(valor: number): number {
  return Math.min(1, Math.max(0, valor));
}

/** O ponto dentro da imagem, com quatro casas. */
export function pontoNaImagem(ponto: PontoNaPlanta): PontoNaPlanta {
  return { x: arredondar(prender(ponto.x)), y: arredondar(prender(ponto.y)) };
}

/**
 * Os quatro cantos do retângulo arrastado, em qualquer direção, presos à
 * imagem. Nulo se for pequeno demais para ser uma sala.
 */
export function retanguloEntrePontos(
  inicio: PontoNaPlanta,
  fim: PontoNaPlanta,
  minimo = 0.01,
): PontoNaPlanta[] | null {
  const x1 = prender(Math.min(inicio.x, fim.x));
  const y1 = prender(Math.min(inicio.y, fim.y));
  const x2 = prender(Math.max(inicio.x, fim.x));
  const y2 = prender(Math.max(inicio.y, fim.y));
  if (x2 - x1 < minimo || y2 - y1 < minimo) return null;
  return [
    { x: x1, y: y1 },
    { x: x2, y: y1 },
    { x: x2, y: y2 },
    { x: x1, y: y2 },
  ].map(pontoNaImagem);
}

/** Área pela fórmula do laço, em fração da imagem. */
export function areaDoPoligono(pontos: PontoNaPlanta[]): number {
  let total = 0;
  pontos.forEach((a, indice) => {
    const b = pontos[(indice + 1) % pontos.length];
    total += a.x * b.y - b.x * a.y;
  });
  return Math.abs(total) / 2;
}

function lado(p: PontoNaPlanta, q: PontoNaPlanta, r: PontoNaPlanta): number {
  return (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
}

/** Bordas que se cruzam no meio; vizinhas dividem um canto e não contam. */
export function bordasSeCruzam(pontos: PontoNaPlanta[]): boolean {
  const total = pontos.length;
  for (let i = 0; i < total; i++) {
    for (let j = i + 1; j < total; j++) {
      if (j === i + 1 || (i === 0 && j === total - 1)) continue;
      const [a, b] = [pontos[i], pontos[(i + 1) % total]];
      const [c, d] = [pontos[j], pontos[(j + 1) % total]];
      if (lado(a, b, c) * lado(a, b, d) < 0 && lado(c, d, a) * lado(c, d, b) < 0) return true;
    }
  }
  return false;
}

/** O que impede o contorno de virar a área da sala, no texto da tela. */
export function problemaNoContorno(pontos: PontoNaPlanta[]): string | null {
  if (pontos.length < CANTOS_MINIMOS) return `Marque ao menos ${CANTOS_MINIMOS} cantos.`;
  if (pontos.length > CANTOS_MAXIMOS) return `Marque no máximo ${CANTOS_MAXIMOS} cantos.`;
  if (areaDoPoligono(pontos) < 1e-6) return "A área da sala não pode ser uma linha.";
  if (bordasSeCruzam(pontos)) return "As bordas da área não podem se cruzar.";
  return null;
}

/** O ponto está dentro do polígono (raio horizontal, par ou ímpar). */
export function pontoDentro(ponto: PontoNaPlanta, pontos: PontoNaPlanta[]): boolean {
  let dentro = false;
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const a = pontos[i];
    const b = pontos[j];
    if (a.y > ponto.y !== b.y > ponto.y) {
      const x = ((b.x - a.x) * (ponto.y - a.y)) / (b.y - a.y) + a.x;
      if (ponto.x < x) dentro = !dentro;
    }
  }
  return dentro;
}

/**
 * Onde escrever o nome da sala: o centro de massa; numa sala em L ou em U
 * ele pode cair fora, e aí vale o meio do trecho mais largo da linha
 * horizontal que passa por ele.
 */
export function pontoDoRotulo(pontos: PontoNaPlanta[]): PontoNaPlanta {
  let area = 0;
  let cx = 0;
  let cy = 0;
  pontos.forEach((a, indice) => {
    const b = pontos[(indice + 1) % pontos.length];
    const cruz = a.x * b.y - b.x * a.y;
    area += cruz;
    cx += (a.x + b.x) * cruz;
    cy += (a.y + b.y) * cruz;
  });
  const media = {
    x: pontos.reduce((soma, p) => soma + p.x, 0) / pontos.length,
    y: pontos.reduce((soma, p) => soma + p.y, 0) / pontos.length,
  };
  const centro = Math.abs(area) < 1e-12 ? media : { x: cx / (3 * area), y: cy / (3 * area) };
  if (pontoDentro(centro, pontos)) return centro;

  const cortes: number[] = [];
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i++) {
    const a = pontos[i];
    const b = pontos[j];
    if (a.y > centro.y !== b.y > centro.y) {
      cortes.push(((b.x - a.x) * (centro.y - a.y)) / (b.y - a.y) + a.x);
    }
  }
  cortes.sort((p, q) => p - q);
  let melhor: PontoNaPlanta = centro;
  let largura = -1;
  for (let i = 0; i + 1 < cortes.length; i += 2) {
    if (cortes[i + 1] - cortes[i] > largura) {
      largura = cortes[i + 1] - cortes[i];
      melhor = { x: (cortes[i] + cortes[i + 1]) / 2, y: centro.y };
    }
  }
  return melhor;
}

/** A área inteira deslocada, sem sair da imagem. */
export function moverPoligono(
  pontos: PontoNaPlanta[],
  dx: number,
  dy: number,
): PontoNaPlanta[] {
  const xs = pontos.map((p) => p.x);
  const ys = pontos.map((p) => p.y);
  const limiteX = Math.min(Math.max(dx, -Math.min(...xs)), 1 - Math.max(...xs));
  const limiteY = Math.min(Math.max(dy, -Math.min(...ys)), 1 - Math.max(...ys));
  return pontos.map((p) => pontoNaImagem({ x: p.x + limiteX, y: p.y + limiteY }));
}

/** Um canto trocado de lugar, dentro da imagem. */
export function moverCanto(
  pontos: PontoNaPlanta[],
  indice: number,
  novo: PontoNaPlanta,
): PontoNaPlanta[] {
  return pontos.map((ponto, atual) => (atual === indice ? pontoNaImagem(novo) : ponto));
}

/**
 * Tamanho da planta em 100%: inteira no espaço livre, pela largura ou pela
 * altura conforme o formato dela.
 */
export function tamanhoQueCabe(
  espaco: { largura: number; altura: number },
  planta: { largura: number; altura: number },
): { largura: number; altura: number } {
  const escala = Math.min(espaco.largura / planta.largura, espaco.altura / planta.altura);
  return { largura: planta.largura * escala, altura: planta.altura * escala };
}
