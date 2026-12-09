import { afterEach, describe, expect, it, vi } from "vitest";
import type { PerfilManutencao, Ronda, UnidadeManutencao } from "@/types/gestaoManutencao";
import {
  andarRepetido,
  iguaisSemIdentificacao,
  nomesDosEquipamentos,
  situacaoNaInspecao,
  hojeDasRondas,
  nomeSugeridoDoAndar,
  problemaNoArquivoDaPlanta,
  horarioDaRonda,
  marcarSalaNaPlanta,
  motivosSemRondas,
  ordenarUnidades,
  podeEncerrar,
  podeRemarcar,
  situacaoAoEncerrar,
  somarDias,
  proximasDatasDaSemana,
  rotuloCurtoDaData,
  textoDaFrequencia,
} from "./gestaoManutencao";
import api from "./api";

vi.mock("./api", () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));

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
    responsavel_valido: null,
    tem_sala_ativa: true,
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

describe("Regras da ronda na tela (STC-1035)", () => {
  function ronda(dados: Partial<Ronda>): Ronda {
    return {
      id: 1,
      unidade: 1,
      unidade_nome: "Niterói",
      origem: "programada",
      situacao: "prevista",
      data_prevista: "2026-11-16",
      data_prevista_original: null,
      remarcada: false,
      responsavel: { tipo: "usuario", id: 7, nome: "Carlos" },
      inicio: null,
      fim: null,
      salas_total: null,
      salas_finalizadas: null,
      salas_duracao_suspeita: null,
      ocorrencias_abertas: 0,
      ocorrencias_aguardando_validacao: 0,
      validada_por: null,
      validada_em: null,
      itens_divergentes: 0,
      pode_validar: false,
      pode_gerir: false,
      ...dados,
    };
  }

  it("remarca só quem gere, e só Prevista ou Não realizada", () => {
    expect(podeRemarcar(ronda({ pode_gerir: true }))).toBe(true);
    expect(podeRemarcar(ronda({ pode_gerir: true, situacao: "nao_realizada" }))).toBe(true);
    expect(podeRemarcar(ronda({ pode_gerir: true, situacao: "em_andamento" }))).toBe(false);
    expect(podeRemarcar(ronda({ pode_gerir: false }))).toBe(false);
  });

  it("encerra o responsável ou quem gere, só Em andamento", () => {
    const emAndamento = ronda({ situacao: "em_andamento" });
    expect(podeEncerrar(emAndamento, 7)).toBe(true);
    expect(podeEncerrar(emAndamento, 8)).toBe(false);
    expect(podeEncerrar({ ...emAndamento, pode_gerir: true }, 8)).toBe(true);
    expect(podeEncerrar(ronda({ pode_gerir: true }), 7)).toBe(false);
    // Prestador com o mesmo id do usuário não é o usuário.
    expect(
      podeEncerrar({ ...emAndamento, responsavel: { tipo: "prestador", id: 7, nome: "X" } }, 7),
    ).toBe(false);
  });

  it("como a ronda fica ao encerrar, como a API", () => {
    expect(situacaoAoEncerrar([{ situacao: "pendente" }])).toBe("nao_realizada");
    expect(situacaoAoEncerrar([])).toBe("nao_realizada");
    expect(situacaoAoEncerrar([{ situacao: "finalizada" }])).toBe("realizada");
    expect(situacaoAoEncerrar([{ situacao: "em_inspecao" }, { situacao: "pendente" }])).toBe(
      "realizada_parcialmente",
    );
    expect(situacaoAoEncerrar([{ situacao: "finalizada" }, { situacao: "pendente" }])).toBe(
      "realizada_parcialmente",
    );
  });

  it("soma dias sem passar pelo fuso, virando o mês", () => {
    expect(somarDias("2026-11-28", 7)).toBe("2026-12-05");
    expect(somarDias("2026-11-03", -7)).toBe("2026-10-27");
  });
});

describe("Hoje das rondas (análise de falhas da STC-1035)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("é a data de São Paulo, como a API, e não a do relógio do navegador", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    // 23h30 de 13/11 em São Paulo já é 14/11 em UTC.
    vi.setSystemTime(new Date("2026-11-14T02:30:00Z"));
    expect(hojeDasRondas()).toBe("2026-11-13");
    // 00h10 de 14/11 em São Paulo.
    vi.setSystemTime(new Date("2026-11-14T03:10:00Z"));
    expect(hojeDasRondas()).toBe("2026-11-14");
  });
});

describe("Horário da ronda", () => {
  it("em andamento diz desde quando; encerrada com sala feita, de que horas a que horas", () => {
    expect(
      horarioDaRonda({ situacao: "em_andamento", inicio: "2026-11-13T11:12:00Z", fim: null }),
    ).toBe("desde 08:12");
    expect(
      horarioDaRonda({
        situacao: "realizada",
        inicio: "2026-11-13T11:12:00Z",
        fim: "2026-11-13T12:40:00Z",
      }),
    ).toBe("08:12 às 09:40");
  });

  it("sem início, ou Não realizada, não mostra horário", () => {
    expect(horarioDaRonda({ situacao: "prevista", inicio: null, fim: null })).toBeNull();
    expect(
      horarioDaRonda({
        situacao: "nao_realizada",
        inicio: "2026-11-13T11:12:00Z",
        fim: "2026-11-13T11:12:00Z",
      }),
    ).toBeNull();
  });
});

describe("Por que a unidade não recebe rondas (STC-1089)", () => {
  it("só em unidade ativa com perfil ativo", () => {
    const comPerfil = { perfil: perfil({}), responsavel_valido: false, tem_sala_ativa: false };
    expect(motivosSemRondas(unidade(1, "A", comPerfil))).toEqual({
      semResponsavel: true,
      semSalaAtiva: true,
    });
    expect(motivosSemRondas(unidade(1, "A", { ...comPerfil, ativa: false }))).toEqual({
      semResponsavel: false,
      semSalaAtiva: false,
    });
    expect(
      motivosSemRondas(unidade(1, "A", { ...comPerfil, perfil: perfil({ ativo: false }) })),
    ).toEqual({ semResponsavel: false, semSalaAtiva: false });
    // Sem perfil, "Sem perfil" é o que a tela mostra.
    expect(motivosSemRondas(unidade(1, "A", { tem_sala_ativa: false }))).toEqual({
      semResponsavel: false,
      semSalaAtiva: false,
    });
  });

  it("responsável válido e sala ativa: recebe rondas", () => {
    expect(
      motivosSemRondas(
        unidade(1, "A", { perfil: perfil({}), responsavel_valido: true, tem_sala_ativa: true }),
      ),
    ).toEqual({ semResponsavel: false, semSalaAtiva: false });
  });
});

describe("Planta da unidade (STC-1098)", () => {
  it("nome sugerido do andar", () => {
    expect(nomeSugeridoDoAndar([])).toBe("Térreo");
    expect(nomeSugeridoDoAndar([{ nome: "Térreo" }])).toBe("1º andar");
    expect(nomeSugeridoDoAndar([{ nome: "Térreo" }, { nome: "2º andar" }])).toBe("3º andar");
  });

  it("arquivo da planta conferido na escolha: formato, AutoCAD e 35 MB", () => {
    expect(problemaNoArquivoDaPlanta({ name: "planta.PDF", size: 1000 })).toBeNull();
    expect(problemaNoArquivoDaPlanta({ name: "planta.jpeg", size: 1000 })).toBeNull();
    expect(problemaNoArquivoDaPlanta({ name: "planta.webp", size: 1000 })).toBe(
      "Envie a planta em PDF, PNG ou JPG.",
    );
    expect(problemaNoArquivoDaPlanta({ name: "planta.dwg", size: 1000 })).toMatch(/AutoCAD/);
    expect(problemaNoArquivoDaPlanta({ name: "planta", size: 1000 })).not.toBeNull();
    expect(problemaNoArquivoDaPlanta({ name: "planta.pdf", size: 36 * 1024 * 1024 })).toBe(
      "Arquivo maior que o limite de 35 MB.",
    );
  });

  it("andar repetido como o backend compara", () => {
    const plantas = [{ nome: "Térreo" }];
    expect(andarRepetido(" térreo ", plantas)).toBe(true);
    expect(andarRepetido("1º andar", plantas)).toBe(false);
    expect(andarRepetido("  ", plantas)).toBe(false);
  });
});

describe("Situação do equipamento na última inspeção", () => {
  const item = (resultado: "conforme" | "nao_conforme" | "nao_se_aplica" | null) => ({
    id: Math.random(),
    descricao: "Item",
    criterio_conformidade: "",
    orientacao_foto: "",
    resultado,
    observacao: "",
    fotos: [] as string[],
  });
  const inspecao = {
    equipamentos: [
      { id: 1, tipo_equipamento_nome: "Ar", categoria: "infraestrutura" as const, identificacao: "", itens: [item("conforme"), item("nao_conforme")] },
      { id: 2, tipo_equipamento_nome: "Maca", categoria: "mobiliario" as const, identificacao: "", itens: [item("nao_se_aplica")] },
      // Incluído depois, sem nenhuma resposta (análise de falhas da STC-1118).
      { id: 3, tipo_equipamento_nome: "Ar", categoria: "infraestrutura" as const, identificacao: "", itens: [item(null), item(null)] },
    ],
  };

  it("Não conforme com algum item Não conforme; Conforme com tudo respondido sem ele", () => {
    expect(situacaoNaInspecao(inspecao, 1)).toBe("nao_conforme");
    expect(situacaoNaInspecao(inspecao, 2)).toBe("conforme");
  });

  it("sem nenhuma resposta ou fora da inspeção, Não inspecionado (nunca Conforme)", () => {
    expect(situacaoNaInspecao(inspecao, 3)).toBe("nao_inspecionado");
    expect(situacaoNaInspecao(inspecao, 99)).toBe("nao_inspecionado");
  });
});

describe("Nome do equipamento na tela", () => {
  const ar = (id: number, identificacao = "") => ({ id, tipo_equipamento_nome: "Ar-condicionado", identificacao });
  const maca = { id: 9, tipo_equipamento_nome: "Maca", identificacao: "" };

  it("iguais sem identificação ganham número na ordem; com identificação ou sozinho, o nome do tipo", () => {
    const nomes = nomesDosEquipamentos([ar(1), ar(2, "AC-07"), ar(3), maca]);
    expect([...nomes.values()]).toEqual(["Ar-condicionado 1", "Ar-condicionado", "Ar-condicionado 2", "Maca"]);
    expect(nomesDosEquipamentos([ar(1), ar(2, "AC-07")]).get(1)).toBe("Ar-condicionado");
  });

  it("aviso: só os tipos com mais de um sem identificação", () => {
    expect(iguaisSemIdentificacao([ar(1), ar(2), ar(3, "AC-07"), maca])).toEqual([
      { nome: "Ar-condicionado", quantidade: 2 },
    ]);
    expect(iguaisSemIdentificacao([ar(1), ar(2, " AC-07 ")])).toEqual([]);
  });
});

describe("marcarSalaNaPlanta (STC-1140)", () => {
  it("manda a planta e o ponto tocado e devolve a sala da resposta", async () => {
    const sala = { id: 3, nome: "Copa", planta: 10, situacao: "conforme" };
    vi.mocked(api.post).mockResolvedValue({ data: sala });
    await expect(marcarSalaNaPlanta(3, 10, { x: 0.25, y: 0.4 })).resolves.toBe(sala);
    expect(api.post).toHaveBeenCalledWith(expect.stringMatching(/\/3\/marcar-na-planta\/$/), {
      planta: 10,
      x: 0.25,
      y: 0.4,
    });
  });
});
