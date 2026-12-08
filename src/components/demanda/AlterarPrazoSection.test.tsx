import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAtualizarDemanda } from "@/hooks/useDemandaMutations";
import { criarDemanda } from "@/test-utils/fixtures";
import { AlterarPrazoSection } from "./AlterarPrazoSection";

vi.mock("@/hooks/useDemandaMutations", () => ({ useAtualizarDemanda: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const atualizar = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  atualizar.mockResolvedValue(undefined);
  vi.mocked(useAtualizarDemanda).mockReturnValue({
    atualizar,
    isLoading: false,
    error: undefined,
    mensagemErro: null,
  } as unknown as ReturnType<typeof useAtualizarDemanda>);
});

describe("AlterarPrazoSection (STC-1134)", () => {
  it("envia só a data prevista nova", async () => {
    const user = userEvent.setup();
    render(<AlterarPrazoSection demandaId={criarDemanda().id} prazo="2026-11-26" />);

    await user.click(screen.getByRole("button", { name: "Alterar prazo" }));
    const campo = screen.getByLabelText("Novo prazo");
    await user.clear(campo);
    await user.type(campo, "2026-12-03");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(atualizar).toHaveBeenCalledWith({ data_prevista: "2026-12-03" });
  });

  it("não salva a mesma data", async () => {
    const user = userEvent.setup();
    render(<AlterarPrazoSection demandaId={criarDemanda().id} prazo="2026-11-26" />);

    await user.click(screen.getByRole("button", { name: "Alterar prazo" }));

    expect(screen.getByRole("button", { name: "Salvar" })).toBeDisabled();
  });

  it("avisa a tela de origem depois de salvar (STC-1159)", async () => {
    const user = userEvent.setup();
    const onAlterado = vi.fn();
    render(<AlterarPrazoSection demandaId={1800} prazo="2026-12-01" onAlterado={onAlterado} />);

    await user.click(screen.getByRole("button", { name: "Alterar prazo" }));
    const campo = screen.getByLabelText("Novo prazo");
    await user.clear(campo);
    await user.type(campo, "2026-12-05");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(useAtualizarDemanda).toHaveBeenCalledWith(1800);
    expect(onAlterado).toHaveBeenCalled();
  });

  it("flutuante: edita num popover com o prazo atual e fecha ao salvar", async () => {
    const user = userEvent.setup();
    const onAlterado = vi.fn();
    render(
      <AlterarPrazoSection demandaId={1800} prazo="2026-12-01" onAlterado={onAlterado} flutuante />,
    );

    await user.click(screen.getByRole("button", { name: "Alterar prazo" }));
    expect(screen.getByText("Atual: 01/12/2026")).toBeInTheDocument();
    const campo = screen.getByLabelText("Novo prazo");
    await user.clear(campo);
    await user.type(campo, "2026-12-05");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(atualizar).toHaveBeenCalledWith({ data_prevista: "2026-12-05" });
    expect(onAlterado).toHaveBeenCalled();
    expect(screen.queryByLabelText("Novo prazo")).not.toBeInTheDocument();
  });
});
