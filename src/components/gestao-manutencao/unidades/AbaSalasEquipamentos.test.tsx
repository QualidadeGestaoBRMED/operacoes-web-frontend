import { act, render, screen, within } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import { toast } from "sonner";
import userEvent from "@testing-library/user-event";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Sala, TipoSala, UnidadeManutencaoDetalhe } from "@/types/gestaoManutencao";
import { useUnidadesManutencao } from "@/hooks/useGestaoManutencao";
import { AbaSalasEquipamentos } from "./AbaSalasEquipamentos";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  listarSalas: vi.fn(),
  atualizarSala: vi.fn(),
  criarSala: vi.fn(),
  listarEquipamentos: vi.fn(),
  criarEquipamento: vi.fn(),
  atualizarEquipamento: vi.fn(),
  listarTiposSala: vi.fn(),
  listarTiposEquipamento: vi.fn(),
  reemitirQrCode: vi.fn(),
  listarUnidadesManutencao: vi.fn(),
  listarPlantas: vi.fn(),
  buscarInspecao: vi.fn(),
  reordenarSalas: vi.fn(),
  reordenarEquipamentos: vi.fn(),
  criarEquipamentos: vi.fn(),
}));

import {
  atualizarEquipamento,
  atualizarSala,
  criarEquipamento,
  criarSala,
  listarEquipamentos,
  listarSalas,
  listarTiposEquipamento,
  listarTiposSala,
  reemitirQrCode,
  listarPlantas,
  listarUnidadesManutencao,
  buscarInspecao,
  reordenarEquipamentos,
  reordenarSalas,
  criarEquipamentos,
} from "@/lib/gestaoManutencao";
import type { Equipamento } from "@/types/gestaoManutencao";

const CONSULTORIO: TipoSala = {
  id: 1,
  nome: "Consultório",
  ativo: true,
  equipamentos_padrao: [
    { tipo_equipamento: 10, tipo_equipamento_nome: "Ar-condicionado", quantidade_padrao: 2 },
    { tipo_equipamento: 11, tipo_equipamento_nome: "Maca", quantidade_padrao: 1 },
  ],
};

const SALA: Sala = {
  id: 5,
  unidade: 1,
  tipo_sala: 1,
  tipo_sala_nome: "Consultório",
  nome: "Consultório 1",
  ativa: true,
  planta: null,
  area: null,
  situacao: "sem_inspecao",
  ultima_inspecao: null,
  equipamentos_ativos: 1,
  itens_verificacao: 2,
  ordem: 0,
};

function unidade(dados: Partial<UnidadeManutencaoDetalhe> = {}): UnidadeManutencaoDetalhe {
  return {
    id: 1,
    nome: "Niterói",
    codigo: "NIT",
    ativa: true,
    perfil: null,
    responsavel: null,
    ultima_ronda: null,
    proxima_ronda: null,
    ocorrencias_abertas: 0,
    salas_duracao_suspeita: 0,
    pode_gerir: true,
    pode_fazer_surpresa: true,
    pode_cuidar_da_planta: true,
    responsavel_valido: null,
    tem_sala_ativa: true,
    opcoes_de_responsavel: { usuarios: [], prestadores: [] },
    ...dados,
  };
}

function renderizar(
  dados: Partial<UnidadeManutencaoDetalhe> = {},
  onMarcarNaPlanta?: (sala: Sala) => void,
) {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <AbaSalasEquipamentos unidade={unidade(dados)} onMarcarNaPlanta={onMarcarNaPlanta} />
    </SWRConfig>,
  );
}

beforeEach(() => {
  vi.mocked(listarPlantas).mockResolvedValue([]);
  vi.mocked(listarSalas).mockResolvedValue([SALA]);
  vi.mocked(listarTiposSala).mockResolvedValue([CONSULTORIO]);
  vi.mocked(listarTiposEquipamento).mockResolvedValue([
    { id: 10, nome: "Ar-condicionado", categoria: "infraestrutura", ativo: true, itens: [], itens_alterados_em: null },
    { id: 11, nome: "Maca", categoria: "mobiliario", ativo: true, itens: [], itens_alterados_em: null },
  ]);
  vi.mocked(listarEquipamentos).mockResolvedValue([
    {
      id: 20,
      sala: 5,
      tipo_equipamento: 11,
      tipo_equipamento_nome: "Maca",
      categoria: "mobiliario",
      identificacao: "PAT-9",
      ativo: true,
      ordem: 1,
      ocorrencias_abertas: 0,
    },
  ]);
});

describe("AbaSalasEquipamentos", () => {
  it("cada sala mostra a situação e em que andar da planta está, ou que falta marcar", async () => {
    vi.mocked(listarPlantas).mockResolvedValue([
      {
        id: 10,
        unidade: 1,
        nome: "Térreo",
        ordem: 0,
        imagem: "/media/planta.png",
        largura: 100,
        altura: 50,
        created_at: "2026-11-16T10:00:00Z",
      },
    ]);
    vi.mocked(listarSalas).mockResolvedValue([
      { ...SALA, situacao: "conforme", planta: 10, area: { pontos: [] } },
      { ...SALA, id: 6, nome: "Copa", situacao: "ocorrencia_aberta" },
    ]);
    renderizar();
    const consultorio = await screen.findByRole("button", { name: /^Consultório 1/, expanded: false });
    await vi.waitFor(() => expect(consultorio).toHaveTextContent("Consultório · Térreo"));
    expect(consultorio).toHaveTextContent("Conforme");
    const copa = screen.getByRole("button", { name: /^Copa/, expanded: false });
    expect(copa).toHaveTextContent("Consultório · Fora da planta");
    expect(copa).toHaveTextContent("Ocorrência aberta");
  });

  it("sala aberta mostra o resumo da última inspeção e o resultado de cada equipamento (STC-1038)", async () => {
    vi.mocked(listarSalas).mockResolvedValue([
      { ...SALA, ultima_inspecao: { id: 40, fim: "2026-11-17T14:10:00Z" } },
    ]);
    vi.mocked(listarEquipamentos).mockResolvedValue([
      {
        id: 20,
        sala: 5,
        tipo_equipamento: 11,
        tipo_equipamento_nome: "Maca",
        categoria: "mobiliario",
        identificacao: "",
        ativo: true,
        ordem: 2,
        ocorrencias_abertas: 0,
      },
      {
        id: 21,
        sala: 5,
        tipo_equipamento: 10,
        tipo_equipamento_nome: "Ar-condicionado",
        categoria: "infraestrutura",
        identificacao: "",
        ativo: true,
        ordem: 3,
        ocorrencias_abertas: 0,
      },
    ]);
    vi.mocked(buscarInspecao).mockResolvedValue({
      id: 40,
      duracao_segundos: 720,
      // O ar-condicionado entrou depois desta inspeção.
      equipamentos: [
        {
          id: 20,
          tipo_equipamento_nome: "Maca",
          categoria: "mobiliario",
          identificacao: "",
          itens: [{ id: 1, descricao: "Estofado", criterio_conformidade: "", orientacao_foto: "", resultado: "nao_conforme" }],
        },
      ],
    } as never);
    const user = userEvent.setup();
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    await user.click(await screen.findByRole("button", { name: /^Consultório 1/, expanded: false }));
    expect(
      await screen.findByText("Última inspeção: 17/11 às 11:10 · 12 min · 1 não conformidade"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver a inspeção" })).toHaveAttribute(
      "href",
      "/modulos/gestao-manutencao/inspecoes/40",
    );
    expect(screen.getByText("Não conforme")).toBeInTheDocument();
    expect(screen.getByText("Não inspecionado")).toBeInTheDocument();
  });

  it("unidade sem planta não fala em \"Fora da planta\"", async () => {
    renderizar();
    const consultorio = await screen.findByRole("button", { name: /^Consultório 1/, expanded: false });
    expect(consultorio).toHaveTextContent("Sem inspeção há 30 dias");
    expect(consultorio).not.toHaveTextContent("Fora da planta");
  });

  it("quem só vê a unidade consulta salas e equipamentos, sem botões de cadastro", async () => {
    const user = userEvent.setup();
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    await user.click(await screen.findByRole("button", { name: /Consultório 1/ }));
    expect(await screen.findByText("Maca")).toBeInTheDocument();
    for (const rotulo of [/Nova sala/, /Etiquetas da unidade/, /Etiqueta$/, /Mais ações/, /Reativar/, /Editar/]) {
      expect(screen.queryByRole("button", { name: rotulo })).not.toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: "Incluir equipamento ou estrutura" })).not.toBeInTheDocument();
  });

  it("a Arquitetura cuida das salas, sem etiqueta, QR Code nem equipamentos (STC-1270)", async () => {
    const user = userEvent.setup();
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: true });
    await user.click(await screen.findByRole("button", { name: /^Consultório 1/, expanded: false }));
    expect(await screen.findByText("Maca")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Nova sala/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Editar Consultório 1/ })).toBeInTheDocument();
    for (const rotulo of [/Etiquetas da unidade/, /Etiqueta$/]) {
      expect(screen.queryByRole("button", { name: rotulo })).not.toBeInTheDocument();
    }
    expect(screen.queryByRole("button", { name: "Incluir equipamento ou estrutura" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Mais ações de Consultório 1/ }));
    expect(await screen.findByRole("menuitem", { name: /Desativar sala/ })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Reemitir QR Code/ })).not.toBeInTheDocument();
  });

  it("sala nova sugere os equipamentos padrão do tipo, um por unidade da quantidade", async () => {
    const user = userEvent.setup();
    const nova = { ...SALA, id: 6, nome: "Consultório 2" };
    vi.mocked(criarSala).mockResolvedValue(nova);
    renderizar();
    await user.click(await screen.findByRole("button", { name: "Nova sala" }));
    // Depois de criar, a lista é buscada de novo (traz a cor da planta).
    vi.mocked(listarSalas).mockResolvedValue([SALA, nova]);
    await user.type(screen.getByLabelText("Nome da sala"), "Consultório 2");
    await user.click(await screen.findByRole("combobox", { name: "Tipo de sala" }));
    await user.click(await screen.findByRole("option", { name: "Consultório" }));

    expect(screen.getAllByLabelText("Identificação de Ar-condicionado")).toHaveLength(2);
    // Tira a maca e identifica um dos aparelhos de ar.
    await user.click(screen.getByRole("button", { name: "Tirar Maca" }));
    await user.type(screen.getAllByLabelText("Identificação de Ar-condicionado")[0], "AC-01");
    await user.click(screen.getByRole("button", { name: "Cadastrar sala" }));

    expect(criarSala).toHaveBeenCalledWith({
      unidade: 1,
      nome: "Consultório 2",
      tipo_sala: 1,
      equipamentos: [
        { tipo_equipamento: 10, identificacao: "AC-01" },
        { tipo_equipamento: 10, identificacao: "" },
      ],
    });
    expect(await screen.findByRole("button", { name: /^Consultório 2/ })).toBeInTheDocument();
  });

  it("equipamento padrão desativado no catálogo fica de fora da sugestão, com aviso", async () => {
    const user = userEvent.setup();
    vi.mocked(listarTiposEquipamento).mockResolvedValue([
      { id: 10, nome: "Ar-condicionado", categoria: "infraestrutura", ativo: true, itens: [], itens_alterados_em: null },
      { id: 11, nome: "Maca", categoria: "mobiliario", ativo: false, itens: [], itens_alterados_em: null },
    ]);
    renderizar();
    await user.click(await screen.findByRole("button", { name: "Nova sala" }));
    await user.click(await screen.findByRole("combobox", { name: "Tipo de sala" }));
    await user.click(await screen.findByRole("option", { name: "Consultório" }));
    expect(screen.getAllByLabelText("Identificação de Ar-condicionado")).toHaveLength(2);
    expect(screen.queryByLabelText("Identificação de Maca")).not.toBeInTheDocument();
    expect(screen.getByText("Maca está desativado no catálogo e ficou de fora.")).toBeInTheDocument();
  });

  it("reemitir o QR Code pede confirmação antes de invalidar a etiqueta", async () => {
    const user = userEvent.setup();
    vi.mocked(reemitirQrCode).mockResolvedValue(SALA);
    renderizar();
    await user.click(await screen.findByRole("button", { name: "Mais ações de Consultório 1" }));
    await user.click(await screen.findByRole("menuitem", { name: "Reemitir QR Code" }));
    const confirmacao = await screen.findByRole("alertdialog");
    expect(within(confirmacao).getByText(/deixa de levar à sala/)).toBeInTheDocument();
    expect(reemitirQrCode).not.toHaveBeenCalled();
    await user.click(within(confirmacao).getByRole("button", { name: "Reemitir" }));
    expect(reemitirQrCode).toHaveBeenCalledWith(5);
  });

  it("desativar a sala fica no menu e o aviso permite desfazer", async () => {
    const user = userEvent.setup();
    const { toast } = await import("sonner");
    vi.mocked(atualizarSala)
      .mockResolvedValueOnce({ ...SALA, ativa: false })
      .mockResolvedValueOnce(SALA);
    renderizar();
    expect(await screen.findByRole("button", { name: /^Consultório 1/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Desativar" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Mais ações de Consultório 1" }));
    await user.click(await screen.findByRole("menuitem", { name: "Desativar sala" }));
    expect(atualizarSala).toHaveBeenCalledWith(5, { ativa: false });
    const [, opcoes] = vi.mocked(toast.success).mock.calls.at(-1)!;
    const acao = (opcoes as { action: { label: string; onClick: () => void } }).action;
    expect(acao.label).toBe("Desfazer");
    acao.onClick();
    await vi.waitFor(() => expect(atualizarSala).toHaveBeenLastCalledWith(5, { ativa: true }));
  });

  it("desativar a sala atualiza a lista de Unidades, que mostra o Sem sala ativa (STC-1089)", async () => {
    const user = userEvent.setup();
    vi.mocked(listarUnidadesManutencao).mockResolvedValue([]);
    vi.mocked(atualizarSala).mockResolvedValueOnce({ ...SALA, ativa: false });
    function ListaDeUnidades() {
      useUnidadesManutencao();
      return null;
    }
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <ListaDeUnidades />
        <AbaSalasEquipamentos unidade={unidade()} />
      </SWRConfig>,
    );
    await user.click(await screen.findByRole("button", { name: "Mais ações de Consultório 1" }));
    expect(listarUnidadesManutencao).toHaveBeenCalledTimes(1);
    await user.click(await screen.findByRole("menuitem", { name: "Desativar sala" }));
    await vi.waitFor(() => expect(listarUnidadesManutencao).toHaveBeenCalledTimes(2));
  });

  it("sem sala, quem gere vê o convite para cadastrar e o aviso do perfil", async () => {
    const user = userEvent.setup();
    vi.mocked(listarSalas).mockResolvedValue([]);
    const onIrParaPerfil = vi.fn();
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <AbaSalasEquipamentos unidade={unidade()} onIrParaPerfil={onIrParaPerfil} />
      </SWRConfig>,
    );
    expect(await screen.findByRole("button", { name: "Cadastrar a primeira sala" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Etiquetas da unidade" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cadastrar perfil" }));
    expect(onIrParaPerfil).toHaveBeenCalled();
  });

  it("equipamento: desativar fica no menu, e incluir é escolher o tipo no botão", async () => {
    const user = userEvent.setup();
    vi.mocked(atualizarEquipamento).mockResolvedValue({
      id: 20,
      sala: 5,
      tipo_equipamento: 11,
      tipo_equipamento_nome: "Maca",
      categoria: "mobiliario",
      identificacao: "PAT-9",
      ativo: false,
      ordem: 4,
      ocorrencias_abertas: 0,
    });
    vi.mocked(criarEquipamento).mockResolvedValue({
      id: 21,
      sala: 5,
      tipo_equipamento: 10,
      tipo_equipamento_nome: "Ar-condicionado",
      categoria: "infraestrutura",
      identificacao: "",
      ativo: true,
      ordem: 5,
      ocorrencias_abertas: 0,
    });
    renderizar();
    await user.click(await screen.findByRole("button", { name: /^Consultório 1/ }));
    await screen.findByText("Maca");
    expect(screen.queryByRole("button", { name: "Desativar" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ações de Maca" }));
    await user.click(await screen.findByRole("menuitem", { name: "Desativar equipamento" }));
    expect(atualizarEquipamento).toHaveBeenCalledWith(5, 20, { ativo: false });
    // O desativado sai da lista; aparece a pedido, para reativar.
    expect(await screen.findByText("Nenhum equipamento ativo nesta sala.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reativar" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "1 desativado · mostrar" }));
    expect(screen.getByRole("button", { name: "Reativar" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Incluir equipamento ou estrutura" }));
    await user.click(await screen.findByRole("menuitem", { name: "Ar-condicionado" }));
    // Pede quantos, já com 1.
    expect(await screen.findByRole("spinbutton", { name: "Quantos?" })).toHaveValue(1);
    await user.click(screen.getByRole("button", { name: "Incluir" }));
    expect(criarEquipamento).toHaveBeenCalledWith(5, { tipo_equipamento: 10 });
    expect(await screen.findByText("Ar-condicionado")).toBeInTheDocument();
  });

  it("editar a identificação pelo menu abre o campo já com o foco", async () => {
    const user = userEvent.setup();
    vi.mocked(atualizarEquipamento).mockResolvedValue({
      id: 20,
      sala: 5,
      tipo_equipamento: 11,
      tipo_equipamento_nome: "Maca",
      categoria: "mobiliario",
      identificacao: "PAT-10",
      ativo: true,
      ordem: 6,
      ocorrencias_abertas: 0,
    });
    renderizar();
    await user.click(await screen.findByRole("button", { name: /^Consultório 1/ }));
    await user.click(await screen.findByRole("button", { name: "Ações de Maca" }));
    await user.click(await screen.findByRole("menuitem", { name: "Editar identificação" }));
    const campo = await screen.findByLabelText("Identificação de Maca");
    await vi.waitFor(() => expect(campo).toHaveFocus());
    await user.clear(campo);
    await user.type(campo, "PAT-10{Enter}");
    expect(atualizarEquipamento).toHaveBeenCalledWith(5, 20, { identificacao: "PAT-10" });
  });

  it("equipamento mostra o patrimônio e o que a ronda verifica; categoria com a quantidade", async () => {
    const user = userEvent.setup();
    vi.mocked(listarTiposEquipamento).mockResolvedValue([
      {
        id: 11,
        nome: "Maca",
        categoria: "mobiliario",
        ativo: true,
        itens: [
          { id: 1, descricao: "Estofado sem rasgos", criterio_conformidade: "Sem rasgo maior que 1 cm", orientacao_foto: "", created_at: "" },
          { id: 2, descricao: "Rodízios travando", criterio_conformidade: "", orientacao_foto: "", created_at: "" },
        ],
        itens_alterados_em: null,
      },
    ]);
    renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
    await user.click(await screen.findByRole("button", { name: /^Consultório 1/ }));
    expect(await screen.findByRole("heading", { name: /Mobiliário\s*· 1/ })).toBeInTheDocument();
    expect(screen.getByText("PAT-9")).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "O que é verificado em Maca" }));
    expect(await screen.findByText("Estofado sem rasgos")).toBeInTheDocument();
    expect(screen.getByText("Sem rasgo maior que 1 cm")).toBeInTheDocument();
    expect(screen.getByText("Rodízios travando")).toBeInTheDocument();
  });

  it("unidade desativada: salas só para consulta", async () => {
    renderizar({ ativa: false });
    expect(await screen.findByText(/as salas ficam só para consulta/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nova sala" })).not.toBeInTheDocument();
  });

  it("com salas e nenhuma ativa, avisa que a unidade não recebe rondas (STC-1089)", async () => {
    vi.mocked(listarSalas).mockResolvedValue([{ ...SALA, ativa: false }]);
    renderizar({ perfil: {
      modelo_atendimento: "fixo" as const,
      responsavel_usuario: 7,
      responsavel_prestador: null,
      tipo_frequencia: "dias_semana" as const,
      dias_semana: [0],
      intervalo_dias: null,
      ativo: true,
    } });
    expect(
      await screen.findByText(/Nenhuma sala ativa: a unidade não recebe rondas até ter uma\./),
    ).toBeInTheDocument();
  });

  it("com sala ativa, sem o aviso (STC-1089)", async () => {
    renderizar({ perfil: {
      modelo_atendimento: "fixo" as const,
      responsavel_usuario: 7,
      responsavel_prestador: null,
      tipo_frequencia: "dias_semana" as const,
      dias_semana: [0],
      intervalo_dias: null,
      ativo: true,
    } });
    await screen.findByText("Consultório 1");
    expect(screen.queryByText(/Nenhuma sala ativa/)).not.toBeInTheDocument();
  });

  describe("ordem do roteiro e lista compacta (STC-1111)", () => {
    const sala = (id: number, nome: string, ordem: number, dados: Partial<Sala> = {}): Sala => ({
      ...SALA,
      id,
      nome,
      ordem,
      ...dados,
    });
    const equipamento = (id: number, nome: string, categoria: Equipamento["categoria"], ordem: number): Equipamento => ({
      id,
      sala: 5,
      tipo_equipamento: id,
      tipo_equipamento_nome: nome,
      categoria,
      identificacao: "",
      ativo: true,
      ordem,
      ocorrencias_abertas: 0,
    });

    it("salas fechadas na ordem do roteiro, com o contador, o resumo e a posição", async () => {
      vi.mocked(listarSalas).mockResolvedValue([
        sala(7, "Copa", 1, { equipamentos_ativos: 1, itens_verificacao: 1 }),
        sala(9, "Arquivo", 0, { ativa: false }),
        sala(5, "Consultório 1", 0, { equipamentos_ativos: 4, itens_verificacao: 5 }),
      ]);
      renderizar();
      const consultorio = await screen.findByRole("button", { name: /^Consultório 1/ });
      expect(consultorio).toHaveAttribute("aria-expanded", "false");
      expect(consultorio).toHaveTextContent("4 equipamentos · 5 itens");
      expect(consultorio).toHaveAccessibleName(expect.stringMatching(/1ª no roteiro da ronda/));
      expect(screen.getByRole("button", { name: /^Copa/ })).toHaveTextContent("1 equipamento · 1 item");
      expect(screen.getByText(/^3 salas · 1 desativada/)).toBeInTheDocument();
      // Ativas na ordem do roteiro; a desativada no fim, fora dele.
      const nomes = screen
        .getAllByRole("button", { name: /^(Consultório 1|Copa|Arquivo)/ })
        .map((botao) => botao.textContent);
      expect(nomes.map((texto) => texto?.match(/Consultório 1|Copa|Arquivo/)?.[0])).toEqual([
        "Consultório 1",
        "Copa",
        "Arquivo",
      ]);
      expect(screen.queryByRole("button", { name: /^Mover Arquivo/ })).not.toBeInTheDocument();
    });

    it("quem gere muda a ordem das salas pela alça, e a lista fica na ordem nova", async () => {
      vi.mocked(listarSalas).mockResolvedValue([sala(5, "Consultório 1", 0), sala(7, "Copa", 1)]);
      vi.mocked(reordenarSalas).mockResolvedValue([sala(7, "Copa", 0), sala(5, "Consultório 1", 1)]);
      renderizar();
      const user = userEvent.setup();
      (await screen.findByRole("button", { name: "Mover Consultório 1, posição 1 de 2" })).focus();
      await user.keyboard("{ArrowDown}");
      expect(reordenarSalas).toHaveBeenCalledWith(1, [7, 5]);
      expect(await screen.findByRole("button", { name: "Mover Consultório 1, posição 2 de 2" })).toBeInTheDocument();
    });

    it("movimentos seguidos: a resposta atrasada do primeiro não devolve a lista à ordem antiga", async () => {
      vi.mocked(listarSalas).mockResolvedValue([sala(5, "A", 0), sala(7, "B", 1), sala(8, "C", 2)]);
      let responderPrimeiro: (salas: Sala[]) => void = () => {};
      vi.mocked(reordenarSalas)
        .mockReturnValueOnce(new Promise((resolver) => (responderPrimeiro = resolver)))
        .mockResolvedValueOnce([sala(7, "B", 0), sala(8, "C", 1), sala(5, "A", 2)]);
      renderizar();
      const user = userEvent.setup();
      (await screen.findByRole("button", { name: "Mover A, posição 1 de 3" })).focus();
      await user.keyboard("{ArrowDown}");
      await user.keyboard("{ArrowDown}");
      expect(reordenarSalas).toHaveBeenLastCalledWith(1, [7, 8, 5]);
      expect(await screen.findByRole("button", { name: "Mover A, posição 3 de 3" })).toBeInTheDocument();
      // A resposta do primeiro movimento chega por último.
      await act(async () => responderPrimeiro([sala(7, "B", 0), sala(5, "A", 1), sala(8, "C", 2)]));
      expect(screen.getByRole("button", { name: "Mover A, posição 3 de 3" })).toBeInTheDocument();
    });

    it("sala desativada fica fora da lista que se move e das posições", async () => {
      vi.mocked(listarSalas).mockResolvedValue([
        sala(5, "Consultório 1", 0),
        sala(7, "Copa", 1),
        sala(9, "Arquivo", 2, { ativa: false }),
      ]);
      renderizar();
      expect(await screen.findByRole("button", { name: "Mover Copa, posição 2 de 2" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Mover Arquivo/ })).not.toBeInTheDocument();
    });

    it("ordem recusada porque a lista mudou em outra tela: aviso claro e a lista de novo", async () => {
      vi.mocked(listarSalas).mockResolvedValue([sala(5, "Consultório 1", 0), sala(7, "Copa", 1)]);
      vi.mocked(reordenarSalas).mockRejectedValue(
        new AxiosError("falha", "ERR_BAD_REQUEST", undefined, undefined, {
          status: 400,
          statusText: "",
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: { salas: ["Faltam itens ativos na ordem: [12]."] },
        }),
      );
      renderizar();
      const user = userEvent.setup();
      (await screen.findByRole("button", { name: "Mover Consultório 1, posição 1 de 2" })).focus();
      await user.keyboard("{ArrowDown}");
      await vi.waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith(
          "A lista de salas mudou enquanto você reordenava. Confira a ordem e tente de novo.",
        ),
      );
      // Busca a lista do servidor de novo.
      await vi.waitFor(() => expect(vi.mocked(listarSalas).mock.calls.length).toBeGreaterThan(1));
    });

    it("quem só vê a unidade não vê a alça", async () => {
      vi.mocked(listarSalas).mockResolvedValue([sala(5, "Consultório 1", 0), sala(7, "Copa", 1)]);
      renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
      await screen.findByRole("button", { name: /^Consultório 1/ });
      expect(screen.queryByRole("button", { name: /^Mover/ })).not.toBeInTheDocument();
    });

    it("com muitas salas, a busca encontra pelo nome sem acento e tira a alça enquanto filtra", async () => {
      vi.mocked(listarSalas).mockResolvedValue([
        sala(5, "Consultório 1", 0),
        ...["Copa", "Expurgo", "Recepção", "Arquivo", "Sala de coleta", "Almoxarifado", "Vestiário"].map(
          (nome, indice) => sala(10 + indice, nome, indice + 1),
        ),
      ]);
      renderizar();
      const user = userEvent.setup();
      await user.type(await screen.findByRole("searchbox", { name: "Buscar sala pelo nome" }), "recepcao");
      expect(screen.getByRole("button", { name: /^Recepção/ })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Copa/ })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /^Mover/ })).not.toBeInTheDocument();
      expect(screen.getByText("Limpe a busca para mudar a ordem das salas.")).toBeInTheDocument();
    });

    it("desativar um equipamento atualiza o resumo da sala, sem recarregar a página", async () => {
      vi.mocked(listarSalas)
        .mockResolvedValueOnce([sala(5, "Consultório 1", 0, { equipamentos_ativos: 1, itens_verificacao: 2 })])
        .mockResolvedValue([sala(5, "Consultório 1", 0, { equipamentos_ativos: 0, itens_verificacao: 0 })]);
      vi.mocked(atualizarEquipamento).mockResolvedValue({ ...equipamento(20, "Maca", "mobiliario", 0), ativo: false });
      vi.mocked(listarEquipamentos).mockResolvedValue([equipamento(20, "Maca", "mobiliario", 0)]);
      renderizar();
      const user = userEvent.setup();
      const cabecalho = await screen.findByRole("button", { name: /^Consultório 1/ });
      expect(cabecalho).toHaveTextContent("1 equipamento · 2 itens");
      await user.click(cabecalho);
      await user.click(await screen.findByRole("button", { name: "Ações de Maca" }));
      await user.click(await screen.findByRole("menuitem", { name: "Desativar equipamento" }));
      expect(await screen.findByText(/0 equipamentos · 0 itens/)).toBeInTheDocument();
    });

    it("com poucas salas, sem busca", async () => {
      renderizar();
      await screen.findByRole("button", { name: /^Consultório 1/ });
      expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    });

    it("equipamentos mudam de ordem dentro da categoria; o servidor recebe todos os ativos da sala", async () => {
      vi.mocked(listarEquipamentos).mockResolvedValue([
        equipamento(30, "Maca", "mobiliario", 0),
        equipamento(31, "Ar-condicionado", "infraestrutura", 1),
        equipamento(32, "Iluminação", "infraestrutura", 2),
      ]);
      vi.mocked(reordenarEquipamentos).mockResolvedValue([]);
      renderizar();
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: /^Consultório 1/ }));
      // Na ordem salva, não pelo nome.
      const infraestrutura = await screen.findByRole("button", { name: "Mover Ar-condicionado, posição 1 de 2" });
      expect(screen.getByRole("button", { name: "Mover Iluminação, posição 2 de 2" })).toBeInTheDocument();
      // Sozinha na categoria, a maca não tem o que reordenar.
      expect(screen.queryByRole("button", { name: /^Mover Maca/ })).not.toBeInTheDocument();
      infraestrutura.focus();
      await user.keyboard("{ArrowDown}");
      // Infraestrutura primeiro (a ordem das categorias da inspeção), depois mobiliário.
      expect(reordenarEquipamentos).toHaveBeenCalledWith(5, [32, 31, 30]);
    });
  });

  describe("quantidade ao incluir equipamento (STC-1118)", () => {
    const ar = (id: number, ordem: number): Equipamento => ({
      id,
      sala: 5,
      tipo_equipamento: 10,
      tipo_equipamento_nome: "Ar-condicionado",
      categoria: "infraestrutura",
      identificacao: "",
      ativo: true,
      ordem,
      ocorrencias_abertas: 0,
    });

    beforeEach(() => {
      vi.mocked(criarSala).mockClear();
      vi.mocked(criarEquipamento).mockClear();
      vi.mocked(criarEquipamentos).mockReset();
      vi.mocked(toast.success).mockClear();
      vi.mocked(toast.error).mockClear();
    });

    async function escolherAr(user: ReturnType<typeof userEvent.setup>) {
      await user.click(screen.getByRole("button", { name: "Incluir equipamento ou estrutura" }));
      await user.click(await screen.findByRole("menuitem", { name: "Ar-condicionado" }));
      return screen.findByRole("spinbutton", { name: "Quantos?" });
    }

    it("sala já criada: inclui as unidades num pedido só e o resumo da sala atualiza", async () => {
      vi.mocked(criarEquipamentos).mockResolvedValue([ar(40, 1), ar(41, 2), ar(42, 3)]);
      renderizar();
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: /^Consultório 1/ }));
      await screen.findByText("Maca");
      const chamadasDaLista = vi.mocked(listarSalas).mock.calls.length;
      const quantos = await escolherAr(user);
      // O foco já está no campo, com o 1 selecionado: digitar troca o número.
      await vi.waitFor(() => expect(quantos).toHaveFocus());
      await user.keyboard("3{Enter}");
      expect(criarEquipamentos).toHaveBeenCalledWith(5, 10, 3);
      expect(criarEquipamento).not.toHaveBeenCalled();
      // Iguais sem identificação, numerados na ordem da sala.
      for (const nome of ["Ar-condicionado 1", "Ar-condicionado 2", "Ar-condicionado 3"]) {
        expect(await screen.findByText(nome)).toBeInTheDocument();
      }
      expect(screen.getByText(/3 Ar-condicionado sem\s+identificação/)).toBeInTheDocument();
      expect(toast.success).toHaveBeenCalledWith("3 Ar-condicionado incluídos.");
      await vi.waitFor(() => expect(vi.mocked(listarSalas).mock.calls.length).toBeGreaterThan(chamadasDaLista));
      expect(screen.queryByRole("spinbutton", { name: "Quantos?" })).not.toBeInTheDocument();
    });

    it("quantidade fora de 1 a 20 não inclui e diz o limite; Esc cancela", async () => {
      renderizar();
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: /^Consultório 1/ }));
      await screen.findByText("Maca");
      const quantos = await escolherAr(user);
      for (const valor of ["0", "21", "-2"]) {
        await user.clear(quantos);
        await user.type(quantos, valor);
        expect(quantos).toHaveAccessibleDescription("De 1 a 20 por vez.");
        // Anunciado ao leitor de tela já ao digitar, não só ao focar o campo.
        expect(screen.getByRole("alert")).toHaveTextContent("De 1 a 20 por vez.");
        expect(screen.getByRole("button", { name: "Incluir" })).toBeDisabled();
      }
      await user.keyboard("{Enter}");
      expect(criarEquipamentos).not.toHaveBeenCalled();
      const escapeFora = vi.fn();
      document.addEventListener("keydown", escapeFora);
      await user.keyboard("{Escape}");
      document.removeEventListener("keydown", escapeFora);
      expect(screen.queryByRole("spinbutton", { name: "Quantos?" })).not.toBeInTheDocument();
      // O Esc fecha só o "Quantos?", sem chegar a quem estiver em volta.
      expect(escapeFora).not.toHaveBeenCalled();
    });

    it("inclusão recusada: o Quantos? continua aberto com o tipo e o número", async () => {
      vi.mocked(criarEquipamentos).mockRejectedValue(
        new AxiosError("falha", "ERR_BAD_REQUEST", undefined, undefined, {
          status: 400,
          statusText: "",
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: { tipo_equipamento: ["Este tipo de equipamento está desativado."] },
        }),
      );
      renderizar();
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: /^Consultório 1/ }));
      await screen.findByText("Maca");
      const quantos = await escolherAr(user);
      await user.clear(quantos);
      await user.type(quantos, "5{Enter}");
      await vi.waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith("Este tipo de equipamento está desativado."),
      );
      expect(screen.getByRole("group", { name: "Incluir Ar-condicionado" })).toBeInTheDocument();
      expect(screen.getByRole("spinbutton", { name: "Quantos?" })).toHaveValue(5);
    });

    it("escolher de novo o mesmo tipo volta o foco ao Quantos?, com 1", async () => {
      renderizar();
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: /^Consultório 1/ }));
      await screen.findByText("Maca");
      const quantos = await escolherAr(user);
      await user.clear(quantos);
      await user.type(quantos, "4");
      await escolherAr(user);
      await vi.waitFor(() => expect(screen.getByRole("spinbutton", { name: "Quantos?" })).toHaveFocus());
      expect(screen.getByRole("spinbutton", { name: "Quantos?" })).toHaveValue(1);
    });

    it("Nova sala: a quantidade vira uma linha por unidade, e o Enter não envia a sala", async () => {
      vi.mocked(criarSala).mockResolvedValue({ ...SALA, id: 6, nome: "Consultório 2" });
      renderizar();
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: "Nova sala" }));
      await user.type(screen.getByLabelText("Nome da sala"), "Consultório 2");
      await user.click(await screen.findByRole("combobox", { name: "Tipo de sala" }));
      await user.click(await screen.findByRole("option", { name: "Consultório" }));
      expect(screen.getAllByLabelText("Identificação de Ar-condicionado")).toHaveLength(2);

      const quantos = await escolherAr(user);
      await user.clear(quantos);
      await user.type(quantos, "3{Enter}");

      expect(criarSala).not.toHaveBeenCalled();
      expect(screen.getAllByLabelText("Identificação de Ar-condicionado")).toHaveLength(5);
    });
  });

  describe("desativados escondidos e iguais numerados", () => {
    const equipamento = (id: number, nome: string, dados: Partial<Equipamento> = {}): Equipamento => ({
      id,
      sala: 5,
      tipo_equipamento: id,
      tipo_equipamento_nome: nome,
      categoria: "infraestrutura",
      identificacao: "",
      ativo: true,
      ordem: id,
      ocorrencias_abertas: 0,
      ...dados,
    });

    it("com identificação, sem número e sem aviso; desativado fora da contagem até mostrar", async () => {
      vi.mocked(listarEquipamentos).mockResolvedValue([
        equipamento(1, "Ar-condicionado", { identificacao: "AC-01" }),
        equipamento(2, "Ar-condicionado", { identificacao: "AC-02" }),
        equipamento(3, "Ar-condicionado", { ativo: false }),
        equipamento(4, "Iluminação"),
      ]);
      renderizar();
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: /^Consultório 1/ }));
      expect(await screen.findByText("AC-01")).toBeInTheDocument();
      expect(screen.getAllByText("Ar-condicionado")).toHaveLength(2);
      expect(screen.queryByText(/sem\s+identificação/)).not.toBeInTheDocument();
      // A categoria conta só os ativos.
      expect(screen.getByText("· 3", { exact: false })).toBeInTheDocument();
      const mostrar = screen.getByRole("button", { name: "1 desativado · mostrar" });
      expect(mostrar).toHaveAttribute("aria-expanded", "false");
      await user.click(mostrar);
      expect(screen.getAllByText("Ar-condicionado")).toHaveLength(3);
      await user.click(screen.getByRole("button", { name: "Ocultar os desativados" }));
      expect(screen.getAllByText("Ar-condicionado")).toHaveLength(2);
    });

    it("quem só vê a unidade não recebe o aviso de identificação", async () => {
      vi.mocked(listarEquipamentos).mockResolvedValue([
        equipamento(1, "Ar-condicionado"),
        equipamento(2, "Ar-condicionado"),
      ]);
      renderizar({ pode_gerir: false, pode_cuidar_da_planta: false });
      const user = userEvent.setup();
      await user.click(await screen.findByRole("button", { name: /^Consultório 1/ }));
      expect(await screen.findByText("Ar-condicionado 2")).toBeInTheDocument();
      expect(screen.queryByText(/sem\s+identificação/)).not.toBeInTheDocument();
    });
  });

  it("equipamento com ocorrência aberta mostra quantas e leva a Ocorrências (STC-1147)", async () => {
    const user = userEvent.setup();
    vi.mocked(listarEquipamentos).mockResolvedValue([
      {
        id: 20,
        sala: 5,
        tipo_equipamento: 11,
        tipo_equipamento_nome: "Maca",
        categoria: "mobiliario",
        identificacao: "",
        ativo: true,
        ordem: 1,
        ocorrencias_abertas: 2,
      },
    ]);
    renderizar();
    await user.click(await screen.findByRole("button", { name: /^Consultório 1/ }));

    expect(
      await screen.findByRole("link", { name: "Ver as 2 ocorrências abertas de Maca" }),
    ).toHaveAttribute("href", "/modulos/gestao-manutencao/ocorrencias?equipamento=20");
    expect(screen.getByText("2 ocorrências abertas")).toBeInTheDocument();
  });
});


describe("Nova sala e Editar sala em janela (STC-1113)", () => {
  it("Nova sala abre a janela com a lista atrás, a ajuda do tipo, e Cancelar fecha", async () => {
    const user = userEvent.setup();
    renderizar();
    await user.click(await screen.findByRole("button", { name: "Nova sala" }));

    const janela = await screen.findByRole("dialog", { name: "Nova sala" });
    // A lista de salas continua na tela, atrás da janela.
    expect(screen.getByText("Consultório 1", { selector: "span, p, h3, button *" })).toBeInTheDocument();
    expect(
      within(janela).getByText(/equipamentos padrão do tipo entram sugeridos/),
    ).toBeInTheDocument();

    await user.click(within(janela).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(criarSala).not.toHaveBeenCalled();
  });

  it("Editar sala abre a janela com o nome e salva sem sair da lista", async () => {
    vi.mocked(atualizarSala).mockResolvedValue({ ...SALA, nome: "Consultório Azul" });
    const user = userEvent.setup();
    renderizar();
    await user.click(await screen.findByRole("button", { name: "Editar Consultório 1" }));

    const janela = await screen.findByRole("dialog", { name: "Editar Consultório 1" });
    const nome = within(janela).getByLabelText("Nome da sala");
    expect(nome).toHaveValue("Consultório 1");
    await user.clear(nome);
    await user.type(nome, "Consultório Azul");
    await user.click(within(janela).getByRole("button", { name: "Salvar sala" }));

    expect(atualizarSala).toHaveBeenCalledWith(5, { nome: "Consultório Azul", tipo_sala: 1 });
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("salvando, a janela não fecha pelo Esc nem pelo X (análise de falhas)", async () => {
    let terminar: (sala: Sala) => void = () => {};
    vi.mocked(criarSala).mockReturnValue(
      new Promise<Sala>((resolve) => {
        terminar = resolve;
      }),
    );
    const user = userEvent.setup();
    renderizar();
    await user.click(await screen.findByRole("button", { name: "Nova sala" }));
    await user.type(screen.getByLabelText("Nome da sala"), "Consultório 2");
    await user.click(await screen.findByRole("combobox", { name: "Tipo de sala" }));
    await user.click(await screen.findByRole("option", { name: "Consultório" }));
    await user.click(screen.getByRole("button", { name: "Cadastrar sala" }));

    const janela = screen.getByRole("dialog");
    expect(within(janela).getByRole("button", { name: "Salvando..." })).toBeDisabled();
    expect(within(janela).queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await act(async () => terminar({ ...SALA, id: 6, nome: "Consultório 2" }));
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  async function cadastrar(user: ReturnType<typeof userEvent.setup>) {
    await user.click(await screen.findByRole("button", { name: "Nova sala" }));
    await user.type(screen.getByLabelText("Nome da sala"), "Consultório 2");
    await user.click(await screen.findByRole("combobox", { name: "Tipo de sala" }));
    await user.click(await screen.findByRole("option", { name: "Consultório" }));
    await user.click(screen.getByRole("button", { name: "Cadastrar sala" }));
  }

  it("com planta, o aviso da sala cadastrada oferece Marcar na planta, que leva a sala nova", async () => {
    const nova = { ...SALA, id: 6, nome: "Consultório 2" };
    vi.mocked(criarSala).mockResolvedValue(nova);
    vi.mocked(listarPlantas).mockResolvedValue([
      { id: 1, nome: "Térreo" },
    ] as unknown as Awaited<ReturnType<typeof listarPlantas>>);
    const marcar = vi.fn();
    const user = userEvent.setup();
    renderizar({}, marcar);
    await screen.findByText(/Fora da planta/);

    await cadastrar(user);

    await vi.waitFor(() => expect(toast.success).toHaveBeenCalled());
    const [texto, opcoes] = vi.mocked(toast.success).mock.calls.at(-1)!;
    expect(texto).toBe("Sala cadastrada.");
    const acao = (opcoes as { action: { label: string; onClick: () => void } }).action;
    expect(acao.label).toBe("Marcar na planta");
    acao.onClick();
    expect(marcar).toHaveBeenCalledWith(nova);
  });

  it("sem planta, o aviso não oferece Marcar na planta", async () => {
    vi.mocked(criarSala).mockResolvedValue({ ...SALA, id: 6, nome: "Consultório 2" });
    const user = userEvent.setup();
    renderizar({}, vi.fn());

    await cadastrar(user);

    await vi.waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(vi.mocked(toast.success).mock.calls.at(-1)).toEqual(["Sala cadastrada.", undefined]);
  });
});
