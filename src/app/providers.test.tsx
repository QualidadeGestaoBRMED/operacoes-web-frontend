import { render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Providers } from "./providers";

/** BroadcastChannel como o do navegador (o jsdom não tem): o aviso chega a
 * todo canal com o mesmo nome, menos ao que enviou. */
class CanalDoNavegador extends EventTarget {
  static abertos: CanalDoNavegador[] = [];
  constructor(readonly name: string) {
    super();
    CanalDoNavegador.abertos.push(this);
  }
  postMessage(data: unknown) {
    for (const canal of CanalDoNavegador.abertos) {
      if (canal !== this && canal.name === this.name) {
        setTimeout(() => canal.dispatchEvent(new MessageEvent("message", { data })));
      }
    }
  }
  close() {}
}

afterEach(() => {
  vi.unstubAllGlobals();
  CanalDoNavegador.abertos = [];
});

function buscasDaSessao(fetch: ReturnType<typeof vi.fn>) {
  return fetch.mock.calls.filter(([url]) => String(url).endsWith("/api/auth/session")).length;
}

describe("Providers (STC-1114)", () => {
  it("busca a sessão uma vez só ao abrir a página, e avisa as outras abas", async () => {
    const fetch = vi.fn(async () =>
      Response.json({ user: { name: "Felipe" }, expires: "2099-01-01T00:00:00Z" }),
    );
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("BroadcastChannel", CanalDoNavegador);
    const outraAba = new CanalDoNavegador("next-auth");
    const avisos: unknown[] = [];
    outraAba.addEventListener("message", (evento) => avisos.push((evento as MessageEvent).data));

    render(
      <Providers>
        <div />
      </Providers>,
    );

    await waitFor(() => expect(avisos).toHaveLength(1));
    // O aviso às outras abas não volta para esta (next-auth corrigido em
    // patches/): sem a correção, esta aba buscava a sessão de novo.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(buscasDaSessao(fetch)).toBe(1);
  });
});
