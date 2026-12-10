import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { TipoEquipamento, TipoSala } from "@/types/gestaoManutencao";
import { ParametrosManutencaoAdmin } from "./ParametrosManutencaoAdmin";

vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  listarTiposEquipamento: vi.fn(),
  listarTiposSala: vi.fn(),
  criarTipoEquipamento: vi.fn(),
  atualizarTipoEquipamento: vi.fn(),
  criarTipoSala: vi.fn(),
  atualizarTipoSala: vi.fn(),
  buscarParametrosManutencao: vi.fn(),
  salvarParametrosManutencao: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/hooks/useMediaQuery", () => ({ useMediaQuery: vi.fn() }));

import { toast } from "sonner";
import {
  atualizarTipoEquipamento,
  atualizarTipoSala,
  criarTipoEquipamento,
  criarTipoSala,
  listarTiposEquipamento,
  listarTiposSala,
  buscarParametrosManutencao,
  salvarParametrosManutencao,
} from "@/lib/gestaoManutencao";
import { AxiosError, AxiosHeaders } from "axios";
import type { ParametrosManutencao } from "@/types/gestaoManutencao";

const AR: TipoEquipamento = {
  id: 10,
  nome: "Ar-condicionado",
  categoria: "infraestrutura",
  ativo: true,
  itens: [
    { id: 1, descricao: "Liga e resfria", criterio_conformidade: "", orientacao_foto: "", created_at: "" },
    { id: 2, descricao: "Filtro limpo", criterio_conformidade: "Sem poeira", orientacao_foto: "", created_at: "" },
  ],
  itens_alterados_em: "2026-11-10T19:00:00Z",
};
const MACA: TipoEquipamento = {
  id: 11,
  nome: "Maca",
  categoria: "mobiliario",
  ativo: true,
  itens: [],
  itens_alterados_em: null,
};
const BALANCA: TipoEquipamento = {
  id: 12,
  nome: "Balança",
  categoria: "outros",
  ativo: false,
  itens: [],
  itens_alterados_em: null,
};
const CONSULTORIO: TipoSala = {
  id: 1,
  nome: "Consultório",
  ativo: true,
  equipamentos_padrao: [
    { tipo_equipamento: 10, tipo_equipamento_nome: "Ar-condicionado", quantidade_padrao: 2 },
    { tipo_equipamento: 12, tipo_equipamento_nome: "Balança", quantidade_padrao: 1 },
  ],
};

function renderizar() {
  return render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <ParametrosManutencaoAdmin />
    </SWRConfig>,
  );
}

async function abrirTiposDeSala(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("tab", { name: "Tipos de sala" }));
  return screen.findByRole("table", { name: "Tipos de sala" });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useMediaQuery).mockReturnValue(false);
  vi.mocked(listarTiposEquipamento).mockResolvedValue([AR, MACA, BALANCA]);
  vi.mocked(listarTiposSala).mockResolvedValue([CONSULTORIO]);
});

describe("Parâmetros de Manutenção · tipos de equipamento (STC-1032)", () => {
  it("lista os ativos com categoria, quantidade de itens e versão; o filtro mostra os inativos", async () => {
    const user = userEvent.setup();
    renderizar();

    const tabela = await screen.findByRole("table", { name: "Equipamentos e estrutura" });
    const linhaAr = within(tabela).getByRole("row", { name: /Ar-condicionado/ });
    expect(linhaAr).toHaveTextContent("Infraestrutura");
    expect(linhaAr).toHaveTextContent("2 itens");
    expect(linhaAr).toHaveTextContent("10/11/2026");
    expect(within(tabela).getByRole("row", { name: /Maca/ })).toHaveTextContent("Nenhum item");
    expect(within(tabela).queryByText("Balança")).not.toBeInTheDocument();

    await user.click(screen.getAllByRole("combobox", { name: "Status" })[0]);
    await user.click(await screen.findByRole("option", { name: "Inativos" }));

    expect(within(tabela).getByText("Balança")).toBeInTheDocument();
    expect(within(tabela).queryByText("Maca")).not.toBeInTheDocument();
  });

  it("a quantidade de itens abre o checklist com o critério de cada item", async () => {
    const user = userEvent.setup();
    renderizar();

    await user.click(
      await screen.findByRole("button", { name: "O que é verificado em Ar-condicionado" }),
    );

    expect(await screen.findByText("Filtro limpo")).toBeInTheDocument();
    expect(screen.getByText("Sem poeira")).toBeInTheDocument();
  });

  it("cadastra um tipo com os itens de verificação", async () => {
    const user = userEvent.setup();
    vi.mocked(criarTipoEquipamento).mockResolvedValue({ ...MACA, id: 20, nome: "Cadeira" });
    renderizar();

    await user.click(await screen.findByRole("button", { name: /Novo equipamento ou estrutura/ }));
    const dialogo = await screen.findByRole("dialog", { name: "Novo equipamento ou estrutura" });
    // Tipo novo: sem o aviso de versão, que só vale para item já respondido.
    expect(dialogo).not.toHaveTextContent("Alterar um item que já foi respondido");
    expect(dialogo).toHaveTextContent("Nenhum item ainda.");
    await user.type(within(dialogo).getByLabelText(/Nome/), "Cadeira");
    await user.click(within(dialogo).getByRole("combobox", { name: /Categoria/ }));
    await user.click(await screen.findByRole("option", { name: "Mobiliário" }));
    await user.click(within(dialogo).getByRole("button", { name: /Adicionar item/ }));
    await user.type(within(dialogo).getByLabelText("O que verificar no item 1"), "Encosto firme");
    await user.click(
      within(dialogo).getByRole("button", { name: "Incluir critério de conformidade no item 1" }),
    );
    await user.type(within(dialogo).getByLabelText("Critério do item 1"), "Não balança");
    await user.click(within(dialogo).getByRole("button", { name: "Cadastrar tipo" }));

    await waitFor(() =>
      expect(criarTipoEquipamento).toHaveBeenCalledWith({
        nome: "Cadeira",
        categoria: "mobiliario",
        itens: [{ descricao: "Encosto firme", criterio_conformidade: "Não balança", orientacao_foto: "" }],
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("não grava sem nome, categoria ou descrição do item", async () => {
    const user = userEvent.setup();
    renderizar();

    await user.click(await screen.findByRole("button", { name: /Novo equipamento ou estrutura/ }));
    const dialogo = await screen.findByRole("dialog");
    await user.click(within(dialogo).getByRole("button", { name: /Adicionar item/ }));
    await user.click(within(dialogo).getByRole("button", { name: "Cadastrar tipo" }));

    expect(within(dialogo).getByText("Informe o nome.")).toBeInTheDocument();
    expect(within(dialogo).getByText("Escolha a categoria.")).toBeInTheDocument();
    expect(within(dialogo).getByText("Informe o que verificar.")).toBeInTheDocument();
    expect(criarTipoEquipamento).not.toHaveBeenCalled();
  });

  it("edição mostra a versão, mantém o id dos itens e manda só o checklist quando só ele mudou", async () => {
    const user = userEvent.setup();
    vi.mocked(atualizarTipoEquipamento).mockResolvedValue(AR);
    renderizar();

    await user.click(await screen.findByRole("button", { name: "Editar Ar-condicionado" }));
    const dialogo = await screen.findByRole("dialog");
    expect(dialogo).toHaveTextContent("Versão dos itens de 10/11/2026.");
    const salvar = within(dialogo).getByRole("button", { name: "Salvar alterações" });
    expect(salvar).toBeDisabled();

    await user.clear(within(dialogo).getByLabelText("O que verificar no item 1"));
    await user.type(within(dialogo).getByLabelText("O que verificar no item 1"), "Liga, resfria e drena");
    await user.click(within(dialogo).getByRole("button", { name: "Tirar o item 2" }));
    await user.click(salvar);

    await waitFor(() =>
      expect(atualizarTipoEquipamento).toHaveBeenCalledWith(10, {
        itens: [{ id: 1, descricao: "Liga, resfria e drena", criterio_conformidade: "", orientacao_foto: "" }],
      }),
    );
  });

  it("orientação da foto em cada item: inclui e grava junto com o checklist (STC-1229)", async () => {
    const user = userEvent.setup();
    vi.mocked(atualizarTipoEquipamento).mockResolvedValue(AR);
    renderizar();

    await user.click(await screen.findByRole("button", { name: "Editar Ar-condicionado" }));
    const dialogo = await screen.findByRole("dialog");
    await user.click(
      within(dialogo).getByRole("button", { name: "Incluir orientação da foto no item 2" }),
    );
    await user.type(
      within(dialogo).getByLabelText("Orientação da foto do item 2"),
      "  De frente, com a tampa aberta ",
    );
    await user.click(within(dialogo).getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() =>
      expect(atualizarTipoEquipamento).toHaveBeenCalledWith(10, {
        itens: [
          { id: 1, descricao: "Liga e resfria", criterio_conformidade: "", orientacao_foto: "" },
          {
            id: 2,
            descricao: "Filtro limpo",
            criterio_conformidade: "Sem poeira",
            orientacao_foto: "De frente, com a tampa aberta",
          },
        ],
      }),
    );
  });

  it("desativa com Desfazer", async () => {
    const user = userEvent.setup();
    vi.mocked(atualizarTipoEquipamento).mockResolvedValue({ ...MACA, ativo: false });
    renderizar();

    await user.click(await screen.findByRole("button", { name: "Desativar Maca" }));

    await waitFor(() => expect(atualizarTipoEquipamento).toHaveBeenCalledWith(11, { ativo: false }));
    const [, opcoes] = vi.mocked(toast.success).mock.calls[0];
    expect(opcoes?.action).toMatchObject({ label: "Desfazer" });
  });
});

describe("Parâmetros de Manutenção · tipos de sala (STC-1032)", () => {
  it("lista os equipamentos padrão, um de cada, sem quantidade; o desativado vem riscado", async () => {
    const user = userEvent.setup();
    renderizar();
    await screen.findByRole("table", { name: "Equipamentos e estrutura" });

    const tabela = await abrirTiposDeSala(user);
    const linha = within(tabela).getByRole("row", { name: /Consultório/ });
    expect(within(linha).getByText("Ar-condicionado")).toBeInTheDocument();
    expect(linha).not.toHaveTextContent("2×");
    expect(within(linha).getByText("Balança").closest("[title]")).toHaveAttribute(
      "title",
      "Desativado no catálogo: não é sugerido em sala nova",
    );
  });

  it("edição tira o equipamento desativado, com aviso, e grava a lista sem ele", async () => {
    const user = userEvent.setup();
    vi.mocked(atualizarTipoSala).mockResolvedValue(CONSULTORIO);
    renderizar();
    await screen.findByRole("table", { name: "Equipamentos e estrutura" });
    await abrirTiposDeSala(user);

    await user.click(screen.getByRole("button", { name: "Editar Consultório" }));
    const dialogo = await screen.findByRole("dialog");
    expect(dialogo).toHaveTextContent(
      "Balança está desativado no catálogo e sai da lista ao salvar.",
    );
    expect(within(dialogo).queryByLabelText("Quantidade de Balança")).not.toBeInTheDocument();
    await user.click(within(dialogo).getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() =>
      expect(atualizarTipoSala).toHaveBeenCalledWith(1, {
        // A quantidade antiga (2) volta para 1: a sala nova traz um de cada.
        equipamentos_padrao: [{ tipo_equipamento: 10, quantidade_padrao: 1 }],
      }),
    );
  });

  it("explica que são modelos para as salas de Unidades; sem tipos, ensina o primeiro passo", async () => {
    const user = userEvent.setup();
    vi.mocked(listarTiposSala).mockResolvedValue([]);
    renderizar();
    await screen.findByRole("table", { name: "Equipamentos e estrutura" });
    await user.click(screen.getByRole("tab", { name: "Tipos de sala" }));

    expect(screen.getByRole("link", { name: "Unidades" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/unidades",
    );
    expect(await screen.findByText(/Nenhum tipo de sala ainda\. Crie um/)).toBeInTheDocument();
  });

  it("cadastra um tipo incluindo pelo menu, um de cada, sem campo de quantidade", async () => {
    const user = userEvent.setup();
    vi.mocked(criarTipoSala).mockResolvedValue({ ...CONSULTORIO, id: 2, nome: "Recepção" });
    renderizar();
    await screen.findByRole("table", { name: "Equipamentos e estrutura" });
    await abrirTiposDeSala(user);

    await user.click(screen.getByRole("button", { name: /Novo tipo de sala/ }));
    const dialogo = await screen.findByRole("dialog");
    await user.type(within(dialogo).getByLabelText(/Nome/), "Recepção");
    await user.click(within(dialogo).getByRole("button", { name: /Incluir equipamento ou estrutura/ }));
    // Só os ativos no menu.
    expect(screen.queryByRole("menuitem", { name: "Balança" })).not.toBeInTheDocument();
    await user.click(await screen.findByRole("menuitem", { name: "Maca" }));
    expect(within(dialogo).queryByLabelText(/Quantidade/)).not.toBeInTheDocument();
    // O tipo de sala lista cada tipo uma vez: escolher já inclui, sem "Quantos?" (STC-1118).
    expect(screen.queryByRole("spinbutton", { name: "Quantos?" })).not.toBeInTheDocument();
    await user.click(within(dialogo).getByRole("button", { name: "Cadastrar tipo" }));

    await waitFor(() =>
      expect(criarTipoSala).toHaveBeenCalledWith({
        nome: "Recepção",
        equipamentos_padrao: [{ tipo_equipamento: 11, quantidade_padrao: 1 }],
      }),
    );
  });
});

describe("Parâmetros de Manutenção · falhas (STC-1032)", () => {
  it("Desfazer que falha avisa, em vez de deixar o tipo desativado sem aviso", async () => {
    const user = userEvent.setup();
    vi.mocked(atualizarTipoEquipamento)
      .mockResolvedValueOnce({ ...MACA, ativo: false })
      .mockRejectedValueOnce(new Error("Sem conexão"));
    renderizar();

    await user.click(await screen.findByRole("button", { name: "Desativar Maca" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    const [, opcoes] = vi.mocked(toast.success).mock.calls[0];
    (opcoes?.action as unknown as { onClick: () => void }).onClick();

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
  });

  it("erro ao gravar recarrega a lista, para a próxima tentativa partir do que está gravado", async () => {
    const user = userEvent.setup();
    vi.mocked(atualizarTipoEquipamento).mockRejectedValue(
      new Error("O item 2 não é um item ativo deste tipo."),
    );
    renderizar();

    await user.click(await screen.findByRole("button", { name: "Editar Ar-condicionado" }));
    const dialogo = await screen.findByRole("dialog");
    await user.click(within(dialogo).getByRole("button", { name: "Tirar o item 2" }));
    await user.click(within(dialogo).getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    await waitFor(() => expect(listarTiposEquipamento).toHaveBeenCalledTimes(2));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("sem os tipos de equipamento, o diálogo do tipo de sala mostra o erro em vez de carregar para sempre", async () => {
    const user = userEvent.setup();
    vi.mocked(listarTiposEquipamento).mockRejectedValue(new Error("Falha na rede"));
    renderizar();
    await abrirTiposDeSala(user);

    await user.click(screen.getByRole("button", { name: "Editar Consultório" }));

    expect(await screen.findByRole("dialog")).toHaveTextContent(
      "Não foi possível carregar os tipos de equipamento",
    );
  });

  describe("Controles da ronda (STC-1039)", () => {
    const PARAMETROS: ParametrosManutencao = {
      duracao_suspeita_ativa: true,
      tempo_minimo_sala_segundos: 60,
      foto_inicio_obrigatoria: false,
      fotos_so_camera: false,
      qr_para_finalizar: false,
      validacao_conclusao: false,
      foto_conclusao_obrigatoria: true,
      horizonte_rondas_dias: 30,
    };

    async function abrirAba() {
      const user = userEvent.setup();
      render(
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
          <ParametrosManutencaoAdmin />
        </SWRConfig>,
      );
      await user.click(screen.getByRole("tab", { name: "Controles da ronda" }));
      await screen.findByRole("heading", { name: "Controles da ronda" });
      return user;
    }

    beforeEach(() => {
      vi.mocked(buscarParametrosManutencao).mockReset();
      vi.mocked(buscarParametrosManutencao).mockResolvedValue(PARAMETROS);
      vi.mocked(salvarParametrosManutencao).mockReset();
    });

    it("mostra os valores, e Salvar envia só o que mudou (tempo em segundos)", async () => {
      vi.mocked(salvarParametrosManutencao).mockResolvedValue({
        ...PARAMETROS,
        foto_inicio_obrigatoria: true,
        tempo_minimo_sala_segundos: 90,
      });
      const user = await abrirAba();
      expect(screen.getByRole("switch", { name: "Sinalizar duração suspeita" })).toBeChecked();
      expect(screen.getByRole("switch", { name: "Foto obrigatória na conclusão" })).toBeChecked();
      expect(screen.getByRole("switch", { name: "Fotos só pela câmera" })).not.toBeChecked();
      expect(screen.getByLabelText("Tempo mínimo por sala")).toHaveValue(1);
      // Até quantos dias à frente as rondas são geradas: fixo no servidor,
      // sem tela (semanal de 18/11).
      expect(screen.queryByLabelText("Horizonte das rondas")).not.toBeInTheDocument();
      expect(screen.queryByText("Geração das rondas")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();

      await user.click(screen.getByRole("switch", { name: "Foto obrigatória no início da sala" }));
      await user.clear(screen.getByLabelText("Tempo mínimo por sala"));
      await user.type(screen.getByLabelText("Tempo mínimo por sala"), "1.5");
      await user.click(screen.getByRole("button", { name: "Salvar" }));

      expect(salvarParametrosManutencao).toHaveBeenCalledWith({
        foto_inicio_obrigatoria: true,
        tempo_minimo_sala_segundos: 90,
      });
      expect(toast.success).toHaveBeenCalledWith(
        "Controles da ronda salvos. Valem para as salas iniciadas a partir de agora.",
      );
      await waitFor(() => expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled());
    });

    it("QR Code também para finalizar: desligado por padrão, envia só ele ao ligar (STC-1241)", async () => {
      vi.mocked(salvarParametrosManutencao).mockResolvedValue({
        ...PARAMETROS,
        qr_para_finalizar: true,
      });
      const user = await abrirAba();
      const chave = screen.getByRole("switch", { name: "QR Code também para finalizar a sala" });
      expect(chave).not.toBeChecked();

      await user.click(chave);
      await user.click(screen.getByRole("button", { name: "Salvar" }));

      expect(salvarParametrosManutencao).toHaveBeenCalledWith({ qr_para_finalizar: true });
    });

    it("Cancelar volta aos valores salvos", async () => {
      const user = await abrirAba();
      await user.click(screen.getByRole("switch", { name: "Validação da conclusão" }));
      expect(screen.getByRole("switch", { name: "Validação da conclusão" })).toBeChecked();
      await user.click(screen.getByRole("button", { name: "Cancelar" }));
      expect(screen.getByRole("switch", { name: "Validação da conclusão" })).not.toBeChecked();
      expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
    });

    it("valores fora do limite não vão para o servidor, com o motivo no campo", async () => {
      const user = await abrirAba();
      await user.clear(screen.getByLabelText("Tempo mínimo por sala"));
      await user.type(screen.getByLabelText("Tempo mínimo por sala"), "0");
      await user.click(screen.getByRole("button", { name: "Salvar" }));
      expect(salvarParametrosManutencao).not.toHaveBeenCalled();
      expect(screen.getByLabelText("Tempo mínimo por sala")).toHaveAccessibleDescription(
        "De 1 segundo a 60 minutos.",
      );
    });

    it("sem a duração suspeita, o tempo mínimo fica desativado", async () => {
      const user = await abrirAba();
      await user.click(screen.getByRole("switch", { name: "Sinalizar duração suspeita" }));
      expect(screen.getByLabelText("Tempo mínimo por sala")).toBeDisabled();
    });

    it("tempo inválido com a duração suspeita desligada não trava o Salvar e fica como estava", async () => {
      vi.mocked(salvarParametrosManutencao).mockResolvedValue({ ...PARAMETROS, duracao_suspeita_ativa: false });
      const user = await abrirAba();
      await user.clear(screen.getByLabelText("Tempo mínimo por sala"));
      await user.click(screen.getByRole("switch", { name: "Sinalizar duração suspeita" }));
      await user.click(screen.getByRole("button", { name: "Salvar" }));
      expect(salvarParametrosManutencao).toHaveBeenCalledWith({ duracao_suspeita_ativa: false });
    });

    it("tempo que não dá minutos exatos aparece com duas casas e volta igual ao salvar", async () => {
      vi.mocked(buscarParametrosManutencao).mockResolvedValue({ ...PARAMETROS, tempo_minimo_sala_segundos: 100 });
      vi.mocked(salvarParametrosManutencao).mockResolvedValue({
        ...PARAMETROS,
        tempo_minimo_sala_segundos: 100,
        fotos_so_camera: true,
      });
      const user = await abrirAba();
      expect(screen.getByLabelText("Tempo mínimo por sala")).toHaveValue(1.67);
      await user.click(screen.getByRole("switch", { name: "Fotos só pela câmera" }));
      await user.click(screen.getByRole("button", { name: "Salvar" }));
      // 1,67 minuto volta a 100 segundos: o tempo não conta como mudança.
      expect(salvarParametrosManutencao).toHaveBeenCalledWith({ fotos_so_camera: true });
    });

    it("ao abrir, carrega sem mostrar erro antes do formulário", async () => {
      const user = userEvent.setup();
      render(
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
          <ParametrosManutencaoAdmin />
        </SWRConfig>,
      );
      await user.click(screen.getByRole("tab", { name: "Controles da ronda" }));
      await screen.findByRole("heading", { name: "Controles da ronda" });
      expect(screen.queryByText(/não encontrados/)).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Tentar novamente" })).not.toBeInTheDocument();
    });

    it("falha ao buscar os parâmetros: aviso com tentar de novo", async () => {
      vi.mocked(buscarParametrosManutencao).mockRejectedValue(new Error("Servidor fora do ar."));
      const user = userEvent.setup();
      render(
        <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}>
          <ParametrosManutencaoAdmin />
        </SWRConfig>,
      );
      await user.click(screen.getByRole("tab", { name: "Controles da ronda" }));
      expect(await screen.findByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
    });

    it("duração suspeita que o servidor não mandou não vai no envio", async () => {
      const semDuracao = { ...PARAMETROS };
      delete semDuracao.duracao_suspeita_ativa;
      delete semDuracao.tempo_minimo_sala_segundos;
      vi.mocked(buscarParametrosManutencao).mockResolvedValue(semDuracao);
      vi.mocked(salvarParametrosManutencao).mockResolvedValue({ ...semDuracao, fotos_so_camera: true });
      const user = await abrirAba();
      // Sem o campo, a linha some: nada de chave que não salvaria.
      expect(screen.queryByRole("switch", { name: "Sinalizar duração suspeita" })).not.toBeInTheDocument();
      expect(screen.queryByLabelText("Tempo mínimo por sala")).not.toBeInTheDocument();
      await user.click(screen.getByRole("switch", { name: "Fotos só pela câmera" }));
      await user.click(screen.getByRole("button", { name: "Salvar" }));
      expect(salvarParametrosManutencao).toHaveBeenCalledWith({ fotos_so_camera: true });
    });

    it("ligar e desligar a duração suspeita mexendo no tempo no meio não conta como mudança", async () => {
      vi.mocked(buscarParametrosManutencao).mockResolvedValue({ ...PARAMETROS, duracao_suspeita_ativa: false });
      const user = await abrirAba();
      const chave = screen.getByRole("switch", { name: "Sinalizar duração suspeita" });
      await user.click(chave);
      await user.clear(screen.getByLabelText("Tempo mínimo por sala"));
      await user.type(screen.getByLabelText("Tempo mínimo por sala"), "2");
      expect(screen.getByRole("button", { name: "Salvar" })).toBeEnabled();
      await user.click(chave);
      expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
    });

    it("recusa do servidor aparece no campo", async () => {
      vi.mocked(salvarParametrosManutencao).mockRejectedValue(
        new AxiosError("falha", "ERR_BAD_REQUEST", undefined, undefined, {
          status: 400,
          statusText: "",
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: { tempo_minimo_sala_segundos: ["Certifique-se de que este valor seja inferior ou igual a 3600."] },
        }),
      );
      const user = await abrirAba();
      await user.clear(screen.getByLabelText("Tempo mínimo por sala"));
      await user.type(screen.getByLabelText("Tempo mínimo por sala"), "2");
      await user.click(screen.getByRole("button", { name: "Salvar" }));
      expect(await screen.findByLabelText("Tempo mínimo por sala")).toHaveAccessibleDescription(
        "Certifique-se de que este valor seja inferior ou igual a 3600.",
      );
      // O horizonte não vai no envio, nem quando o servidor o devolve.
      expect(salvarParametrosManutencao).toHaveBeenCalledWith({ tempo_minimo_sala_segundos: 120 });
    });
  });
});

describe("Parâmetros de Manutenção no celular (STC-1275)", () => {
  const PARAMETROS: ParametrosManutencao = {
    duracao_suspeita_ativa: true,
    tempo_minimo_sala_segundos: 60,
    foto_inicio_obrigatoria: false,
    fotos_so_camera: false,
    qr_para_finalizar: false,
    validacao_conclusao: false,
    foto_conclusao_obrigatoria: true,
    horizonte_rondas_dias: 30,
  };

  beforeEach(() => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    vi.mocked(buscarParametrosManutencao).mockResolvedValue(PARAMETROS);
  });

  it("abas curtas e equipamentos em cartões, com fichas que filtram e inativos recolhidos", async () => {
    const user = userEvent.setup();
    renderizar();

    expect(screen.getByRole("tab", { name: "Equipamentos" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Controles" })).toBeInTheDocument();
    const lista = await screen.findByRole("list", { name: "Equipamentos" });
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(within(lista).getByText("Infraestrutura · 2 itens de verificação")).toBeInTheDocument();
    expect(within(lista).getAllByRole("button").map((botao) => botao.textContent)).toEqual([
      expect.stringContaining("Ar-condicionado"),
      expect.stringContaining("Maca"),
    ]);
    expect(screen.queryByText("Balança")).not.toBeInTheDocument();
    // A ficha conta os ativos, os cartões à vista; a Balança, inativa, fica
    // na contagem dos inativos.
    const categorias = screen.getByRole("group", { name: "Categoria" });
    expect(within(categorias).getByRole("button", { name: /Todos/ })).toHaveTextContent("Todos2");
    expect(within(categorias).queryByRole("button", { name: /Outros/ })).not.toBeInTheDocument();
    // O cartão diz o nome e o detalhe ao leitor de tela.
    expect(
      within(lista).getByRole("button", { name: /Ar-condicionado.*2 itens de verificação/ }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Inativos · 1/ }));
    expect(screen.getByText("Balança")).toBeInTheDocument();

    const fichas = screen.getByRole("group", { name: "Categoria" });
    await user.click(within(fichas).getByRole("button", { name: /Mobiliário/ }));
    expect(screen.queryByText("Ar-condicionado")).not.toBeInTheDocument();
    expect(screen.getByText("Maca")).toBeInTheDocument();
  });

  it("tocar no cartão abre o formulário de hoje, com Desativar no rodapé", async () => {
    const user = userEvent.setup();
    vi.mocked(atualizarTipoEquipamento).mockResolvedValue({ ...AR, ativo: false });
    renderizar();

    await user.click(await screen.findByRole("button", { name: /Ar-condicionado/ }));
    const dialogo = await screen.findByRole("dialog");
    await user.click(within(dialogo).getByRole("button", { name: "Desativar" }));

    expect(atualizarTipoEquipamento).toHaveBeenCalledWith(10, { ativo: false });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("tipos de sala dizem quantos equipamentos a sala nova traz", async () => {
    const user = userEvent.setup();
    vi.mocked(listarTiposSala).mockResolvedValue([
      CONSULTORIO,
      { id: 2, nome: "Banheiro", ativo: true, equipamentos_padrao: [] },
    ]);
    renderizar();

    await user.click(screen.getByRole("tab", { name: "Tipos de sala" }));
    const lista = await screen.findByRole("list", { name: "Tipos de sala" });
    expect(within(lista).getByText("Vem vazia")).toBeInTheDocument();
    expect(within(lista).getByText("Vem com 2 equipamentos")).toBeInTheDocument();
  });

  it("Controles: a chave mudada fica marcada e a barra de salvar aparece com a contagem", async () => {
    const user = userEvent.setup();
    vi.mocked(salvarParametrosManutencao).mockResolvedValue({
      ...PARAMETROS,
      qr_para_finalizar: true,
    });
    renderizar();
    await user.click(screen.getByRole("tab", { name: "Controles" }));
    await screen.findByRole("heading", { name: "Na ronda" });
    expect(screen.getByText("Além do botão, o técnico lê de novo o QR Code da sala.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Salvar" })).not.toBeInTheDocument();

    const chave = screen.getByRole("switch", { name: "QR Code também para finalizar a sala" });
    await user.click(chave);
    expect(chave.closest("li")).toHaveAttribute("data-alterada");
    expect(screen.getByText("1 alteração")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Salvar" }));
    expect(salvarParametrosManutencao).toHaveBeenCalledWith({ qr_para_finalizar: true });
    expect(toast.success).toHaveBeenCalledWith("Controles salvos. Valem para as próximas salas.");
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Salvar" })).not.toBeInTheDocument(),
    );
    expect(chave.closest("li")).not.toHaveAttribute("data-alterada");
  });

  it("Controles: Cancelar desfaz a alteração e tira a barra", async () => {
    const user = userEvent.setup();
    renderizar();
    await user.click(screen.getByRole("tab", { name: "Controles" }));
    await screen.findByRole("heading", { name: "Na ronda" });

    const chave = screen.getByRole("switch", { name: "Fotos só pela câmera" });
    await user.click(chave);
    expect(screen.getByText("1 alteração")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(chave).not.toBeChecked();
    expect(chave.closest("li")).not.toHaveAttribute("data-alterada");
    expect(screen.queryByRole("button", { name: "Salvar" })).not.toBeInTheDocument();
  });

  it("Controles: tempo mínimo igual em outra escrita não conta como alteração", async () => {
    const user = userEvent.setup();
    renderizar();
    await user.click(screen.getByRole("tab", { name: "Controles" }));
    await screen.findByRole("heading", { name: "Na ronda" });

    await user.clear(screen.getByLabelText("Tempo mínimo por sala"));
    await user.type(screen.getByLabelText("Tempo mínimo por sala"), "1.0");

    expect(screen.queryByText(/alteraç/)).not.toBeInTheDocument();
    const chave = screen.getByRole("switch", { name: "Sinalizar duração suspeita" });
    expect(chave.closest("li")).not.toHaveAttribute("data-alterada");
  });

  it("Controles: falha ao salvar mantém a barra para tentar de novo", async () => {
    const user = userEvent.setup();
    vi.mocked(salvarParametrosManutencao).mockRejectedValue(new Error("Sem conexão"));
    renderizar();
    await user.click(screen.getByRole("tab", { name: "Controles" }));
    await screen.findByRole("heading", { name: "Na ronda" });

    await user.click(screen.getByRole("switch", { name: "Validação da conclusão" }));
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(toast.error).toHaveBeenCalled();
    expect(await screen.findByRole("button", { name: "Salvar" })).toBeEnabled();
    expect(screen.getByText("1 alteração")).toBeInTheDocument();
  });
});
