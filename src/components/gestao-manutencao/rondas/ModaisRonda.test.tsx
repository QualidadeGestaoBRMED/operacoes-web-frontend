import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig, unstable_serialize } from "swr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  Ronda,
  RondaDetalhe,
  SalaDaRonda,
  UnidadeManutencao,
  UnidadeManutencaoDetalhe,
} from "@/types/gestaoManutencao";
import { ModalEncerrarRonda } from "./ModalEncerrarRonda";
import { ModalNovaRonda } from "./ModalNovaRonda";
import { ModalRemarcarRonda } from "./ModalRemarcarRonda";
import { ModalRondaSurpresa } from "./ModalRondaSurpresa";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  buscarUnidadeManutencao: vi.fn(),
  buscarRonda: vi.fn(),
  listarRondasDoDia: vi.fn(),
  criarRonda: vi.fn(),
  criarRondaSurpresa: vi.fn(),
  remarcarRonda: vi.fn(),
  encerrarRonda: vi.fn(),
}));

import { toast } from "sonner";
import {
  buscarRonda,
  buscarUnidadeManutencao,
  criarRonda,
  criarRondaSurpresa,
  listarRondasDoDia,
  encerrarRonda,
  remarcarRonda,
} from "@/lib/gestaoManutencao";

const PERFIL = {
  modelo_atendimento: "fixo" as const,
  responsavel_usuario: 7,
  responsavel_prestador: null,
  tipo_frequencia: "dias_semana" as const,
  dias_semana: [0],
  intervalo_dias: null,
  ativo: true,
};

function unidade(id: number, nome: string, dados: Partial<UnidadeManutencao> = {}): UnidadeManutencao {
  return {
    id,
    nome,
    codigo: "X",
    ativa: true,
    perfil: PERFIL,
    responsavel: { id: 7, nome: "Carlos Souza" },
    ultima_ronda: null,
    proxima_ronda: null,
    ocorrencias_abertas: 0,
    salas_duracao_suspeita: null,
    pode_gerir: true,
    pode_fazer_surpresa: true,
    pode_cuidar_da_planta: true,
    responsavel_valido: null,
    tem_sala_ativa: true,
    ...dados,
  };
}

function detalheDaUnidade(id: number): UnidadeManutencaoDetalhe {
  return {
    ...unidade(id, "Niterói"),
    opcoes_de_responsavel: {
      usuarios: [
        { id: 7, nome: "Carlos Souza" },
        { id: 8, nome: "Paulo Lima" },
      ],
      prestadores: [{ id: 3, nome: "Refrigeração Rio" }],
    },
  };
}

function ronda(dados: Partial<Ronda> = {}): Ronda {
  return {
    id: 10,
    unidade: 1,
    unidade_nome: "Niterói",
    origem: "programada",
    situacao: "prevista",
    data_prevista: "2026-11-16",
    data_prevista_original: null,
    remarcada: false,
    responsavel: { tipo: "usuario", id: 7, nome: "Carlos Souza" },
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
    pode_gerir: true,
    ...dados,
  };
}

function detalhe(base: Ronda, salas: SalaDaRonda[] = []): RondaDetalhe {
  return { ...base, salas, historico: [], card: null };
}

function sala(id: number, nome: string, situacao: SalaDaRonda["situacao"]): SalaDaRonda {
  return {
    inspecao: null,
    sala: id,
    nome,
    situacao,
    origem: null,
    inicio: null,
    fim: null,
    duracao_suspeita: null,
  };
}

function comSWR(elemento: React.ReactNode) {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>{elemento}</SWRConfig>,
  );
}

async function escolher(user: ReturnType<typeof userEvent.setup>, campo: string, opcao: string) {
  await user.click(screen.getByRole("combobox", { name: campo }));
  await user.click(await screen.findByRole("option", { name: opcao }));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 13, 10, 0));
  vi.mocked(buscarUnidadeManutencao).mockImplementation(async (id) => detalheDaUnidade(id));
  vi.mocked(criarRonda).mockReset();
  vi.mocked(criarRondaSurpresa).mockReset();
  push.mockReset();
  vi.mocked(listarRondasDoDia).mockReset();
  vi.mocked(listarRondasDoDia).mockResolvedValue([]);
  vi.mocked(toast.success).mockReset();
  vi.mocked(remarcarRonda).mockReset();
  vi.mocked(encerrarRonda).mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Nova ronda", () => {
  it("com uma unidade só, ela e o responsável do perfil já vêm escolhidos", async () => {
    comSWR(
      <ModalNovaRonda aberto onFechar={vi.fn()} unidades={[unidade(1, "Niterói")]} unidadeInicial={null} />,
    );
    expect(screen.getByRole("combobox", { name: "Unidade" })).toHaveTextContent("Niterói");
    expect(await screen.findByRole("combobox", { name: "Responsável" })).toHaveTextContent(
      "Carlos Souza",
    );
    expect(screen.getByRole("button", { name: "Criar ronda" })).toBeEnabled();
  });

  it("unidade sem sala ativa avisa que a ronda ficaria Não realizada, sem bloquear (STC-1089)", async () => {
    comSWR(
      <ModalNovaRonda
        aberto
        onFechar={vi.fn()}
        unidades={[unidade(1, "Niterói", { tem_sala_ativa: false })]}
        unidadeInicial={1}
      />,
    );
    expect(
      await screen.findByText(
        "Niterói não tem sala ativa: a ronda não teria sala para inspecionar e ficaria Não realizada no fim do dia.",
      ),
    ).toBeInTheDocument();
    await screen.findByRole("combobox", { name: "Responsável" });
    expect(screen.getByRole("button", { name: "Criar ronda" })).toBeEnabled();
  });

  it("sem unidade escolhida, o responsável aparece desligado", () => {
    comSWR(
      <ModalNovaRonda
        aberto
        onFechar={vi.fn()}
        unidades={[unidade(1, "Niterói"), unidade(2, "Macaé")]}
        unidadeInicial={null}
      />,
    );
    const campo = screen.getByRole("combobox", { name: "Responsável" });
    expect(campo).toBeDisabled();
    expect(campo).toHaveTextContent("Escolha a unidade primeiro");
  });

  it("avisa quando a unidade já tem ronda no dia, sem bloquear", async () => {
    vi.mocked(listarRondasDoDia).mockResolvedValue([ronda({ data_prevista: "2026-11-13" })]);
    comSWR(
      <ModalNovaRonda aberto onFechar={vi.fn()} unidades={[unidade(1, "Niterói")]} unidadeInicial={1} />,
    );
    expect(
      await screen.findByText(
        "Niterói já tem ronda neste dia (Prevista, Carlos Souza). Esta será uma ronda a mais.",
      ),
    ).toBeInTheDocument();
    expect(listarRondasDoDia).toHaveBeenCalledWith(1, "2026-11-13");
    expect(screen.getByRole("button", { name: "Criar ronda" })).toBeEnabled();
  });

  it("falha ao conferir as rondas do dia avisa, sem bloquear (code review)", async () => {
    vi.mocked(listarRondasDoDia).mockRejectedValue(new Error("rede"));
    comSWR(
      <ModalNovaRonda aberto onFechar={vi.fn()} unidades={[unidade(1, "Niterói")]} unidadeInicial={1} />,
    );
    expect(
      await screen.findByText("Não foi possível conferir se a unidade já tem ronda neste dia."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Criar ronda" })).toBeEnabled();
  });

  it("ronda criada fora do período ou do filtro: o aviso de sucesso diz isso", async () => {
    vi.mocked(criarRonda).mockResolvedValue(detalhe(ronda({ id: 99 })));
    const estaNaVista = vi.fn(() => false);
    comSWR(
      <ModalNovaRonda
        aberto
        onFechar={vi.fn()}
        unidades={[unidade(1, "Niterói")]}
        unidadeInicial={1}
        estaNaVista={estaNaVista}
      />,
    );
    await screen.findByRole("combobox", { name: "Responsável" });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Criar ronda" }));
    expect(estaNaVista).toHaveBeenCalledWith("2026-11-13", 1, "usuario:7");
    expect(toast.success).toHaveBeenCalledWith(
      "Ronda criada para 13/11/2026, fora do período ou do filtro exibido.",
    );
  });

  it("responsável do perfil que saiu da unidade não vem escolhido (análise de falhas)", async () => {
    const semResponsavelValido = unidade(1, "Niterói", {
      perfil: { ...PERFIL, responsavel_usuario: 50 },
    });
    comSWR(
      <ModalNovaRonda aberto onFechar={vi.fn()} unidades={[semResponsavelValido]} unidadeInicial={1} />,
    );
    const campo = await screen.findByRole("combobox", { name: "Responsável" });
    expect(campo).toHaveTextContent("Escolha o responsável");
    expect(screen.getByRole("button", { name: "Criar ronda" })).toBeDisabled();
  });

  it("abre na unidade do filtro, com hoje e o responsável do perfil, e cria", async () => {
    vi.mocked(criarRonda).mockResolvedValue(detalhe(ronda({ id: 99 })));
    const onFechar = vi.fn();
    comSWR(
      <ModalNovaRonda
        aberto
        onFechar={onFechar}
        unidades={[unidade(1, "Niterói"), unidade(2, "Macaé")]}
        unidadeInicial={1}
      />,
    );
    expect(screen.getByRole("combobox", { name: "Unidade" })).toHaveTextContent("Niterói");
    expect(screen.getByLabelText("Data")).toHaveValue("2026-11-13");
    expect(await screen.findByRole("combobox", { name: "Responsável" })).toHaveTextContent(
      "Carlos Souza",
    );

    const user = userEvent.setup();
    await escolher(user, "Responsável", "Refrigeração Rio");
    await user.click(screen.getByRole("button", { name: "Criar ronda" }));
    expect(criarRonda).toHaveBeenCalledWith({
      unidade: 1,
      data_prevista: "2026-11-13",
      responsavel_prestador: 3,
      responsavel_usuario: null,
    });
    expect(onFechar).toHaveBeenCalled();
  });

  it("data no passado não deixa criar", async () => {
    comSWR(
      <ModalNovaRonda aberto onFechar={vi.fn()} unidades={[unidade(1, "Niterói")]} unidadeInicial={1} />,
    );
    await screen.findByRole("combobox", { name: "Responsável" });
    const user = userEvent.setup();
    const data = screen.getByLabelText("Data");
    await user.clear(data);
    await user.type(data, "2026-11-12");
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha hoje ou uma data futura.");
    expect(screen.getByRole("button", { name: "Criar ronda" })).toBeDisabled();
  });

  it("mostra o erro da API, como a data já ocupada", async () => {
    const { AxiosError } = await import("axios");
    const erro = new AxiosError("400");
    erro.response = {
      status: 400,
      data: { data_prevista: ["Já existe ronda programada para esta unidade nesta data."] },
    } as never;
    vi.mocked(criarRonda).mockRejectedValue(erro);
    comSWR(
      <ModalNovaRonda aberto onFechar={vi.fn()} unidades={[unidade(1, "Niterói")]} unidadeInicial={1} />,
    );
    await screen.findByRole("combobox", { name: "Responsável" });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Criar ronda" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Já existe ronda programada para esta unidade nesta data.",
    );
  });
});

describe("Ronda surpresa (STC-1228)", () => {
  function abrir(onFechar = vi.fn()) {
    comSWR(
      <ModalRondaSurpresa
        aberto
        onFechar={onFechar}
        unidades={[unidade(1, "Niterói"), unidade(2, "Macaé")]}
        unidadeInicial={1}
      />,
    );
    return onFechar;
  }

  it("para hoje, cria e abre a página da ronda", async () => {
    vi.mocked(criarRondaSurpresa).mockResolvedValue(
      detalhe(ronda({ id: 77, origem: "surpresa", data_prevista: "2026-11-13" })),
    );
    const onFechar = abrir();
    expect(screen.getByRole("combobox", { name: "Unidade" })).toHaveTextContent("Niterói");
    expect(screen.getByLabelText("Data")).toHaveValue("2026-11-13");
    await userEvent.setup().click(screen.getByRole("button", { name: "Criar ronda surpresa" }));
    expect(criarRondaSurpresa).toHaveBeenCalledWith(1, "2026-11-13");
    expect(push).toHaveBeenCalledWith("/modulos/gestao-manutencao/rondas/77");
    expect(onFechar).toHaveBeenCalled();
  });

  it("para outro dia, cria e avisa, sem abrir a ronda", async () => {
    vi.mocked(criarRondaSurpresa).mockResolvedValue(
      detalhe(ronda({ id: 78, origem: "surpresa", data_prevista: "2026-11-20" })),
    );
    abrir();
    const user = userEvent.setup();
    const data = screen.getByLabelText("Data");
    await user.clear(data);
    await user.type(data, "2026-11-20");
    await user.click(screen.getByRole("button", { name: "Criar ronda surpresa" }));
    expect(criarRondaSurpresa).toHaveBeenCalledWith(1, "2026-11-20");
    expect(toast.success).toHaveBeenCalledWith("Ronda surpresa marcada para 20/11/2026.");
    expect(push).not.toHaveBeenCalled();
  });

  it("fora do período ou do filtro exibido, o aviso diz isso (análise de falhas)", async () => {
    vi.mocked(criarRondaSurpresa).mockResolvedValue(
      detalhe(ronda({ id: 79, origem: "surpresa", data_prevista: "2026-12-03" })),
    );
    comSWR(
      <ModalRondaSurpresa
        aberto
        onFechar={vi.fn()}
        unidades={[unidade(1, "Niterói")]}
        unidadeInicial={1}
        estaNaVista={(data) => data <= "2026-11-20"}
      />,
    );
    const user = userEvent.setup();
    const data = screen.getByLabelText("Data");
    await user.clear(data);
    await user.type(data, "2026-12-03");
    await user.click(screen.getByRole("button", { name: "Criar ronda surpresa" }));
    expect(toast.success).toHaveBeenCalledWith(
      "Ronda surpresa marcada para 03/12/2026, fora do período ou do filtro exibido.",
    );
  });

  it("não aceita dia antes de hoje nem depois do limite de 30 dias", async () => {
    abrir();
    const user = userEvent.setup();
    const data = screen.getByLabelText("Data");
    expect(data).toHaveAttribute("min", "2026-11-13");
    expect(data).toHaveAttribute("max", "2026-12-13");
    await user.clear(data);
    await user.type(data, "2026-11-12");
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha hoje ou um dia depois.");
    expect(screen.getByRole("button", { name: "Criar ronda surpresa" })).toBeDisabled();
    await user.clear(data);
    await user.type(data, "2026-12-14");
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha um dia até 13/12/2026.");
    expect(screen.getByRole("button", { name: "Criar ronda surpresa" })).toBeDisabled();
  });
});

describe("Remarcar ronda", () => {
  it("surpresa muda só o dia, sem o responsável (STC-1228)", async () => {
    vi.mocked(remarcarRonda).mockResolvedValue(
      detalhe(ronda({ origem: "surpresa", data_prevista: "2026-11-18" })),
    );
    comSWR(<ModalRemarcarRonda ronda={ronda({ origem: "surpresa" })} onFechar={vi.fn()} />);
    expect(screen.getByText(/só o dia muda/)).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Responsável" })).not.toBeInTheDocument();
    expect(screen.getByLabelText("Data")).toHaveAttribute("max", "2026-12-13");
    const user = userEvent.setup();
    const data = screen.getByLabelText("Data");
    await user.clear(data);
    await user.type(data, "2026-11-18");
    await user.click(screen.getByRole("button", { name: "Remarcar" }));
    expect(remarcarRonda).toHaveBeenCalledWith(10, { data_prevista: "2026-11-18" });
  });

  it("Não realizada de hoje pede uma data diferente da atual (análise de falhas)", async () => {
    comSWR(
      <ModalRemarcarRonda
        ronda={ronda({ situacao: "nao_realizada", data_prevista: "2026-11-13" })}
        onFechar={vi.fn()}
      />,
    );
    await screen.findByRole("combobox", { name: "Responsável" });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Nova data"), "2026-11-13");
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha uma data diferente da atual.");
    expect(screen.getByRole("button", { name: "Remarcar" })).toBeDisabled();
  });

  it("manda só o que mudou: a data", async () => {
    vi.mocked(remarcarRonda).mockResolvedValue(detalhe(ronda({ data_prevista: "2026-11-18" })));
    comSWR(<ModalRemarcarRonda ronda={ronda()} onFechar={vi.fn()} />);
    await screen.findByRole("combobox", { name: "Responsável" });
    const user = userEvent.setup();
    expect(screen.getByRole("button", { name: "Remarcar" })).toBeDisabled();
    const data = screen.getByLabelText("Data");
    await user.clear(data);
    await user.type(data, "2026-11-18");
    await user.click(screen.getByRole("button", { name: "Remarcar" }));
    expect(remarcarRonda).toHaveBeenCalledWith(10, { data_prevista: "2026-11-18" });
  });

  it("manda só o que mudou: o responsável", async () => {
    vi.mocked(remarcarRonda).mockResolvedValue(detalhe(ronda()));
    comSWR(<ModalRemarcarRonda ronda={ronda()} onFechar={vi.fn()} />);
    await screen.findByRole("combobox", { name: "Responsável" });
    const user = userEvent.setup();
    await escolher(user, "Responsável", "Paulo Lima");
    await user.click(screen.getByRole("button", { name: "Remarcar" }));
    expect(remarcarRonda).toHaveBeenCalledWith(10, {
      responsavel_usuario: 8,
      responsavel_prestador: null,
    });
  });

  it("Não realizada pede a nova data; só o responsável não basta", async () => {
    comSWR(
      <ModalRemarcarRonda
        ronda={ronda({ situacao: "nao_realizada", data_prevista: "2026-11-10" })}
        onFechar={vi.fn()}
      />,
    );
    await screen.findByRole("combobox", { name: "Responsável" });
    expect(screen.getByLabelText("Nova data")).toHaveValue("");
    expect(screen.getByText(/volta a ser Prevista na nova data/)).toBeInTheDocument();
    const user = userEvent.setup();
    await escolher(user, "Responsável", "Paulo Lima");
    expect(screen.getByRole("button", { name: "Remarcar" })).toBeDisabled();
  });

  it("responsável que saiu da unidade segue na lista como o atual", async () => {
    comSWR(
      <ModalRemarcarRonda
        ronda={ronda({ responsavel: { tipo: "usuario", id: 50, nome: "Joana Antiga" } })}
        onFechar={vi.fn()}
      />,
    );
    expect(await screen.findByRole("combobox", { name: "Responsável" })).toHaveTextContent(
      "Joana Antiga",
    );
  });
});

describe("Encerrar ronda", () => {
  it("ronda que já foi encerrada com a tela aberta avisa e não deixa encerrar (análise de falhas)", async () => {
    const naLista = ronda({ situacao: "em_andamento" });
    vi.mocked(buscarRonda).mockResolvedValue(
      detalhe({ ...naLista, situacao: "realizada_parcialmente" }, [sala(1, "Recepção", "nao_inspecionada")]),
    );
    comSWR(<ModalEncerrarRonda ronda={naLista} onFechar={vi.fn()} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Esta ronda já não está em andamento: agora ela está Realizada parcialmente.",
    );
    expect(screen.getByRole("button", { name: "Encerrar ronda" })).toBeDisabled();
  });

  it("detalhe do cache espera a resposta da API antes de liberar o Encerrar (code review)", async () => {
    const emAndamento = ronda({ situacao: "em_andamento" });
    // A API não responde; o detalhe na tela é o do cache.
    vi.mocked(buscarRonda).mockReset();
    vi.mocked(buscarRonda).mockReturnValue(new Promise(() => {}));
    render(
      <SWRConfig
        value={{
          provider: () => new Map(),
          dedupingInterval: 0,
          fallback: {
            [unstable_serialize(["gestao-manutencao-ronda", 10])]: detalhe(emAndamento, [
              sala(1, "Recepção", "pendente"),
            ]),
          },
        }}
      >
        <ModalEncerrarRonda ronda={emAndamento} onFechar={vi.fn()} />
      </SWRConfig>,
    );
    expect(await screen.findByText(/0 de 1 sala finalizada/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Encerrar ronda" })).toBeDisabled();
  });

  it("recusa da API mostra a mensagem e busca a ronda de novo (análise de falhas)", async () => {
    const { AxiosError } = await import("axios");
    const emAndamento = ronda({ situacao: "em_andamento" });
    vi.mocked(buscarRonda).mockReset();
    vi.mocked(buscarRonda).mockResolvedValue(detalhe(emAndamento, [sala(1, "Recepção", "pendente")]));
    const erro = new AxiosError("400");
    erro.response = { status: 400, data: { situacao: ["A ronda não está Em andamento."] } } as never;
    vi.mocked(encerrarRonda).mockRejectedValue(erro);
    comSWR(<ModalEncerrarRonda ronda={emAndamento} onFechar={vi.fn()} />);
    await screen.findByText(/0 de 1 sala finalizada/);
    const chamadas = vi.mocked(buscarRonda).mock.calls.length;
    const user = userEvent.setup();
    await user.type(screen.getByLabelText(/Por que as salas ficaram para trás/), "Recepção em obra");
    await user.click(screen.getByRole("button", { name: "Encerrar ronda" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("A ronda não está Em andamento.");
    await vi.waitFor(() =>
      expect(vi.mocked(buscarRonda).mock.calls.length).toBeGreaterThan(chamadas),
    );
  });

  it("lista as salas que ficam Não inspecionada e Interrompida e diz como a ronda fica", async () => {
    const emAndamento = ronda({ situacao: "em_andamento", data_prevista: "2026-11-13" });
    vi.mocked(buscarRonda).mockResolvedValue(
      detalhe(emAndamento, [
        sala(1, "Consultório 1", "finalizada"),
        { ...sala(2, "Consultório 2", "em_inspecao"), inicio: "2026-11-13T14:20:00-03:00" },
        sala(3, "Recepção", "pendente"),
      ]),
    );
    vi.mocked(encerrarRonda).mockResolvedValue(
      detalhe({ ...emAndamento, situacao: "realizada_parcialmente" }),
    );
    const onFechar = vi.fn();
    comSWR(<ModalEncerrarRonda ronda={emAndamento} onFechar={onFechar} />);
    const naoInspecionadas = await screen.findByText("Ficam Não inspecionada (1)");
    expect(screen.getByText("Recepção")).toBeInTheDocument();
    // A em inspeção vem primeiro, com o horário de início: é a que o
    // encerramento corta no meio (STC-1210).
    const interrompidas = screen.getByText(/Ficam Interrompida/);
    expect(interrompidas.compareDocumentPosition(naoInspecionadas)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(screen.getByText("Consultório 2 · em inspeção desde 14:20")).toBeInTheDocument();
    expect(screen.getByText(/1 de 3 salas finalizadas/)).toHaveTextContent(
      "A ronda fica Realizada parcialmente.",
    );
    // O aviso em número grande e a barra com uma cor por sala.
    expect(screen.getByText("Faltam 2 salas: 1 em inspeção e 1 não iniciada")).toBeInTheDocument();
    expect(screen.getByText("Se encerrar agora, elas não podem mais ser feitas nesta ronda.")).toBeInTheDocument();
    const trechos = screen.getAllByTestId("trecho-da-barra");
    expect(trechos).toHaveLength(3);
    expect(trechos[0]).toHaveClass("bg-emerald-600");
    expect(trechos[1]).toHaveClass("bg-amber-500");

    // Com sala faltando, só encerra com o motivo (STC-1258); espaços não contam.
    const user = userEvent.setup();
    const confirmar = screen.getByRole("button", { name: "Encerrar ronda" });
    expect(confirmar).toBeDisabled();
    const motivo = screen.getByLabelText(/Por que as salas ficaram para trás/);
    // O leitor de tela anuncia que é obrigatório e por quê.
    expect(motivo).toBeRequired();
    expect(motivo).toHaveAccessibleDescription(
      "Obrigatório para encerrar com sala faltando. Fica no histórico da ronda.",
    );
    await user.type(motivo, "   ");
    expect(confirmar).toBeDisabled();
    await user.clear(motivo);
    await user.type(motivo, "  Recepção trancada ");
    await user.click(confirmar);
    expect(encerrarRonda).toHaveBeenCalledWith(10, "Recepção trancada");
    expect(onFechar).toHaveBeenCalled();
  });

  it("com todas as salas finalizadas, encerra sem pedir motivo", async () => {
    const emAndamento = ronda({ situacao: "em_andamento" });
    vi.mocked(buscarRonda).mockResolvedValue(
      detalhe(emAndamento, [sala(1, "Consultório 1", "finalizada")]),
    );
    vi.mocked(encerrarRonda).mockResolvedValue(detalhe({ ...emAndamento, situacao: "realizada" }));
    comSWR(<ModalEncerrarRonda ronda={emAndamento} onFechar={vi.fn()} />);
    await screen.findByText(/1 de 1 sala finalizada/);
    expect(screen.queryByLabelText(/Por que as salas ficaram para trás/)).not.toBeInTheDocument();

    await userEvent.setup().click(screen.getByRole("button", { name: "Encerrar ronda" }));
    expect(encerrarRonda).toHaveBeenCalledWith(10, "");
  });

  it("sem sala em inspeção, o aviso só diz quantas faltam (STC-1210)", async () => {
    const emAndamento = ronda({ situacao: "em_andamento" });
    vi.mocked(buscarRonda).mockResolvedValue(
      detalhe(emAndamento, [
        sala(1, "Consultório 1", "finalizada"),
        sala(2, "Consultório 2", "pendente"),
        sala(3, "Recepção", "pendente"),
      ]),
    );
    comSWR(<ModalEncerrarRonda ronda={emAndamento} onFechar={vi.fn()} />);
    expect(await screen.findByText("Faltam 2 salas")).toBeInTheDocument();
    expect(screen.queryByText(/Ficam Interrompida/)).not.toBeInTheDocument();
  });

  it("só uma sala em inspeção faltando: Falta 1 sala: 1 em inspeção (STC-1210)", async () => {
    const emAndamento = ronda({ situacao: "em_andamento" });
    vi.mocked(buscarRonda).mockResolvedValue(
      detalhe(emAndamento, [
        sala(1, "Consultório 1", "finalizada"),
        sala(2, "Consultório 2", "em_inspecao"),
      ]),
    );
    comSWR(<ModalEncerrarRonda ronda={emAndamento} onFechar={vi.fn()} />);
    expect(await screen.findByText("Falta 1 sala: 1 em inspeção")).toBeInTheDocument();
    // Sem o início registrado, fica só o nome.
    expect(screen.getByText("Consultório 2")).toBeInTheDocument();
  });

  it("com todas as salas finalizadas, não avisa que falta sala", async () => {
    const emAndamento = ronda({ situacao: "em_andamento" });
    vi.mocked(buscarRonda).mockResolvedValue(
      detalhe(emAndamento, [sala(1, "Consultório 1", "finalizada")]),
    );
    comSWR(<ModalEncerrarRonda ronda={emAndamento} onFechar={vi.fn()} />);
    expect(await screen.findByText(/1 de 1 sala finalizada/)).toBeInTheDocument();
    expect(screen.queryByText(/Falta/)).not.toBeInTheDocument();
  });

  it("sem nenhuma sala começada, avisa que fica Não realizada", async () => {
    const emAndamento = ronda({ situacao: "em_andamento" });
    vi.mocked(buscarRonda).mockResolvedValue(
      detalhe(emAndamento, [sala(1, "Consultório 1", "pendente")]),
    );
    comSWR(<ModalEncerrarRonda ronda={emAndamento} onFechar={vi.fn()} />);
    expect(await screen.findByText(/0 de 1 sala finalizada/)).toHaveTextContent(
      "A ronda fica Não realizada.",
    );
  });
});
