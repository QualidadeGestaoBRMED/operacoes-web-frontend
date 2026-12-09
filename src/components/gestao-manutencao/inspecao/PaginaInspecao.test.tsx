import { act, render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import type {
  InspecaoSala,
  RespostaGravada,
  RondaDetalhe,
  SalaDaRonda,
} from "@/types/gestaoManutencao";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { CHAVE_DEMONSTRACAO_VISTA } from "./DemonstracaoDaInspecao";
import { ModoPrestador } from "./ModoPrestador";
import { PaginaInspecao } from "./PaginaInspecao";

const modalDoNaoConforme = vi.hoisted(() => ({ origens: [] as unknown[], soCamera: false }));
vi.mock("@/components/gestao-manutencao/ocorrencias/ModalNovaOcorrencia", () => ({
  ModalNovaOcorrencia: ({ origem, soCamera }: { origem: unknown; soCamera?: boolean }) => {
    if (origem) {
      modalDoNaoConforme.origens.push(origem);
      modalDoNaoConforme.soCamera = Boolean(soCamera);
    }
    return null;
  },
}));
const modalDoConforme = vi.hoisted(() => ({
  alvos: [] as unknown[],
  gravar: null as null | ((gravada: unknown) => void),
}));
vi.mock("./ModalConforme", () => ({
  ModalConforme: ({ alvo, onGravada }: { alvo: unknown; onGravada: (gravada: unknown) => void }) => {
    if (alvo) {
      modalDoConforme.alvos.push(alvo);
      modalDoConforme.gravar = onGravada;
    }
    return null;
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useMediaQuery", () => ({
  QUERY_MOBILE: "(max-width: 767px)",
  useMediaQuery: vi.fn(() => false),
}));
const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  buscarInspecao: vi.fn(),
  responderItem: vi.fn(),
  finalizarInspecao: vi.fn(),
  enviarFotoInicio: vi.fn(),
  buscarRonda: vi.fn(),
  iniciarInspecao: vi.fn(),
}));

import {
  buscarInspecao,
  buscarRonda,
  iniciarInspecao,
  enviarFotoInicio,
  finalizarInspecao,
  responderItem,
} from "@/lib/gestaoManutencao";

function inspecao(dados: Partial<InspecaoSala> = {}): InspecaoSala {
  return {
    id: 7,
    ronda: {
      id: 3,
      origem: "programada",
      situacao: "em_andamento",
      data_prevista: "2026-11-17",
      responsavel: { tipo: "usuario", id: 9, nome: "Paulo" },
    },
    sala: { id: 5, nome: "Consultório 1", unidade: 1, unidade_nome: "Niterói", tipo_sala_nome: "Consultório" },
    situacao: "em_inspecao",
    origem: "qr_code",
    liberada_por: null,
    justificativa_liberacao: "",
    inicio: "2026-11-17T11:00:00Z",
    fim: null,
    duracao_segundos: null,
    duracao_suspeita: null,
    foto_inicio: null,
    falta_foto_inicio: false,
    controles: {},
    modo: "execucao",
    itens_sem_resposta: 2,
    equipamentos: [
      {
        id: 20,
        tipo_equipamento_nome: "Ar-condicionado",
        categoria: "infraestrutura",
        identificacao: "PAT-1",
        itens: [
          { id: 100, descricao: "Filtro limpo", criterio_conformidade: "Sem poeira", orientacao_foto: "", resultado: null, observacao: "", fotos: [] },
          { id: 101, descricao: "Sem ruído", criterio_conformidade: "", orientacao_foto: "", resultado: null, observacao: "", fotos: [] },
        ],
      },
    ],
    ocorrencias_abertas: [],
    ...dados,
  };
}

function gravada(item: number, resultado: RespostaGravada["resultado"], faltam: number): RespostaGravada {
  return {
    equipamento: 20,
    item_verificacao: item,
    resultado,
    ocorrencia: null,
    respondida_em: "2026-11-17T11:05:00Z",
    itens_sem_resposta: faltam,
    observacao: "",
    fotos: [],
  };
}

function erroDeRede() {
  return new AxiosError("Network Error", "ERR_NETWORK");
}

function erroDoServidor(status: number, detail: string) {
  return new AxiosError("falha", "ERR_BAD_REQUEST", undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: { detail },
  });
}

function rondaComSalas(): RondaDetalhe {
  const sala = (id: number, nome: string, situacao: SalaDaRonda["situacao"]): SalaDaRonda => ({
    inspecao: null,
    sala: id,
    nome,
    situacao,
    origem: null,
    inicio: null,
    fim: null,
    duracao_suspeita: null,
  });
  return {
    id: 3,
    salas: [
      // A ronda em cache ainda mostra a sala que acabou de fechar em inspeção.
      sala(5, "Consultório 1", "em_inspecao"),
      sala(6, "Recepção", "pendente"),
      sala(7, "Copa", "pendente"),
      sala(8, "Sala de espera", "finalizada"),
    ],
  } as unknown as RondaDetalhe;
}

function renderizar() {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <PaginaInspecao id={7} />
    </SWRConfig>,
  );
}

function grupoDoItem(descricao: string) {
  return screen.getByRole("group", { name: descricao });
}

beforeEach(() => {
  window.localStorage.clear();
  // A demonstração bloqueia a tela: só os testes dela a deixam abrir.
  window.localStorage.setItem(CHAVE_DEMONSTRACAO_VISTA, "1");
  vi.mocked(responderItem).mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("PaginaInspecao", () => {
  it("demonstração: aparece na primeira inspeção do aparelho, anda pelos passos e volta pelo Como responder", async () => {
    window.localStorage.removeItem(CHAVE_DEMONSTRACAO_VISTA);
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    const { unmount } = renderizar();
    const user = userEvent.setup();

    const demonstracao = await screen.findByRole("dialog", { name: "Como responder" });
    expect(within(demonstracao).getByText(/Verde: está certo/)).toBeInTheDocument();
    // Bloqueia a tela por trás: nenhum botão de resposta fica acessível.
    expect(screen.queryByRole("button", { name: "Conforme" })).not.toBeInTheDocument();
    await user.click(within(demonstracao).getByRole("button", { name: "Próximo" }));
    expect(within(demonstracao).getByText(/Abre o registro: o que está errado e a foto/)).toBeInTheDocument();
    await user.click(within(demonstracao).getByRole("button", { name: "Próximo" }));
    await user.click(within(demonstracao).getByRole("button", { name: "Entendi" }));
    expect(screen.queryByRole("dialog", { name: "Como responder" })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(CHAVE_DEMONSTRACAO_VISTA)).toBe("1");

    // Já vista neste aparelho: não abre sozinha, só pelo botão.
    unmount();
    renderizar();
    await screen.findByRole("heading", { name: "Consultório 1" });
    expect(screen.queryByRole("dialog", { name: "Como responder" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Como responder" }));
    const deNovo = screen.getByRole("dialog", { name: "Como responder" });
    // O foco vai para o balão e, ao fechar, volta ao Como responder.
    expect(within(deNovo).getByRole("button", { name: "Próximo" })).toHaveFocus();
    await user.click(within(deNovo).getByRole("button", { name: "Pular a demonstração" }));
    expect(screen.getByRole("button", { name: "Como responder" })).toHaveFocus();
  });

  it("cada item tem só Conforme e Não conforme, sem o Não se aplica", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    renderizar();
    await screen.findByRole("heading", { name: "Consultório 1" });
    const botoes = within(grupoDoItem("Filtro limpo")).getAllByRole("button");
    expect(botoes.map((botao) => botao.textContent)).toEqual(["Conforme", "Não conforme"]);
    expect(screen.queryByRole("button", { name: "Não se aplica" })).not.toBeInTheDocument();
  });

  it("resposta antiga Não se aplica na execução: nenhum botão apagado e o item conta como respondido (análise de falhas)", async () => {
    const comAntiga = inspecao();
    comAntiga.equipamentos[0].itens[0].resultado = "nao_se_aplica";
    vi.mocked(buscarInspecao).mockResolvedValue({ ...comAntiga, itens_sem_resposta: 1 });
    renderizar();
    await screen.findByRole("heading", { name: "Consultório 1" });
    for (const botao of within(grupoDoItem("Filtro limpo")).getAllByRole("button")) {
      expect(botao).toHaveAttribute("aria-pressed", "false");
      expect(botao).not.toHaveClass("opacity-60");
    }
    expect(screen.getByRole("status")).toHaveTextContent("Falta 1 item.");
  });

  it("resposta ainda a caminho do servidor já conta na tela: sem item pendente, sem Ir para o próximo (análise de falhas)", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    // O servidor não responde: as respostas ficam só neste aparelho.
    vi.mocked(responderItem).mockReturnValue(new Promise(() => {}));
    renderizar();
    const user = userEvent.setup();
    await screen.findByRole("heading", { name: "Consultório 1" });

    await user.click(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Não conforme" }));
    expect(screen.getByRole("status")).toHaveTextContent("Falta 1 item.");
    await user.click(within(grupoDoItem("Sem ruído")).getByRole("button", { name: "Não conforme" }));
    expect(screen.queryByText(/Falta/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ir para o próximo/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Finalizar/ })).not.toBeInTheDocument();
  });

  it("demonstração: o X pula e marca como vista", async () => {
    window.localStorage.removeItem(CHAVE_DEMONSTRACAO_VISTA);
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    renderizar();
    const user = userEvent.setup();
    const demonstracao = await screen.findByRole("dialog", { name: "Como responder" });
    await user.click(within(demonstracao).getByRole("button", { name: "Pular a demonstração" }));
    expect(screen.queryByRole("dialog", { name: "Como responder" })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(CHAVE_DEMONSTRACAO_VISTA)).toBe("1");
  });

  it("demonstração espera a foto de início", async () => {
    window.localStorage.removeItem(CHAVE_DEMONSTRACAO_VISTA);
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao({ falta_foto_inicio: true }));
    renderizar();
    await screen.findByRole("heading", { name: "Consultório 1" });
    expect(screen.queryByRole("dialog", { name: "Como responder" })).not.toBeInTheDocument();
  });

  it("barra do rodapé: um trecho por item, marca dos pendentes e o botão que leva ao próximo", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    vi.mocked(responderItem).mockResolvedValue(gravada(100, "nao_conforme", 1));
    const rolar = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = rolar;
    onTestFinished(() => {
      Element.prototype.scrollIntoView = original;
    });
    renderizar();
    const user = userEvent.setup();

    await screen.findByRole("heading", { name: "Consultório 1" });
    expect(screen.getAllByTestId("trecho-da-barra")).toHaveLength(2);
    expect(screen.getAllByTestId("item-sem-resposta")).toHaveLength(2);

    await user.click(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Não conforme" }));
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Falta 1 item."));
    expect(screen.getAllByTestId("item-sem-resposta")).toHaveLength(1);
    expect(screen.getAllByTestId("trecho-da-barra")[0]).toHaveClass("bg-red-600");

    await user.click(screen.getByRole("button", { name: /Ir para o próximo/ }));
    expect(rolar).toHaveBeenCalledTimes(1);
    const pendente = rolar.mock.contexts[0] as HTMLElement;
    expect(pendente).toHaveAttribute("data-sem-resposta");
    expect(pendente).toHaveClass("ring-amber-400");
    // Cantos arredondados só no destaque: no item parado, a linha entre os
    // itens sairia curvada (STC-1210).
    expect(pendente).toHaveClass("rounded-md");
    expect(grupoDoItem("Filtro limpo").closest("li")).not.toHaveClass("rounded-md");
  });

  it("execução: equipamentos por categoria, resposta a cada toque e contagem", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    vi.mocked(responderItem).mockResolvedValue(gravada(100, "nao_conforme", 1));
    renderizar();
    const user = userEvent.setup();

    expect(await screen.findByRole("heading", { name: "Consultório 1" })).toBeInTheDocument();
    expect(screen.getByText(/Infraestrutura/)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Faltam 2 itens.");

    await user.click(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Não conforme" }));
    expect(responderItem).toHaveBeenCalledWith(7, {
      equipamento: 20,
      item_verificacao: 100,
      resultado: "nao_conforme",
    });
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Falta 1 item."));
    expect(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Não conforme" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("Conforme abre o pedido da foto, sem gravar no toque; gravado, mostra a foto e a observação (STC-1226)", async () => {
    modalDoConforme.alvos = [];
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    renderizar();
    const user = userEvent.setup();
    await screen.findByRole("heading", { name: "Consultório 1" });

    await user.click(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Conforme" }));
    expect(responderItem).not.toHaveBeenCalled();
    expect(modalDoConforme.alvos.at(-1)).toEqual({
      inspecaoSala: 7,
      equipamento: { id: 20, nome: "Ar-condicionado" },
      item: { id: 100, nome: "Filtro limpo" },
      fotosAtuais: [],
      observacaoAtual: "",
    });
    // Sem a foto enviada, o item continua faltando.
    expect(screen.getByRole("status")).toHaveTextContent("Faltam 2 itens.");

    act(() =>
      modalDoConforme.gravar?.({
        ...gravada(100, "conforme", 1),
        observacao: "Maca levada para conserto",
        fotos: ["https://r2/foto.jpg"],
      }),
    );
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Falta 1 item."));
    expect(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Conforme" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("img", { name: "Foto do item Conforme: Filtro limpo" })).toHaveAttribute(
      "src",
      "https://r2/foto.jpg",
    );
    expect(screen.getByText("Maca levada para conserto")).toBeInTheDocument();

    // Tocar de novo reabre com o que já foi enviado.
    await user.click(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Conforme" }));
    expect(modalDoConforme.alvos.at(-1)).toEqual(
      expect.objectContaining({
        fotosAtuais: ["https://r2/foto.jpg"],
        observacaoAtual: "Maca levada para conserto",
      }),
    );
  });

  it("Conforme gravado tira da fila o Não conforme guardado no aparelho (STC-1226)", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    vi.mocked(responderItem).mockRejectedValue(erroDeRede());
    renderizar();
    const user = userEvent.setup();
    await screen.findByRole("heading", { name: "Consultório 1" });

    await user.click(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Não conforme" }));
    await waitFor(() =>
      expect(window.localStorage.getItem("atlas.manutencao.respostas.7")).toContain('"nao_conforme"'),
    );
    await user.click(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Conforme" }));
    act(() => modalDoConforme.gravar?.(gravada(100, "conforme", 1)));
    await waitFor(() => expect(window.localStorage.getItem("atlas.manutencao.respostas.7")).toBeNull());
  });

  it("Não conforme ainda indo quando o Conforme grava: a falha de rede depois não o devolve à fila (análise de falhas)", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    let falhar: (erro: unknown) => void = () => {};
    vi.mocked(responderItem).mockReturnValue(new Promise((_, rejeitar) => (falhar = rejeitar)));
    renderizar();
    const user = userEvent.setup();
    await screen.findByRole("heading", { name: "Consultório 1" });

    await user.click(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Não conforme" }));
    await user.click(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Conforme" }));
    act(() => modalDoConforme.gravar?.(gravada(100, "conforme", 1)));
    await act(async () => falhar(erroDeRede()));

    expect(window.localStorage.getItem("atlas.manutencao.respostas.7")).toBeNull();
    expect(screen.queryByText(/aguardando a conexão/)).not.toBeInTheDocument();
    expect(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Conforme" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("sem conexão, a resposta fica guardada no aparelho e é reenviada quando a conexão volta", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    vi.mocked(responderItem).mockRejectedValueOnce(erroDeRede());
    renderizar();
    const user = userEvent.setup();

    await user.click(
      within(await screen.findByRole("group", { name: "Sem ruído" })).getByRole("button", {
        name: "Não conforme",
      }),
    );
    expect(await screen.findByText(/Sem conexão: guardada neste aparelho/)).toBeInTheDocument();
    expect(screen.getByText("1 resposta aguardando a conexão.")).toBeInTheDocument();
    // A resposta continua marcada na tela e guardada no aparelho.
    expect(within(grupoDoItem("Sem ruído")).getByRole("button", { name: "Não conforme" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(JSON.parse(window.localStorage.getItem("atlas.manutencao.respostas.7")!)).toEqual({
      "20-101": { equipamento: 20, item_verificacao: 101, resultado: "nao_conforme" },
    });

    // A conexão volta: o reenvio grava, e a busca que o SWR faz ao voltar
    // a conexão já traz a resposta do servidor.
    vi.mocked(responderItem).mockResolvedValue(gravada(101, "nao_conforme", 1));
    const comResposta = inspecao({ itens_sem_resposta: 1 });
    comResposta.equipamentos[0].itens[1].resultado = "nao_conforme";
    vi.mocked(buscarInspecao).mockResolvedValue(comResposta);
    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Falta 1 item."));
    expect(screen.queryByText(/aguardando a conexão/)).not.toBeInTheDocument();
    expect(window.localStorage.getItem("atlas.manutencao.respostas.7")).toBeNull();
  });

  it("resposta guardada de uma visita anterior é enviada ao abrir a inspeção", async () => {
    window.localStorage.setItem(
      "atlas.manutencao.respostas.7",
      JSON.stringify({ "20-100": { equipamento: 20, item_verificacao: 100, resultado: "conforme" } }),
    );
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    vi.mocked(responderItem).mockResolvedValue(gravada(100, "conforme", 1));
    renderizar();
    await vi.waitFor(() =>
      expect(responderItem).toHaveBeenCalledWith(7, {
        equipamento: 20,
        item_verificacao: 100,
        resultado: "conforme",
      }),
    );
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Falta 1 item."));
  });

  it("recusa do servidor não fica na fila: mostra o motivo", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    vi.mocked(responderItem).mockRejectedValue(erroDoServidor(400, "A sala não está Em inspeção."));
    renderizar();
    const user = userEvent.setup();
    await user.click(
      within(await screen.findByRole("group", { name: "Filtro limpo" })).getByRole("button", {
        name: "Não conforme",
      }),
    );
    expect(await screen.findByText(/Não foi salva: A sala não está Em inspeção\./)).toBeInTheDocument();
    expect(window.localStorage.getItem("atlas.manutencao.respostas.7")).toBeNull();
  });

  it("com QR Code também para finalizar, tudo respondido pede a leitura da porta (STC-1241)", async () => {
    window.localStorage.setItem(CHAVE_DEMONSTRACAO_VISTA, "1");
    const respondida = (dados: Partial<InspecaoSala> = {}) =>
      inspecao({
        itens_sem_resposta: 0,
        controles: { qr_para_finalizar: true },
        equipamentos: [
          {
            ...inspecao().equipamentos[0],
            itens: inspecao().equipamentos[0].itens.map((item) => ({
              ...item,
              resultado: "conforme",
            })),
          },
        ],
        ...dados,
      });
    vi.mocked(buscarInspecao).mockResolvedValue(respondida());
    const { unmount } = renderizar();
    expect(
      await screen.findByText("Tudo respondido. Leia o QR Code da porta para finalizar a sala."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Finalizar inspeção da sala" })).not.toBeInTheDocument();
    unmount();

    // Sala liberada sem QR Code: segue pelo botão.
    vi.mocked(buscarInspecao).mockResolvedValue(respondida({ origem: "liberada_sem_qr" }));
    renderizar();
    expect(
      await screen.findByRole("button", { name: "Finalizar inspeção da sala" }),
    ).toBeInTheDocument();
  });

  it("com tudo respondido, finaliza pelo botão, sem ler o QR Code de novo (STC-1155)", async () => {
    const respondida = inspecao({
      itens_sem_resposta: 0,
      equipamentos: [
        {
          ...inspecao().equipamentos[0],
          itens: inspecao().equipamentos[0].itens.map((item) => ({ ...item, resultado: "conforme" })),
        },
      ],
    });
    vi.mocked(buscarInspecao).mockResolvedValue(respondida);
    const { unmount } = renderizar();
    expect(
      await screen.findByRole("button", { name: "Finalizar inspeção da sala" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Leia o QR Code/)).not.toBeInTheDocument();
    // Troca de resposta a caminho: nada falta, mas ainda não dá para finalizar.
    vi.mocked(responderItem).mockReturnValue(new Promise(() => {}));
    const primeiro = screen.getAllByRole("group")[0];
    await userEvent.setup().click(within(primeiro).getByRole("button", { name: "Não conforme" }));
    expect(screen.getByText("Salvando as respostas…")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Finalizar inspeção da sala" })).not.toBeInTheDocument();
    unmount();
    window.localStorage.clear();
    // A demonstração já vista: sem ela por cima do Finalizar.
    window.localStorage.setItem(CHAVE_DEMONSTRACAO_VISTA, "1");
    vi.mocked(responderItem).mockReset();

    vi.mocked(finalizarInspecao).mockResolvedValue({
      ...respondida,
      situacao: "finalizada",
      modo: "consulta",
      fim: "2026-11-17T11:20:00Z",
      duracao_segundos: 1200,
    });
    vi.mocked(buscarRonda).mockResolvedValue(rondaComSalas());
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Finalizar inspeção da sala" }));
    expect(finalizarInspecao).toHaveBeenCalledWith(7);
    expect(await screen.findByText("Sala finalizada.")).toBeInTheDocument();
    expect(await screen.findByText("Faltam 2 salas nesta ronda")).toBeInTheDocument();
    const faltam = screen.getByRole("region", { name: "Salas que faltam" });
    expect(within(faltam).getByText("Recepção")).toBeInTheDocument();
    expect(within(faltam).getByText("Próxima")).toBeInTheDocument();
    expect(within(faltam).queryByText("Consultório 1")).not.toBeInTheDocument();
    expect(within(faltam).getByText(/leia o QR Code da porta/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver a ronda" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/rondas/3",
    );

    await user.click(screen.getByRole("button", { name: "Rever as respostas" }));
    expect(await screen.findByText(/finalizada às/)).toBeInTheDocument();
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });

  it("a próxima sala liberada sem QR Code começa pelo resumo da sala finalizada", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao({ itens_sem_resposta: 0 }));
    vi.mocked(finalizarInspecao).mockResolvedValue(
      inspecao({ itens_sem_resposta: 0, situacao: "finalizada", modo: "consulta" }),
    );
    const ronda = rondaComSalas();
    ronda.salas[1].origem = "liberada_sem_qr";
    vi.mocked(buscarRonda).mockResolvedValue(ronda);
    vi.mocked(iniciarInspecao).mockResolvedValue(inspecao({ id: 8 }));
    renderizar();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Finalizar inspeção da sala" }));
    await user.click(await screen.findByRole("button", { name: "Iniciar Recepção" }));
    expect(iniciarInspecao).toHaveBeenCalledWith({ ronda: 3, sala: 6 });
    expect(router.push).toHaveBeenCalledWith("/modulos/gestao-manutencao/inspecoes/8");
  });

  it("no celular, a sala finalizada mostra a próxima sala, o progresso e o roteiro (STC-1216)", async () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    onTestFinished(() => void vi.mocked(useMediaQuery).mockReturnValue(false));
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao({ itens_sem_resposta: 0 }));
    vi.mocked(finalizarInspecao).mockResolvedValue(
      inspecao({
        itens_sem_resposta: 0,
        situacao: "finalizada",
        modo: "consulta",
        fim: "2026-11-17T11:20:00Z",
        duracao_segundos: 1200,
      }),
    );
    // A ronda em cache ainda mostra a sala em inspeção, sem fim.
    vi.mocked(buscarRonda).mockResolvedValue(rondaComSalas());
    renderizar();
    await userEvent.setup().click(await screen.findByRole("button", { name: "Finalizar inspeção da sala" }));

    // Duração e hora vêm da inspeção que acabou de fechar.
    const confirmacao = (await screen.findByText("Consultório 1 finalizada")).parentElement!;
    expect(confirmacao).toHaveTextContent(/^Consultório 1 finalizada · 20 min · \d{2}:20$/);
    const proxima = screen.getByRole("region", { name: "Próxima sala" });
    expect(proxima).toHaveTextContent("2. Recepção");
    expect(proxima).toHaveTextContent("Vá até a sala e leia o QR Code da porta para começar.");
    // A sala que acabou de fechar conta como feita, mesmo com o cache atrasado.
    expect(screen.getByText("2 de 4 salas feitas · faltam 2")).toBeInTheDocument();
    const roteiro = screen.getByRole("region", { name: "Roteiro" });
    expect(within(roteiro).getAllByText("Feita")).toHaveLength(2);
    expect(within(roteiro).getAllByRole("listitem")[1]).toHaveAttribute("data-alvo");
    // Sem o quadro vermelho das salas que faltam.
    expect(screen.queryByRole("region", { name: "Salas que faltam" })).not.toBeInTheDocument();
    const ver = screen.getByRole("link", { name: "Ver a ronda" });
    expect(roteiro.compareDocumentPosition(ver) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("no celular, a próxima liberada sem QR Code tem o Iniciar dentro do cartão (STC-1216)", async () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    onTestFinished(() => void vi.mocked(useMediaQuery).mockReturnValue(false));
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao({ itens_sem_resposta: 0 }));
    vi.mocked(finalizarInspecao).mockResolvedValue(
      inspecao({ itens_sem_resposta: 0, situacao: "finalizada", modo: "consulta" }),
    );
    const ronda = rondaComSalas();
    ronda.salas[1].origem = "liberada_sem_qr";
    vi.mocked(buscarRonda).mockResolvedValue(ronda);
    renderizar();
    await userEvent.setup().click(await screen.findByRole("button", { name: "Finalizar inspeção da sala" }));
    const proxima = await screen.findByRole("region", { name: "Próxima sala" });
    expect(proxima).toHaveTextContent("Liberada sem QR Code");
    expect(within(proxima).getByRole("button", { name: "Iniciar Recepção" })).toBeInTheDocument();
  });

  it("com todas as salas feitas, diz que a ronda foi concluída, sem mandar encerrar", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao({ itens_sem_resposta: 0 }));
    vi.mocked(finalizarInspecao).mockResolvedValue(
      inspecao({ itens_sem_resposta: 0, situacao: "finalizada", modo: "consulta" }),
    );
    const ronda = rondaComSalas();
    ronda.salas = ronda.salas.map((sala) => ({ ...sala, situacao: "finalizada" as const }));
    vi.mocked(buscarRonda).mockResolvedValue(ronda);
    renderizar();
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Finalizar inspeção da sala" }));
    // A última sala fecha a ronda (STC-1258).
    expect(await screen.findByText(/Ronda concluída/)).toBeInTheDocument();
    expect(screen.getByText("Todas as salas foram feitas.")).toBeInTheDocument();
    expect(screen.queryByText(/Encerre a ronda/)).not.toBeInTheDocument();
  });

  it("equipamentos iguais sem identificação aparecem numerados, como na aba Salas", async () => {
    const semPatrimonio = (id: number) => ({
      id,
      tipo_equipamento_nome: "Ar-condicionado",
      categoria: "infraestrutura" as const,
      identificacao: "",
      itens: [{ id: 100, descricao: "Filtro limpo", criterio_conformidade: "", orientacao_foto: "", resultado: null, observacao: "", fotos: [] }],
    });
    vi.mocked(buscarInspecao).mockResolvedValue(
      inspecao({ equipamentos: [semPatrimonio(21), semPatrimonio(22)] }),
    );
    renderizar();
    expect(await screen.findByRole("heading", { name: "Ar-condicionado 1" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ar-condicionado 2" })).toBeInTheDocument();
  });

  it("consulta: o resultado de cada item e a ocorrência aberta do equipamento, sem responder", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(
      inspecao({
        modo: "consulta",
        situacao: "finalizada",
        equipamentos: [
          {
            ...inspecao().equipamentos[0],
            itens: [
              { id: 100, descricao: "Filtro limpo", criterio_conformidade: "", orientacao_foto: "", resultado: "nao_conforme", observacao: "", fotos: [] },
            ],
          },
        ],
        ocorrencias_abertas: [
          {
            id: 1,
            descricao: "Filtro entupido",
            status: "aberta",
            equipamento: 20,
            item_verificacao: 100,
            aberta_em: "2026-11-16T10:00:00Z",
          },
        ],
      }),
    );
    renderizar();
    expect(await screen.findByText("Ocorrência aberta: Filtro entupido")).toBeInTheDocument();
    expect(screen.getByText("Não conforme")).toBeInTheDocument();
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    expect(screen.queryByText(/Faltam/)).not.toBeInTheDocument();
  });

  it("com a foto de início obrigatória, as respostas esperam a foto", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(
      inspecao({ falta_foto_inicio: true, controles: { foto_inicio_obrigatoria: true } }),
    );
    vi.mocked(enviarFotoInicio).mockResolvedValue(inspecao());
    renderizar();
    const user = userEvent.setup();
    expect(await screen.findByRole("heading", { name: "Foto de início" })).toBeInTheDocument();
    expect(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Conforme" })).toBeDisabled();

    // Câmera ou galeria; o campo é o de fotografia do módulo.
    expect(screen.getByRole("button", { name: "Escolher da galeria" })).toBeInTheDocument();
    const foto = new File(["x"], "sala.jpg", { type: "image/jpeg" });
    await user.upload(screen.getByLabelText("Foto de início da sala: tirar foto"), foto);
    // Sem como redesenhar a imagem (jsdom), segue a original; a redução tem teste próprio.
    await vi.waitFor(() => expect(enviarFotoInicio).toHaveBeenCalledWith(7, foto));
    await vi.waitFor(() =>
      expect(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Conforme" })).toBeEnabled(),
    );
    expect(screen.queryByRole("heading", { name: "Foto de início" })).not.toBeInTheDocument();
  });

  it("a foto de início enviada aparece na inspeção e abre inteira", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(
      inspecao({ foto_inicio: "https://arquivos.exemplo/foto-inicio/7.jpg" }),
    );
    renderizar();
    const link = await screen.findByRole("link", { name: /Foto de início.*Ver a foto inteira/ });
    expect(link).toHaveAttribute("href", "https://arquivos.exemplo/foto-inicio/7.jpg");
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("consulta da sala em andamento: quem faz, há quanto tempo, quanto já foi respondido", async () => {
    vi.useFakeTimers({ now: new Date("2026-11-17T14:05:00Z"), toFake: ["Date"] });
    try {
      vi.mocked(buscarInspecao).mockResolvedValue(
        inspecao({ modo: "consulta", inicio: "2026-11-17T11:00:00Z", itens_sem_resposta: 1 }),
      );
      renderizar();
      expect(await screen.findByText(/Iniciada às 08:00 por Paulo · em inspeção há 3 h 05 min/)).toBeInTheDocument();
      expect(screen.getByText("1 de 2 itens respondidos")).toBeInTheDocument();
      expect(screen.getByText("Consulta: a inspeção é respondida pelo responsável, no celular.")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("o responsável, respondendo, não vê o aviso de consulta", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    renderizar();
    await screen.findByRole("heading", { name: "Consultório 1" });
    expect(screen.queryByText(/Consulta: a inspeção/)).not.toBeInTheDocument();
    expect(screen.getByText(/por Paulo/)).toBeInTheDocument();
  });

  it("foto de início com Fotos só pela câmera: sem a galeria; envio recusado avisa e deixa tirar de novo", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(
      inspecao({ falta_foto_inicio: true, controles: { foto_inicio_obrigatoria: true, fotos_so_camera: true } }),
    );
    vi.mocked(enviarFotoInicio).mockReset();
    vi.mocked(enviarFotoInicio).mockRejectedValueOnce(
      erroDoServidor(400, "Envie uma foto em JPG ou PNG."),
    );
    renderizar();
    const user = userEvent.setup();
    expect(await screen.findByRole("heading", { name: "Foto de início" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Escolher da galeria" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Foto de início da sala: escolher da galeria")).not.toBeInTheDocument();

    await user.upload(
      screen.getByLabelText("Foto de início da sala: tirar foto"),
      new File(["x"], "sala.jpg", { type: "image/jpeg" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("A foto não foi enviada: Envie uma foto em JPG ou PNG.");
    expect(screen.getByRole("button", { name: "Tirar foto" })).toBeEnabled();
  });
});

describe("PaginaInspecao — Não conforme abre a ocorrência (STC-1043)", () => {
  it("grava a resposta e pede o registro do problema com o item já preenchido", async () => {
    modalDoNaoConforme.origens.length = 0;
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    vi.mocked(responderItem).mockResolvedValue(gravada(101, "nao_conforme", 1));
    renderizar();

    await userEvent.setup().click(
      within(await screen.findByRole("group", { name: "Sem ruído" })).getByRole("button", {
        name: "Não conforme",
      }),
    );

    expect(responderItem).toHaveBeenCalled();
    expect(modalDoNaoConforme.origens.at(-1)).toMatchObject({
      tipo: "ronda",
      inspecaoSala: 7,
      equipamento: { id: 20 },
      item: { id: 101, nome: "Sem ruído" },
    });
  });

  function comNaoConforme(dados: Partial<InspecaoSala> = {}) {
    const base = inspecao();
    return inspecao({
      equipamentos: [
        {
          ...base.equipamentos[0],
          itens: base.equipamentos[0].itens.map((item) =>
            item.id === 101 ? { ...item, resultado: "nao_conforme" } : item,
          ),
        },
      ],
      ...dados,
    });
  }

  it("Não conforme sem ocorrência (modal fechado): o botão reabre o registro", async () => {
    modalDoNaoConforme.origens.length = 0;
    vi.mocked(buscarInspecao).mockResolvedValue(comNaoConforme());
    renderizar();

    await userEvent.setup().click(
      await screen.findByRole("button", { name: "Registrar o problema" }),
    );

    expect(modalDoNaoConforme.origens.at(-1)).toMatchObject({
      tipo: "ronda",
      item: { id: 101 },
    });
  });

  it("com Fotos só pela câmera, o registro do Não conforme abre sem a galeria", async () => {
    modalDoNaoConforme.origens.length = 0;
    vi.mocked(buscarInspecao).mockResolvedValue(
      comNaoConforme({ controles: { fotos_so_camera: true } }),
    );
    renderizar();

    await userEvent.setup().click(
      await screen.findByRole("button", { name: "Registrar o problema" }),
    );

    expect(modalDoNaoConforme.soCamera).toBe(true);
  });

  it("o item que já abriu ocorrência não mostra o botão", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(
      comNaoConforme({
        ocorrencias_abertas: [
          {
            id: 55,
            descricao: "Barulho forte",
            status: "aberta",
            equipamento: 20,
            item_verificacao: 101,
            aberta_em: "2026-11-17T11:10:00Z",
          },
        ],
      }),
    );
    renderizar();

    expect(await screen.findByText("Ocorrência aberta: Barulho forte")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registrar o problema" })).not.toBeInTheDocument();
  });

  it("em consulta, Nova ocorrência abre fora de rota com a unidade e a sala da inspeção", async () => {
    modalDoNaoConforme.origens.length = 0;
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao({ modo: "consulta" }));
    renderizar();

    await userEvent.setup().click(await screen.findByRole("button", { name: "Nova ocorrência" }));

    expect(modalDoNaoConforme.origens.at(-1)).toEqual({
      tipo: "avulsa",
      unidades: [{ id: 1, nome: "Niterói" }],
      sala: 5,
    });
  });

  it("em execução, sem o botão de ocorrência fora de rota", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    renderizar();

    await screen.findByRole("group", { name: "Sem ruído" });
    expect(screen.queryByRole("button", { name: "Nova ocorrência" })).not.toBeInTheDocument();
  });
});

describe("PaginaInspecao na sessão do prestador (STC-1045)", () => {
  it("sem o link para a ronda nem a Nova ocorrência fora de rota", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao({ modo: "consulta" }));
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <ModoPrestador>
          <PaginaInspecao id={7} />
        </ModoPrestador>
      </SWRConfig>,
    );
    expect(await screen.findByText(/^Ronda de /)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Ronda de/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nova ocorrência" })).not.toBeInTheDocument();
  });
});
