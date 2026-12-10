import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Ronda } from "@/types/gestaoManutencao";
import { CartoesRondasProfissional } from "./CartoesRondasProfissional";

const HOJE = "2026-12-10";
let rondasDaSemana: Ronda[] = [];

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/hooks/useMediaQuery", () => ({
  QUERY_MOBILE: "(max-width: 767px)",
  useMediaQuery: vi.fn(() => true),
}));
vi.mock("@/hooks/useGestaoManutencao", () => ({
  useHojeDasRondas: () => HOJE,
  // A semana (a partir de hoje) e as realizadas (antes de hoje).
  useRondas: ({ data_de }: { data_de: string }) => ({
    rondas: data_de === HOJE ? rondasDaSemana : [],
    carregandoPrimeiraVez: false,
    mensagemErro: null,
    recarregar: vi.fn(),
  }),
  useUnidadesManutencao: () => ({
    unidades: [],
    carregandoPrimeiraVez: false,
    mensagemErro: null,
    recarregar: vi.fn(),
  }),
}));
vi.mock("../ocorrencias/ModalNovaOcorrencia", () => ({ ModalNovaOcorrencia: () => null }));
vi.mock("./ModalEncerrarRonda", () => ({ ModalEncerrarRonda: () => null }));

import { useMediaQuery } from "@/hooks/useMediaQuery";

function ronda(id: number, dados: Partial<Ronda> = {}): Ronda {
  return {
    id,
    unidade: 1,
    unidade_nome: `Unidade ${id}`,
    origem: "programada",
    situacao: "prevista",
    data_prevista: HOJE,
    data_prevista_original: null,
    remarcada: false,
    responsavel: { tipo: "usuario", id: 9, nome: "Paulo" },
    inicio: null,
    fim: null,
    salas_total: null,
    salas_finalizadas: null,
    salas_duracao_suspeita: null,
    ocorrencias_abertas: 0,
    ocorrencias_aguardando_validacao: 0,
    pode_gerir: false,
    validada_por: null,
    validada_em: null,
    itens_divergentes: 0,
    ...dados,
  } as Ronda;
}

function cartaoDe(nome: string) {
  return screen.getByRole("link", { name: nome }).closest("li")!;
}

describe("CartoesRondasProfissional: Ler QR Code (STC-1217)", () => {
  beforeEach(() => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
  });

  it("no celular, só a ronda prevista de hoje oferece Ler QR Code", () => {
    rondasDaSemana = [
      ronda(1),
      ronda(2, { data_prevista: "2026-12-11" }),
      ronda(3, { situacao: "em_andamento", salas_total: 3, salas_finalizadas: 1 }),
    ];
    render(<CartoesRondasProfissional />);

    expect(within(cartaoDe("Unidade 1")).getByRole("button", { name: "Ler QR Code" })).toBeInTheDocument();
    expect(within(cartaoDe("Unidade 2")).queryByRole("button", { name: "Ler QR Code" })).toBeNull();
    expect(within(cartaoDe("Unidade 3")).queryByRole("button", { name: "Ler QR Code" })).toBeNull();
  });

  it("no computador, fica só o aviso, sem o botão", () => {
    vi.mocked(useMediaQuery).mockReturnValue(false);
    rondasDaSemana = [ronda(1)];
    render(<CartoesRondasProfissional />);

    expect(screen.getByText("Para começar, leia o QR Code de qualquer sala.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ler QR Code" })).toBeNull();
  });
});
