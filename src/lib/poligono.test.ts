import { describe, expect, it } from "vitest";
import {
  areaDoPoligono,
  bordasSeCruzam,
  moverCanto,
  moverPoligono,
  pontoDentro,
  pontoDoRotulo,
  problemaNoContorno,
  retanguloEntrePontos,
  tamanhoQueCabe,
} from "./poligono";

// Sala em L: 6 cantos, com o "buraco" no canto de cima à direita.
const EM_L = [
  { x: 0.1, y: 0.1 },
  { x: 0.3, y: 0.1 },
  { x: 0.3, y: 0.3 },
  { x: 0.5, y: 0.3 },
  { x: 0.5, y: 0.5 },
  { x: 0.1, y: 0.5 },
];

describe("Polígono da sala na planta (STC-1109)", () => {
  it("retângulo arrastado vira 4 cantos, em qualquer direção e preso à imagem", () => {
    expect(retanguloEntrePontos({ x: 0.3, y: 0.3 }, { x: 0.1, y: 0.1 })).toEqual([
      { x: 0.1, y: 0.1 },
      { x: 0.3, y: 0.1 },
      { x: 0.3, y: 0.3 },
      { x: 0.1, y: 0.3 },
    ]);
    expect(retanguloEntrePontos({ x: 0.8, y: -0.2 }, { x: 1.3, y: 0.5 })).toEqual([
      { x: 0.8, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 0.5 },
      { x: 0.8, y: 0.5 },
    ]);
    // Clique sem arraste não é sala.
    expect(retanguloEntrePontos({ x: 0.5, y: 0.5 }, { x: 0.505, y: 0.6 })).toBeNull();
  });

  it("área, bordas cruzadas e o problema do contorno, como o backend", () => {
    expect(areaDoPoligono(EM_L)).toBeCloseTo(0.12);
    expect(problemaNoContorno(EM_L)).toBeNull();
    expect(problemaNoContorno(EM_L.slice(0, 2))).toBe("Marque ao menos 3 cantos.");
    expect(
      problemaNoContorno([
        { x: 0.1, y: 0.1 },
        { x: 0.2, y: 0.2 },
        { x: 0.3, y: 0.3 },
      ]),
    ).toBe("A área da sala não pode ser uma linha.");
    // Laço assimétrico (o simétrico dá área zero): as bordas 0-1 e 2-3 se cruzam.
    const laco = [
      { x: 0.1, y: 0.1 },
      { x: 0.4, y: 0.3 },
      { x: 0.4, y: 0.1 },
      { x: 0.1, y: 0.25 },
    ];
    expect(bordasSeCruzam(laco)).toBe(true);
    expect(problemaNoContorno(laco)).toBe("As bordas da área não podem se cruzar.");
  });

  it("ponto dentro respeita o recorte da sala em L", () => {
    expect(pontoDentro({ x: 0.2, y: 0.2 }, EM_L)).toBe(true);
    expect(pontoDentro({ x: 0.4, y: 0.4 }, EM_L)).toBe(true);
    // O recorte do L: dentro do retângulo envolvente, fora da sala.
    expect(pontoDentro({ x: 0.4, y: 0.2 }, EM_L)).toBe(false);
  });

  it("o nome da sala fica dentro dela, mesmo quando o centro de massa cai fora", () => {
    expect(pontoDentro(pontoDoRotulo(EM_L), EM_L)).toBe(true);
    // Em U, o centro de massa cai no vão do meio.
    const emU = [
      { x: 0.1, y: 0.1 },
      { x: 0.2, y: 0.1 },
      { x: 0.2, y: 0.4 },
      { x: 0.4, y: 0.4 },
      { x: 0.4, y: 0.1 },
      { x: 0.5, y: 0.1 },
      { x: 0.5, y: 0.5 },
      { x: 0.1, y: 0.5 },
    ];
    expect(pontoDentro(pontoDoRotulo(emU), emU)).toBe(true);
  });

  it("mover a área não a deixa sair da imagem; mover um canto mexe só nele", () => {
    const movida = moverPoligono(EM_L, 0.7, -0.05);
    // Para na borda direita: o canto mais à direita (0,5) chega a 1.
    expect(Math.max(...movida.map((p) => p.x))).toBe(1);
    expect(movida[0]).toEqual({ x: 0.6, y: 0.05 });

    const ajustada = moverCanto(EM_L, 2, { x: 0.35, y: 1.2 });
    expect(ajustada[2]).toEqual({ x: 0.35, y: 1 });
    expect(ajustada.filter((_, indice) => indice !== 2)).toEqual(
      EM_L.filter((_, indice) => indice !== 2),
    );
  });

  it("a planta cabe no espaço pela largura ou pela altura, conforme o formato", () => {
    // Mais larga que alta: a largura manda.
    expect(tamanhoQueCabe({ largura: 800, altura: 600 }, { largura: 2000, altura: 1000 })).toEqual({
      largura: 800,
      altura: 400,
    });
    // Mais alta que larga: a altura manda.
    expect(tamanhoQueCabe({ largura: 800, altura: 600 }, { largura: 1000, altura: 2000 })).toEqual({
      largura: 300,
      altura: 600,
    });
  });
});
