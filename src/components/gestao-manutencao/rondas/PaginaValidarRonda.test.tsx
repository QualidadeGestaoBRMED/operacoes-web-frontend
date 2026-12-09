import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { InspecaoSala, RondaDetalhe, SalaDaRonda } from "@/types/gestaoManutencao";
import { PaginaValidarRonda } from "./PaginaValidarRonda";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  buscarRonda: vi.fn(),
  buscarInspecao: vi.fn(),
  validarRonda: vi.fn(),
}));

import { toast } from "sonner";
import { buscarInspecao, buscarRonda, validarRonda } from "@/lib/gestaoManutencao";

function sala(id: number, nome: string, dados: Partial<SalaDaRonda> = {}): SalaDaRonda {
  return {
    inspecao: null,
    sala: id,
    nome,
    situacao: "finalizada",
    origem: "qr_code",
    inicio: "2026-11-17T11:00:00Z",
    fim: "2026-11-17T11:10:00Z",
    duracao_suspeita: null,
    ...dados,
  };
}

function ronda(dados: Partial<RondaDetalhe> = {}): RondaDetalhe {
  return {
    id: 3,
    unidade: 1,
    unidade_nome: "Niterói",
    origem: "programada",
    situacao: "realizada_parcialmente",
    data_prevista: "2026-11-17",
    data_prevista_original: null,
    remarcada: false,
    responsavel: { tipo: "usuario", id: 9, nome: "Paulo" },
    inicio: "2026-11-17T11:00:00Z",
    fim: "2026-11-17T12:00:00Z",
    salas_total: 2,
    salas_finalizadas: 1,
    salas_duracao_suspeita: null,
    ocorrencias_abertas: 0,
    ocorrencias_aguardando_validacao: 0,
    validada_por: null,
    validada_em: null,
    itens_divergentes: 0,
    pode_validar: true,
    pode_gerir: true,
    historico: [],
    salas: [sala(1, "Recepção", { inspecao: 30 }), sala(2, "Copa", { situacao: "nao_inspecionada" })],
    card: null,
    ...dados,
  };
}

function inspecao(): InspecaoSala {
  return {
    id: 30,
    ronda: {
      id: 3,
      origem: "programada",
      situacao: "realizada_parcialmente",
      data_prevista: "2026-11-17",
      responsavel: { tipo: "usuario", id: 9, nome: "Paulo" },
    },
    sala: { id: 1, nome: "Recepção", unidade: 1, unidade_nome: "Niterói", tipo_sala_nome: "Recepção" },
    situacao: "finalizada",
    origem: "qr_code",
    liberada_por: null,
    justificativa_liberacao: "",
    inicio: "2026-11-17T11:00:00Z",
    fim: "2026-11-17T11:10:00Z",
    duracao_segundos: 600,
    duracao_suspeita: false,
    foto_inicio: null,
    falta_foto_inicio: false,
    controles: {},
    modo: "consulta",
    itens_sem_resposta: 0,
    equipamentos: [
      {
        id: 20,
        tipo_equipamento_nome: "Ar-condicionado",
        categoria: "infraestrutura",
        identificacao: "PAT-1",
        itens: [
          {
            id: 100,
            descricao: "Filtro limpo",
            criterio_conformidade: "",
            orientacao_foto: "",
            resultado: "conforme",
            observacao: "",
            fotos: ["https://r2/filtro.jpg"],
          },
          {
            id: 101,
            descricao: "Sem ruído",
            criterio_conformidade: "",
            orientacao_foto: "",
            resultado: "nao_conforme",
            observacao: "",
            fotos: [],
          },
        ],
      },
    ],
    ocorrencias_abertas: [],
  };
}

function renderizar() {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <PaginaValidarRonda id={3} />
    </SWRConfig>,
  );
}

async function abrirRecepcao() {
  const usuario = userEvent.setup();
  await usuario.click(await screen.findByRole("button", { name: /Recepção/ }));
  await screen.findByText("Filtro limpo");
  return usuario;
}

beforeEach(() => {
  push.mockReset();
  vi.mocked(validarRonda).mockReset();
  vi.mocked(buscarRonda).mockResolvedValue(ronda());
  vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
});

describe("PaginaValidarRonda", () => {
  it("lista só as salas finalizadas e carrega a sala ao abrir", async () => {
    renderizar();
    expect(await screen.findByRole("button", { name: /Recepção/ })).toBeInTheDocument();
    expect(screen.queryByText("Copa")).not.toBeInTheDocument();
    expect(buscarInspecao).not.toHaveBeenCalled();
    await abrirRecepcao();
    expect(buscarInspecao).toHaveBeenCalledWith(30);
    expect(screen.getByRole("img", { name: /Filtro limpo/ })).toHaveAttribute("src", "https://r2/filtro.jpg");
  });

  it("concordar com tudo leva um toque e uma confirmação", async () => {
    vi.mocked(validarRonda).mockResolvedValue(ronda({ pode_validar: false, validada_por: "Carla" }));
    renderizar();
    const usuario = userEvent.setup();
    await usuario.click(await screen.findByRole("button", { name: "Concordar com tudo" }));
    const dialogo = screen.getByRole("dialog");
    expect(dialogo).toHaveTextContent("sem divergência");
    await usuario.click(within(dialogo).getByRole("button", { name: "Validar ronda" }));
    expect(validarRonda).toHaveBeenCalledWith(3, []);
    expect(toast.success).toHaveBeenCalledWith("Ronda validada.");
    expect(push).toHaveBeenCalledWith("/modulos/gestao-manutencao/rondas/3");
  });

  it("o Conforme mostra o critério e a orientação da foto ao lado da foto (STC-1229)", async () => {
    const comOrientacao = inspecao();
    comOrientacao.equipamentos[0].itens = comOrientacao.equipamentos[0].itens.map((item) => ({
      ...item,
      criterio_conformidade: `Critério de ${item.descricao}`,
      orientacao_foto: `Orientação de ${item.descricao}`,
    }));
    vi.mocked(buscarInspecao).mockResolvedValue(comOrientacao);
    renderizar();
    await abrirRecepcao();

    expect(screen.getByText("Critério de Filtro limpo")).toBeInTheDocument();
    expect(screen.getByText("Orientação de Filtro limpo")).toBeInTheDocument();
    // O Não conforme não tem foto para conferir.
    expect(screen.queryByText("Orientação de Sem ruído")).not.toBeInTheDocument();
  });

  it("só o Conforme recebe Discordo, e a divergência sem motivo não é enviada", async () => {
    vi.mocked(validarRonda).mockResolvedValue(ronda({ pode_validar: false }));
    renderizar();
    const usuario = await abrirRecepcao();
    expect(screen.getAllByRole("button", { name: "Discordo" })).toHaveLength(1);
    await usuario.click(screen.getByRole("button", { name: "Discordo" }));

    const enviar = screen.getByRole("button", { name: "Enviar validação · 1 divergência" });
    expect(enviar).toBeDisabled();
    expect(screen.getByText("Escreva o motivo de cada divergência.")).toBeInTheDocument();

    await usuario.type(screen.getByLabelText("Motivo da divergência"), "  Filtro sujo na foto  ");
    expect(enviar).toBeEnabled();
    await usuario.click(enviar);
    await usuario.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Validar ronda" }));
    expect(validarRonda).toHaveBeenCalledWith(3, [
      { inspecao_sala: 30, equipamento: 20, item_verificacao: 100, motivo: "Filtro sujo na foto" },
    ]);
  });

  it("Desfazer tira a divergência", async () => {
    renderizar();
    const usuario = await abrirRecepcao();
    await usuario.click(screen.getByRole("button", { name: "Discordo" }));
    await usuario.click(screen.getByRole("button", { name: "Desfazer" }));
    expect(screen.queryByLabelText("Motivo da divergência")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Concordar com tudo" })).toBeEnabled();
  });

  it("a recusa do servidor aparece no diálogo, sem sair da tela", async () => {
    vi.mocked(validarRonda).mockRejectedValue(new Error("Esta ronda já foi validada."));
    renderizar();
    const usuario = userEvent.setup();
    await usuario.click(await screen.findByRole("button", { name: "Concordar com tudo" }));
    await usuario.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Validar ronda" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("depois do sucesso, o formulário fica até a navegação, sem piscar \"já foi validada\" (code review)", async () => {
    vi.mocked(validarRonda).mockResolvedValue(ronda({ pode_validar: false, validada_por: "Carla" }));
    renderizar();
    const usuario = userEvent.setup();
    await usuario.click(await screen.findByRole("button", { name: "Concordar com tudo" }));
    await usuario.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Validar ronda" }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(screen.queryByText("Esta ronda já foi validada.")).not.toBeInTheDocument();
  });

  it("validada por outra pessoa antes: a recusa recarrega a ronda e o formulário sai", async () => {
    vi.mocked(validarRonda).mockRejectedValue(new Error("Esta ronda já foi validada."));
    renderizar();
    const usuario = userEvent.setup();
    await usuario.click(await screen.findByRole("button", { name: "Concordar com tudo" }));
    vi.mocked(buscarRonda).mockResolvedValue(ronda({ pode_validar: false, validada_por: "Carla" }));
    await usuario.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Validar ronda" }));
    expect(await screen.findByText("Esta ronda já foi validada.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Concordar com tudo" })).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("ronda que não aguarda validação não mostra o formulário", async () => {
    vi.mocked(buscarRonda).mockResolvedValue(ronda({ pode_validar: false, validada_por: "Carla" }));
    renderizar();
    expect(await screen.findByText("Esta ronda já foi validada.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Concordar com tudo" })).not.toBeInTheDocument();
  });
});
