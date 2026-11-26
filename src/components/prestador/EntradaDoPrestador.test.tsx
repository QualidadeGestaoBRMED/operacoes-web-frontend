import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signIn } from "next-auth/react";
import { EntradaDoPrestador } from "./EntradaDoPrestador";

vi.mock("next-auth/react", () => ({ signIn: vi.fn() }));

const fetchMock = vi.fn();
const original = window.location;
let assign: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  assign = vi.fn();
  Object.defineProperty(window, "location", { configurable: true, value: { ...original, assign } });
});

afterEach(() => {
  Object.defineProperty(window, "location", { configurable: true, value: original });
});

async function irAoFormulario() {
  const usuario = userEvent.setup();
  render(<EntradaDoPrestador sala="abc" />);
  await usuario.click(screen.getByRole("button", { name: /sou prestador/ }));
  await usuario.type(screen.getByLabelText("Código de acesso"), "4wu9a3qh");
  await usuario.type(screen.getByLabelText("Senha"), "teste234");
  return usuario;
}

describe("EntradaDoPrestador (STC-1045)", () => {
  it("quem é da BR MED entra com o Google e volta para a sala", async () => {
    render(<EntradaDoPrestador sala="abc" />);
    await userEvent.setup().click(screen.getByRole("button", { name: /entrar com o Google/ }));
    expect(signIn).toHaveBeenCalledWith("google", {
      redirectTo: "/modulos/gestao-manutencao/sala/abc",
    });
  });

  it("o prestador entra com código e senha (em maiúsculas) e vai para a sala", async () => {
    fetchMock.mockResolvedValue(Response.json({ prestador: { id: 2, nome: "Clima" } }));
    const usuario = await irAoFormulario();
    await usuario.click(screen.getByRole("button", { name: "Entrar" }));

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      codigo: "4WU9A3QH",
      senha: "TESTE234",
      aceite_termo: false,
    });
    expect(assign).toHaveBeenCalledWith("/prestador/sala/abc");
  });

  it("ao trocar de etapa, o foco vai para o título da nova", async () => {
    const usuario = userEvent.setup();
    render(<EntradaDoPrestador sala="abc" />);
    await usuario.click(screen.getByRole("button", { name: /sou prestador/ }));
    expect(screen.getByRole("heading", { name: "Entrar como prestador" })).toHaveFocus();
    await usuario.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByRole("heading", { name: "Você é da BR MED?" })).toHaveFocus();
  });

  it("o termo pedido some quando o código muda", async () => {
    fetchMock.mockResolvedValueOnce(
      Response.json({ aceite_termo: ["Aceite o termo."] }, { status: 400 }),
    );
    const usuario = await irAoFormulario();
    await usuario.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByText("Termo de uso (primeiro acesso)")).toBeInTheDocument();

    await usuario.type(screen.getByLabelText("Código de acesso"), "X");
    expect(screen.queryByText("Termo de uso (primeiro acesso)")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeEnabled();
  });

  it("primeiro acesso: pede o termo e só entra com ele aceito", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ aceite_termo: ["Aceite o termo."] }, { status: 400 }))
      .mockResolvedValueOnce(Response.json({ prestador: { id: 2, nome: "Clima" } }));
    const usuario = await irAoFormulario();
    await usuario.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByText("Termo de uso (primeiro acesso)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeDisabled();
    await usuario.click(screen.getByLabelText("Li e aceito o termo de uso."));
    await usuario.click(screen.getByRole("button", { name: "Entrar" }));

    expect(JSON.parse(fetchMock.mock.calls[1][1].body).aceite_termo).toBe(true);
    expect(assign).toHaveBeenCalledWith("/prestador/sala/abc");
  });

  it("recusa: mostra a mensagem do servidor (a mesma para código e senha)", async () => {
    fetchMock.mockResolvedValue(
      Response.json({ detail: "Código de acesso ou senha incorretos." }, { status: 401 }),
    );
    const usuario = await irAoFormulario();
    await usuario.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByText("Código de acesso ou senha incorretos.")).toBeInTheDocument();
    expect(assign).not.toHaveBeenCalled();
  });

  it("limite por aparelho: pede para esperar", async () => {
    fetchMock.mockResolvedValue(Response.json({ detail: "Throttled" }, { status: 429 }));
    const usuario = await irAoFormulario();
    await usuario.click(screen.getByRole("button", { name: "Entrar" }));
    expect(await screen.findByText(/Espere um minuto/)).toBeInTheDocument();
  });
});
