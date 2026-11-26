import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InspecaoSala, RespostaGravada } from "@/types/gestaoManutencao";
import { ModoPrestador } from "./ModoPrestador";
import { PaginaInspecao } from "./PaginaInspecao";

const modalDoNaoConforme = vi.hoisted(() => ({ origens: [] as unknown[] }));
vi.mock("@/components/gestao-manutencao/ocorrencias/ModalNovaOcorrencia", () => ({
  ModalNovaOcorrencia: ({ origem }: { origem: unknown }) => {
    if (origem) modalDoNaoConforme.origens.push(origem);
    return null;
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  buscarInspecao: vi.fn(),
  responderItem: vi.fn(),
  finalizarInspecao: vi.fn(),
  enviarFotoInicio: vi.fn(),
}));

import {
  buscarInspecao,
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
          { id: 100, descricao: "Filtro limpo", criterio_conformidade: "Sem poeira", resultado: null },
          { id: 101, descricao: "Sem ruído", criterio_conformidade: "", resultado: null },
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
  vi.mocked(responderItem).mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("PaginaInspecao", () => {
  it("execução: equipamentos por categoria, resposta a cada toque e contagem", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    vi.mocked(responderItem).mockResolvedValue(gravada(100, "conforme", 1));
    renderizar();
    const user = userEvent.setup();

    expect(await screen.findByRole("heading", { name: "Consultório 1" })).toBeInTheDocument();
    expect(screen.getByText(/Infraestrutura/)).toBeInTheDocument();
    expect(screen.getByText("Faltam 2 itens.")).toBeInTheDocument();

    await user.click(within(grupoDoItem("Filtro limpo")).getByRole("button", { name: "Conforme" }));
    expect(responderItem).toHaveBeenCalledWith(7, {
      equipamento: 20,
      item_verificacao: 100,
      resultado: "conforme",
    });
    expect(await screen.findByText("Falta 1 item.")).toBeInTheDocument();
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
    expect(await screen.findByText("Falta 1 item.")).toBeInTheDocument();
    expect(screen.queryByText(/aguardando a conexão/)).not.toBeInTheDocument();
    expect(window.localStorage.getItem("atlas.manutencao.respostas.7")).toBeNull();
  });

  it("resposta guardada de uma visita anterior é enviada ao abrir a inspeção", async () => {
    window.localStorage.setItem(
      "atlas.manutencao.respostas.7",
      JSON.stringify({ "20-100": { equipamento: 20, item_verificacao: 100, resultado: "nao_se_aplica" } }),
    );
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    vi.mocked(responderItem).mockResolvedValue(gravada(100, "nao_se_aplica", 1));
    renderizar();
    await vi.waitFor(() =>
      expect(responderItem).toHaveBeenCalledWith(7, {
        equipamento: 20,
        item_verificacao: 100,
        resultado: "nao_se_aplica",
      }),
    );
    expect(await screen.findByText("Falta 1 item.")).toBeInTheDocument();
  });

  it("recusa do servidor não fica na fila: mostra o motivo", async () => {
    vi.mocked(buscarInspecao).mockResolvedValue(inspecao());
    vi.mocked(responderItem).mockRejectedValue(erroDoServidor(400, "A sala não está Em inspeção."));
    renderizar();
    const user = userEvent.setup();
    await user.click(
      within(await screen.findByRole("group", { name: "Filtro limpo" })).getByRole("button", {
        name: "Conforme",
      }),
    );
    expect(await screen.findByText(/Não foi salva: A sala não está Em inspeção\./)).toBeInTheDocument();
    expect(window.localStorage.getItem("atlas.manutencao.respostas.7")).toBeNull();
  });

  it("com tudo respondido, pede a leitura do QR Code; a sala liberada finaliza pelo botão", async () => {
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
    expect(await screen.findByText(/Leia o QR Code da sala para finalizar/)).toBeInTheDocument();
    // Troca de resposta a caminho: nada falta, mas ainda não dá para finalizar.
    vi.mocked(responderItem).mockReturnValue(new Promise(() => {}));
    const primeiro = screen.getAllByRole("group")[0];
    await userEvent.setup().click(within(primeiro).getByRole("button", { name: "Não conforme" }));
    expect(screen.getByText("Salvando as respostas…")).toBeInTheDocument();
    expect(screen.queryByText(/Faltam 0/)).not.toBeInTheDocument();
    unmount();
    window.localStorage.clear();
    vi.mocked(responderItem).mockReset();

    vi.mocked(buscarInspecao).mockResolvedValue({
      ...respondida,
      origem: "liberada_sem_qr",
      liberada_por: "Ana",
      justificativa_liberacao: "Etiqueta arrancada",
    });
    vi.mocked(finalizarInspecao).mockResolvedValue({
      ...respondida,
      origem: "liberada_sem_qr",
      situacao: "finalizada",
      modo: "consulta",
      fim: "2026-11-17T11:20:00Z",
      duracao_segundos: 1200,
    });
    renderizar();
    expect(await screen.findByText(/Liberada sem QR Code por Ana: Etiqueta arrancada/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Finalizar inspeção da sala" }));
    expect(finalizarInspecao).toHaveBeenCalledWith(7);
    expect(await screen.findByText(/finalizada às/)).toBeInTheDocument();
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  });

  it("equipamentos iguais sem identificação aparecem numerados, como na aba Salas", async () => {
    const semPatrimonio = (id: number) => ({
      id,
      tipo_equipamento_nome: "Ar-condicionado",
      categoria: "infraestrutura" as const,
      identificacao: "",
      itens: [{ id: 100, descricao: "Filtro limpo", criterio_conformidade: "", resultado: null }],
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
              { id: 100, descricao: "Filtro limpo", criterio_conformidade: "", resultado: "nao_conforme" },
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
