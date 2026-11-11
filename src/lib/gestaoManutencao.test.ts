import { describe, expect, it } from "vitest";
import type { PerfilManutencao, UnidadeManutencao } from "@/types/gestaoManutencao";
import {
  ordenarUnidades,
  proximasDatasDaSemana,
  rotuloCurtoDaData,
  textoDaFrequencia,
} from "./gestaoManutencao";

function perfil(dados: Partial<PerfilManutencao>): PerfilManutencao {
  return {
    modelo_atendimento: "fixo",
    responsavel_usuario: 1,
    responsavel_prestador: null,
    tipo_frequencia: "dias_semana",
    dias_semana: [0],
    intervalo_dias: null,
    ativo: true,
    ...dados,
  };
}

function unidade(id: number, nome: string, dados: Partial<UnidadeManutencao> = {}): UnidadeManutencao {
  return {
    id,
    nome,
    codigo: nome.slice(0, 3).toUpperCase(),
    ativa: true,
    perfil: null,
    responsavel: null,
    ultima_ronda: null,
    proxima_ronda: null,
    ocorrencias_abertas: 0,
    salas_duracao_suspeita: null,
    pode_gerir: false,
    ...dados,
  };
}

describe("textoDaFrequencia", () => {
  it("dias da semana em ordem, com 'e' antes do último", () => {
    expect(textoDaFrequencia(perfil({ dias_semana: [4, 0, 2] }))).toBe("Seg, Qua e Sex");
    expect(textoDaFrequencia(perfil({ dias_semana: [3] }))).toBe("Qui");
  });

  it("os sete dias e o intervalo de um dia são todos os dias", () => {
    expect(textoDaFrequencia(perfil({ dias_semana: [0, 1, 2, 3, 4, 5, 6] }))).toBe("Todos os dias");
    expect(
      textoDaFrequencia(perfil({ tipo_frequencia: "intervalo", dias_semana: null, intervalo_dias: 1 })),
    ).toBe("Todos os dias");
  });

  it("intervalo de N dias", () => {
    expect(
      textoDaFrequencia(perfil({ tipo_frequencia: "intervalo", dias_semana: null, intervalo_dias: 3 })),
    ).toBe("A cada 3 dias");
  });
});

describe("ordenarUnidades", () => {
  const semPerfil = unidade(1, "Angra");
  const duasPorSemana = unidade(2, "Barra", { perfil: perfil({ dias_semana: [0, 3] }) });
  const aCadaTresDias = unidade(3, "Centro", {
    perfil: perfil({ tipo_frequencia: "intervalo", dias_semana: null, intervalo_dias: 3 }),
  });

  it("frequência pelas rondas por semana, sem perfil no fim nas duas direções", () => {
    const lista = [semPerfil, duasPorSemana, aCadaTresDias];
    expect(ordenarUnidades(lista, { campo: "frequencia", direcao: "asc" }).map((u) => u.id)).toEqual([
      2, 3, 1,
    ]);
    expect(ordenarUnidades(lista, { campo: "frequencia", direcao: "desc" }).map((u) => u.id)).toEqual([
      3, 2, 1,
    ]);
  });

  it("sem ordenação escolhida, a ordem da API", () => {
    const lista = [aCadaTresDias, semPerfil];
    expect(ordenarUnidades(lista, null)).toBe(lista);
  });
});

describe("próximas rondas", () => {
  it("a partir de hoje, inclusive, nos dias escolhidos (0 = segunda)", () => {
    // 11/11/2026 é quarta-feira.
    expect(proximasDatasDaSemana([0, 2], "2026-11-11", 3)).toEqual([
      "2026-11-11",
      "2026-11-16",
      "2026-11-18",
    ]);
    expect(proximasDatasDaSemana([], "2026-11-11")).toEqual([]);
  });

  it("vira o mês e o ano", () => {
    expect(proximasDatasDaSemana([3], "2026-12-30", 2)).toEqual(["2026-12-31", "2027-01-07"]);
  });

  it("rótulo curto com o dia da semana", () => {
    expect(rotuloCurtoDaData("2026-11-16")).toBe("seg 16/11");
    expect(rotuloCurtoDaData("2026-11-15")).toBe("dom 15/11");
  });
});
