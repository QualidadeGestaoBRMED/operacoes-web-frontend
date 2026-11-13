import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UnidadeManutencaoDetalhe } from "@/types/gestaoManutencao";
import { DetalheUnidadeModal } from "./DetalheUnidadeModal";

const dados = vi.hoisted(() => ({ unidade: null as unknown }));
vi.mock("@/hooks/useGestaoManutencao", () => ({
  useUnidadeManutencao: () => ({
    unidade: dados.unidade,
    isLoading: false,
    mensagemErro: null,
    recarregar: vi.fn(),
    salvarPerfil: vi.fn(),
  }),
}));
vi.mock("./AbaSalasEquipamentos", () => ({ AbaSalasEquipamentos: () => <div>aba salas</div> }));
vi.mock("./AbaPerfilManutencao", () => ({ AbaPerfilManutencao: () => <div>aba perfil</div> }));

const PERFIL = {
  modelo_atendimento: "fixo" as const,
  responsavel_usuario: 7,
  responsavel_prestador: null,
  tipo_frequencia: "dias_semana" as const,
  dias_semana: [0],
  intervalo_dias: null,
  ativo: true,
};

function unidade(extra: Partial<UnidadeManutencaoDetalhe>): UnidadeManutencaoDetalhe {
  return {
    id: 1,
    nome: "Niterói",
    codigo: "NIT",
    ativa: true,
    perfil: PERFIL,
    responsavel: { id: 7, nome: "Carlos Souza" },
    ultima_ronda: null,
    proxima_ronda: null,
    ocorrencias_abertas: 0,
    salas_duracao_suspeita: 0,
    pode_gerir: true,
    responsavel_valido: true,
    tem_sala_ativa: true,
    opcoes_de_responsavel: { usuarios: [], prestadores: [] },
    ...extra,
  };
}

function abaAberta() {
  return screen.getByRole("tab", { selected: true });
}

beforeEach(() => {
  dados.unidade = null;
});

describe("Detalhe da Unidade: aba que abre (STC-1089)", () => {
  it("com o responsável que não vale mais, quem gere começa pelo Perfil", () => {
    dados.unidade = unidade({ responsavel_valido: false });
    render(<DetalheUnidadeModal unidadeId={1} onFechar={vi.fn()} />);
    expect(abaAberta()).toHaveTextContent("Perfil de manutenção");
  });

  it("com tudo em ordem, começa por Salas e equipamentos", () => {
    dados.unidade = unidade({});
    render(<DetalheUnidadeModal unidadeId={1} onFechar={vi.fn()} />);
    expect(abaAberta()).toHaveTextContent("Salas e equipamentos");
  });

  it("quem só consulta começa por Salas, mesmo com o responsável que não vale", () => {
    dados.unidade = unidade({ responsavel_valido: false, pode_gerir: false });
    render(<DetalheUnidadeModal unidadeId={1} onFechar={vi.fn()} />);
    expect(abaAberta()).toHaveTextContent("Salas e equipamentos");
  });
});
