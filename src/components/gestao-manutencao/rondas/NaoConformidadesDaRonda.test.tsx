import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Ocorrencia, OcorrenciaDetalhe } from "@/types/gestaoManutencao";
import { NaoConformidadesDaRonda } from "./NaoConformidadesDaRonda";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/gestao-manutencao/CampoFotografia", () => ({ CampoFotografia: () => null }));
vi.mock("@/lib/ocorrenciasManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/ocorrenciasManutencao")>()),
  listarOcorrencias: vi.fn(),
  buscarOcorrencia: vi.fn(),
  concluirOcorrencia: vi.fn(),
}));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  buscarParametrosManutencao: vi.fn(async () => ({ foto_conclusao_obrigatoria: false })),
}));

import {
  buscarOcorrencia,
  concluirOcorrencia,
  listarOcorrencias,
} from "@/lib/ocorrenciasManutencao";

function ocorrencia(id: number, dados: Partial<Ocorrencia> = {}): Ocorrencia {
  return {
    id,
    unidade: { id: 1, nome: "Niterói" },
    sala: { id: 5, nome: "Consultório 1" },
    equipamento: null,
    item_verificacao: null,
    inspecao_sala: 70,
    descricao: `Problema ${id}`,
    status: "aberta",
    ...dados,
  } as Ocorrencia;
}

function renderizar(podeGerir = false) {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <NaoConformidadesDaRonda rondaId={3} podeGerir={podeGerir} />
    </SWRConfig>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("NaoConformidadesDaRonda (STC-1155)", () => {
  it("as pendentes vêm primeiro, em vermelho, com Concluir; as outras sem", async () => {
    vi.mocked(listarOcorrencias).mockResolvedValue([
      ocorrencia(1, { status: "concluida", descricao: "Lâmpada trocada" }),
      ocorrencia(2, { status: "aguardando_validacao", descricao: "Tomada solta" }),
      ocorrencia(3, { status: "em_execucao", descricao: "Ar pingando" }),
    ]);
    renderizar();

    const itens = await screen.findAllByRole("listitem");
    expect(listarOcorrencias).toHaveBeenCalledWith({ ronda: 3 });
    expect(itens.map((item) => within(item).getByText(/Lâmpada|Tomada|Ar pingando/).textContent)).toEqual([
      "Ar pingando",
      "Tomada solta",
      "Lâmpada trocada",
    ]);
    expect(screen.getByRole("heading", { name: /Não conformidades\s*1 em aberto/ })).toBeInTheDocument();
    expect(within(itens[0]).getByRole("button", { name: "Concluir" })).toBeInTheDocument();
    // No celular, o pendente em texto, sem a barra lateral (STC-1277).
    expect(within(itens[0]).getByText("Pendente com o técnico")).toBeInTheDocument();
    expect(itens[0].className).not.toMatch(/(^|\s)border-l-4/);
    expect(within(itens[1]).queryByText("Pendente com o técnico")).not.toBeInTheDocument();
    expect(within(itens[1]).queryByRole("button", { name: "Concluir" })).not.toBeInTheDocument();
    expect(within(itens[1]).getByText(/Esperando a validação/)).toBeInTheDocument();
    expect(within(itens[2]).queryByRole("button", { name: "Concluir" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Abrir em Ocorrências" })).not.toBeInTheDocument();
  });

  it("Concluir abre o serviço feito e envia", async () => {
    vi.mocked(listarOcorrencias).mockResolvedValue([ocorrencia(3, { descricao: "Ar pingando" })]);
    vi.mocked(buscarOcorrencia).mockResolvedValue({
      ...ocorrencia(3, { descricao: "Ar pingando" }),
      evidencias: [],
      pode_concluir: true,
    } as unknown as OcorrenciaDetalhe);
    vi.mocked(concluirOcorrencia).mockResolvedValue({} as OcorrenciaDetalhe);
    const usuario = userEvent.setup();
    renderizar();

    await usuario.click(await screen.findByRole("button", { name: "Concluir" }));
    const modal = await screen.findByRole("dialog");
    await usuario.type(await within(modal).findByLabelText("O que foi feito?"), "Troquei a bandeja");
    await usuario.click(within(modal).getByRole("button", { name: "Concluir" }));

    expect(concluirOcorrencia).toHaveBeenCalledWith(3, "Troquei a bandeja", []);
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("sem permissão para concluir, explica em vez do formulário", async () => {
    vi.mocked(listarOcorrencias).mockResolvedValue([ocorrencia(3)]);
    vi.mocked(buscarOcorrencia).mockResolvedValue({
      ...ocorrencia(3),
      evidencias: [],
      pode_concluir: false,
    } as unknown as OcorrenciaDetalhe);
    const usuario = userEvent.setup();
    renderizar();
    await usuario.click(await screen.findByRole("button", { name: "Concluir" }));
    expect(await screen.findByText(/não pode ser concluída agora/)).toBeInTheDocument();
  });

  it("sem não conformidade, diz isso; quem gere tem o atalho para Ocorrências", async () => {
    vi.mocked(listarOcorrencias).mockResolvedValue([]);
    renderizar(true);
    expect(await screen.findByText("Nenhuma não conformidade nesta ronda.")).toBeInTheDocument();

    vi.mocked(listarOcorrencias).mockResolvedValue([ocorrencia(1)]);
    renderizar(true);
    expect(await screen.findByRole("link", { name: "Abrir em Ocorrências" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/ocorrencias?ronda=3",
    );
  });
});
