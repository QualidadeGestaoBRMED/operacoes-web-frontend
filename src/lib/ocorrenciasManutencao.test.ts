import { describe, expect, it } from "vitest";
import type { Ocorrencia, RondaDaOcorrencia } from "@/types/gestaoManutencao";
import { agruparPorRonda, ordenarGrupos, pendenciasDaRonda } from "./ocorrenciasManutencao";

function ronda(id: number, dados: Partial<RondaDaOcorrencia> = {}): RondaDaOcorrencia {
  return {
    id,
    data_prevista: "2026-11-24",
    responsavel: "Paulo",
    ocorrencias: { total: 3, abertas: 2, aguardando_validacao: 1 },
    ...dados,
  };
}

function ocorrencia(id: number, dados: Partial<Ocorrencia> = {}): Ocorrencia {
  return {
    id,
    unidade: { id: 1, nome: "Niterói" },
    sala: null,
    equipamento: null,
    item_verificacao: null,
    inspecao_sala: null,
    origem: "avulsa",
    descricao: `Problema ${id}`,
    classificacao_tratativa: "correcao_imediata",
    prioridade: null,
    status: "aberta",
    responsavel: null,
    aberta_por: "Ana",
    aberta_em: "2026-11-20T10:00:00-03:00",
    prazo_previsto: null,
    constatacoes_vinculadas: 0,
    ronda: null,
    prazo_do_card: null,
    ...dados,
  };
}

describe("agrupar por ronda (STC-1161)", () => {
  it("junta as da mesma ronda numa entrada, na ordem em que chegam; fora da ronda, uma por ocorrência", () => {
    const grupos = agruparPorRonda([
      ocorrencia(1, { origem: "ronda", ronda: ronda(7), prazo_do_card: "2026-12-01" }),
      ocorrencia(2),
      ocorrencia(3, { origem: "ronda", ronda: ronda(7), prazo_do_card: "2026-12-01" }),
    ]);
    expect(grupos.map((grupo) => grupo.chave)).toEqual(["ronda-7", "ocorrencia-2"]);
    const primeiro = grupos[0];
    expect(primeiro.tipo === "ronda" && primeiro.ocorrencias.map((o) => o.id)).toEqual([1, 3]);
    expect(primeiro.prazo).toBe("2026-12-01");
  });

  it("em aberto sem as que só esperam validação", () => {
    expect(pendenciasDaRonda(ronda(1))).toEqual({ total: 3, emAberto: 1, faltaValidar: 1 });
  });

  it("sem ordenação, a mais recente primeiro; pela situação, quem tem mais em aberto", () => {
    const grupos = agruparPorRonda([
      ocorrencia(1, {
        origem: "ronda",
        ronda: ronda(7, { data_prevista: "2026-11-10", ocorrencias: { total: 4, abertas: 4, aguardando_validacao: 0 } }),
      }),
      ocorrencia(2, { aberta_em: "2026-11-22T09:00:00-03:00", status: "concluida" }),
      ocorrencia(3, { origem: "ronda", ronda: ronda(8, { data_prevista: "2026-11-15" }) }),
    ]);
    expect(ordenarGrupos(grupos, null).map((grupo) => grupo.chave)).toEqual([
      "ocorrencia-2",
      "ronda-8",
      "ronda-7",
    ]);
    expect(
      ordenarGrupos(grupos, { campo: "situacao", direcao: "desc" }).map((grupo) => grupo.chave),
    ).toEqual(["ronda-7", "ronda-8", "ocorrencia-2"]);
  });
});
