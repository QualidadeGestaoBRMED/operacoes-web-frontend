import { describe, expect, it } from "vitest";
import type { UnidadeManutencao } from "@/types/gestaoManutencao";
import { textoDasRondas } from "./UnidadesEmCartoes";

function unidade(campos: Partial<UnidadeManutencao>): UnidadeManutencao {
  return {
    ultima_ronda: null,
    proxima_ronda: null,
    perfil: { ativo: true },
    ...campos,
  } as unknown as UnidadeManutencao;
}

describe("textoDasRondas", () => {
  it("última e próxima", () => {
    expect(textoDasRondas(unidade({ ultima_ronda: "2025-12-04", proxima_ronda: "2025-12-08" }))).toBe(
      "Última ronda 04/12/2025 · próxima 08/12/2025",
    );
  });

  it("sem próxima: perfil ativo diz que não há programada; desativado mostra só a última", () => {
    expect(textoDasRondas(unidade({ ultima_ronda: "2025-12-04" }))).toBe(
      "Última ronda 04/12/2025 · sem próxima programada",
    );
    expect(
      textoDasRondas(
        unidade({ ultima_ronda: "2025-12-04", perfil: { ativo: false } as UnidadeManutencao["perfil"] }),
      ),
    ).toBe("Última ronda 04/12/2025");
    expect(textoDasRondas(unidade({ ultima_ronda: "2025-12-04", perfil: null }))).toBe(
      "Última ronda 04/12/2025",
    );
  });

  it("sem última: a próxima, ou nenhuma ronda ainda", () => {
    expect(textoDasRondas(unidade({ proxima_ronda: "2025-12-08" }))).toBe("Próxima ronda 08/12/2025");
    expect(textoDasRondas(unidade({}))).toBe("Nenhuma ronda ainda");
  });
});
