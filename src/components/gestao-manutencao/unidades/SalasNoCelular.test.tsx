import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SWRConfig } from "swr";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  Equipamento,
  PendenciasDaSala,
  Sala,
  UnidadeManutencaoDetalhe,
} from "@/types/gestaoManutencao";
import { pendenciasDaSala, SalasNoCelular } from "./SalasNoCelular";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/gestaoManutencao", async (original) => ({
  ...(await original<typeof import("@/lib/gestaoManutencao")>()),
  listarSalas: vi.fn(),
  listarEquipamentos: vi.fn(),
  listarTiposSala: vi.fn(),
  listarTiposEquipamento: vi.fn(),
  buscarInspecao: vi.fn(),
}));

import {
  buscarInspecao,
  listarEquipamentos,
  listarSalas,
  listarTiposEquipamento,
  listarTiposSala,
} from "@/lib/gestaoManutencao";

const DIA = 86_400_000;
const haDias = (dias: number) => new Date(Date.now() - dias * DIA).toISOString();

const SEM_PENDENCIA: PendenciasDaSala = {
  ocorrencias_abertas: 0,
  ocorrencia_mais_antiga: null,
  nao_conformes: 0,
  primeiro_nao_conforme: null,
  duracao_suspeita: null,
};

function sala(id: number, nome: string, dados: Partial<Sala> = {}): Sala {
  return {
    id,
    unidade: 1,
    tipo_sala: 1,
    tipo_sala_nome: "Consultório",
    nome,
    ativa: true,
    planta: null,
    area: null,
    situacao: "conforme",
    ultima_inspecao: { id: 100 + id, fim: haDias(2) },
    equipamentos_ativos: 1,
    itens_verificacao: 1,
    ordem: id,
    pendencias: SEM_PENDENCIA,
    ...dados,
  };
}

const COM_OCORRENCIA_NOVA = sala(1, "Copa", {
  situacao: "ocorrencia_aberta",
  pendencias: {
    ...SEM_PENDENCIA,
    ocorrencias_abertas: 1,
    ocorrencia_mais_antiga: { descricao: "Pia entupida.", aberta_em: haDias(3) },
  },
});
const COM_OCORRENCIA_ANTIGA = sala(2, "Sanitário", {
  situacao: "ocorrencia_aberta",
  pendencias: {
    ...SEM_PENDENCIA,
    ocorrencias_abertas: 2,
    ocorrencia_mais_antiga: { descricao: "Descarga com vazamento", aberta_em: haDias(8) },
  },
});
const NAO_CONFORME = sala(3, "Recepção", {
  situacao: "nao_conforme",
  pendencias: { ...SEM_PENDENCIA, nao_conformes: 1, primeiro_nao_conforme: "Cadeira 02 · Estofado" },
});
const SUSPEITA = sala(4, "Exame 05", {
  pendencias: {
    ...SEM_PENDENCIA,
    duracao_suspeita: { minutos: 1, responsavel: "Felipe", fim: haDias(1) },
  },
});
const SEM_INSPECAO = sala(5, "Cabine 01", { situacao: "sem_inspecao", ultima_inspecao: null });
const EM_DIA = sala(6, "DML");
const DESATIVADA = sala(7, "Depósito", { ativa: false, situacao: null });

function unidade(dados: Partial<UnidadeManutencaoDetalhe> = {}): UnidadeManutencaoDetalhe {
  return {
    id: 1,
    nome: "Centro",
    codigo: "CEN",
    ativa: true,
    perfil: null,
    responsavel: null,
    ultima_ronda: null,
    proxima_ronda: null,
    ocorrencias_abertas: 0,
    salas_duracao_suspeita: 1,
    pode_gerir: true,
    pode_fazer_surpresa: true,
    pode_cuidar_da_planta: true,
    responsavel_valido: true,
    tem_sala_ativa: true,
    opcoes_de_responsavel: { usuarios: [], prestadores: [] },
    ...dados,
  };
}

function renderizar(salas: Sala[], dados: Partial<UnidadeManutencaoDetalhe> = {}) {
  vi.mocked(listarSalas).mockResolvedValue(salas);
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <SalasNoCelular unidade={unidade(dados)} />
    </SWRConfig>,
  );
}

function nomesDosCartoes() {
  return screen
    .getAllByRole("listitem")
    .map((item) => item.querySelector("span")?.textContent ?? "");
}

beforeEach(() => {
  vi.mocked(listarEquipamentos).mockResolvedValue([
    {
      id: 30,
      sala: 2,
      tipo_equipamento: 10,
      tipo_equipamento_nome: "Ar-condicionado",
      categoria: "infraestrutura",
      identificacao: "",
      ativo: true,
      ordem: 0,
    } as unknown as Equipamento,
  ]);
  vi.mocked(listarTiposSala).mockResolvedValue([]);
  vi.mocked(listarTiposEquipamento).mockResolvedValue([]);
  vi.mocked(buscarInspecao).mockRejectedValue(new Error("sem inspeção no teste"));
});

describe("pendenciasDaSala (STC-1276)", () => {
  it("o cartão diz o tipo e há quanto tempo; a folha, qual é o problema", () => {
    const [ocorrencia] = pendenciasDaSala(COM_OCORRENCIA_NOVA);
    expect(ocorrencia.texto).toBe("1 ocorrência aberta · há 3 dias");
    expect(ocorrencia.detalhe).toBe("Pia entupida · há 3 dias");
    const [naoConforme] = pendenciasDaSala(NAO_CONFORME);
    expect(naoConforme.texto).toMatch(/^1 item não conforme · \d\d\/\d\d$/);
    expect(naoConforme.detalhe).toBe("Cadeira 02 · Estofado");
    expect(pendenciasDaSala(SUSPEITA)[0].texto).toMatch(/^Inspeção de 1 min · Felipe · \d\d\/\d\d$/);
    expect(pendenciasDaSala(SEM_INSPECAO)[0].texto).toBe("Nunca inspecionada");
    expect(pendenciasDaSala(EM_DIA)).toEqual([]);
    expect(pendenciasDaSala(DESATIVADA)).toEqual([]);
  });

  it("sem pendencias na resposta, só a situação da sala", () => {
    const antiga = { ...COM_OCORRENCIA_NOVA, pendencias: undefined };
    expect(pendenciasDaSala(antiga)).toEqual([
      { tipo: "ocorrencia", texto: "1 ocorrência aberta", quantidade: 1 },
    ]);
  });
});

describe("SalasNoCelular (STC-1276)", () => {
  it("as que pedem algo primeiro, na ordem das pendências e a ocorrência mais antiga antes", async () => {
    renderizar([EM_DIA, SEM_INSPECAO, SUSPEITA, NAO_CONFORME, COM_OCORRENCIA_NOVA, COM_OCORRENCIA_ANTIGA, DESATIVADA]);
    await screen.findByText("Sanitário");
    expect(nomesDosCartoes()).toEqual(["Sanitário", "Copa", "Recepção", "Exame 05", "Cabine 01"]);
    expect(screen.getByRole("button", { name: /^Sanitário/ })).toHaveTextContent(
      "2 ocorrências abertas · a mais antiga há 8 dias",
    );
  });

  it("sala com ocorrência sem data da mais antiga vai para o fim das ocorrências", async () => {
    const semData = sala(9, "Arquivo", {
      situacao: "ocorrencia_aberta",
      pendencias: { ...SEM_PENDENCIA, ocorrencias_abertas: 1, ocorrencia_mais_antiga: null },
    });
    renderizar([semData, COM_OCORRENCIA_NOVA, COM_OCORRENCIA_ANTIGA]);
    await screen.findByText("Arquivo");
    expect(nomesDosCartoes()).toEqual(["Sanitário", "Copa", "Arquivo"]);
  });

  it("falha nos equipamentos mostra o aviso com Tentar novamente na folha", async () => {
    const user = userEvent.setup();
    vi.mocked(listarEquipamentos).mockRejectedValueOnce(new Error("falhou"));
    renderizar([COM_OCORRENCIA_NOVA]);
    await user.click(await screen.findByRole("button", { name: /^Copa/ }));
    const folha = await screen.findByRole("dialog", { name: "Copa" });
    const aviso = await within(folha).findByText(/Não foi possível carregar os equipamentos/);
    await user.click(within(aviso).getByRole("button", { name: "Tentar novamente" }));
    expect(await within(folha).findByText("Ar-condicionado")).toBeInTheDocument();
  });

  it("falha na última inspeção mostra o aviso com Tentar novamente na folha", async () => {
    const user = userEvent.setup();
    renderizar([COM_OCORRENCIA_NOVA]);
    await user.click(await screen.findByRole("button", { name: /^Copa/ }));
    const folha = await screen.findByRole("dialog", { name: "Copa" });
    const aviso = await within(folha).findByText(/Não foi possível carregar a última inspeção/);
    expect(within(aviso).getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
  });

  it("Em dia e Desativadas ficam recolhidos; Ver abre", async () => {
    const user = userEvent.setup();
    renderizar([COM_OCORRENCIA_NOVA, EM_DIA, DESATIVADA]);
    await screen.findByText("Copa");
    expect(screen.queryByText("DML")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Em dia · 1/ }));
    expect(screen.getByRole("button", { name: /^DML/ })).toHaveTextContent(/Conforme · inspecionada/);
    await user.click(screen.getByRole("button", { name: /Desativadas · 1/ }));
    expect(screen.getByRole("button", { name: /^Depósito/ })).toHaveTextContent("Desativada");
  });

  it("fichas contam e filtram, uma por vez; tocar de novo volta para todas", async () => {
    const user = userEvent.setup();
    renderizar([COM_OCORRENCIA_NOVA, NAO_CONFORME, SEM_INSPECAO]);
    await screen.findByText("Copa");
    const fichas = screen.getByRole("group", { name: "Pendência" });
    const naoConforme = within(fichas).getByRole("button", { name: /Não conforme/ });
    expect(naoConforme).toHaveTextContent("1");
    await user.click(naoConforme);
    expect(nomesDosCartoes()).toEqual(["Recepção"]);
    await user.click(naoConforme);
    expect(nomesDosCartoes()).toEqual(["Copa", "Recepção", "Cabine 01"]);
  });

  it("quem não gere a unidade não tem a ficha Duração suspeita nem Nova sala", async () => {
    renderizar([COM_OCORRENCIA_NOVA], { pode_gerir: false, pode_cuidar_da_planta: false });
    await screen.findByText("Copa");
    const fichas = screen.getByRole("group", { name: "Pendência" });
    expect(within(fichas).queryByRole("button", { name: /Duração suspeita/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Nova sala/ })).not.toBeInTheDocument();
  });

  it("a busca acha também as salas em dia, sem o grupo recolhido", async () => {
    const user = userEvent.setup();
    renderizar([COM_OCORRENCIA_NOVA, EM_DIA]);
    await screen.findByText("Copa");
    expect(screen.getByRole("searchbox", { name: "Buscar sala pelo nome" })).toHaveAttribute(
      "placeholder",
      "Buscar sala · 2 salas",
    );
    await user.type(screen.getByRole("searchbox", { name: "Buscar sala pelo nome" }), "dml");
    expect(nomesDosCartoes()).toEqual(["DML"]);
  });

  it("tocar abre a folha de leitura com blocos titulados; Editar sala abre a folha de edição com os equipamentos", async () => {
    const user = userEvent.setup();
    renderizar([COM_OCORRENCIA_ANTIGA]);
    await user.click(await screen.findByRole("button", { name: /^Sanitário/ }));
    const folha = await screen.findByRole("dialog", { name: "Sanitário" });
    // Sem a inspeção (o teste não a carrega), o resumo da lista.
    expect(within(folha).getByText("Descarga com vazamento · há 8 dias")).toBeInTheDocument();
    expect(within(folha).getByRole("heading", { name: "2 ocorrências abertas" })).toBeInTheDocument();
    expect(within(folha).getByRole("heading", { name: "Equipamentos (1)" })).toBeInTheDocument();
    expect(within(folha).getByText("Ar-condicionado")).toBeInTheDocument();
    expect(within(folha).queryByRole("link", { name: "Ocorrências da sala" })).not.toBeInTheDocument();
    await user.click(within(folha).getByRole("button", { name: "Editar sala" }));
    const edicao = await screen.findByRole("dialog", { name: "Editar Sanitário" });
    expect(within(edicao).getByRole("button", { name: /Nome e tipo/ })).toBeInTheDocument();
    expect(await within(edicao).findByText("Ar-condicionado")).toBeInTheDocument();
  });
});
