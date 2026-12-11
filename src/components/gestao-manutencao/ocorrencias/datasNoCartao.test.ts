import { describe, expect, it } from "vitest";
import { dataDaRondaNoCartao } from "./datasNoCartao";

describe("dataDaRondaNoCartao (STC-1277)", () => {
  // Sexta-feira, 11/12/2026.
  const hoje = "2026-12-11";

  it("hoje, ontem e amanhã em palavras", () => {
    expect(dataDaRondaNoCartao("2026-12-11", hoje)).toBe("hoje");
    expect(dataDaRondaNoCartao("2026-12-10", hoje)).toBe("ontem");
    expect(dataDaRondaNoCartao("2026-12-12", hoje)).toBe("amanhã");
  });

  it("até 6 dias antes ou depois, o dia por extenso", () => {
    expect(dataDaRondaNoCartao("2026-12-09", hoje)).toBe("quarta-feira");
    expect(dataDaRondaNoCartao("2026-12-05", hoje)).toBe("sábado");
    expect(dataDaRondaNoCartao("2026-12-14", hoje)).toBe("segunda-feira");
    expect(dataDaRondaNoCartao("2026-12-17", hoje)).toBe("quinta-feira");
  });

  it("mais longe, a data sem o dia da semana; o ano só se for outro", () => {
    expect(dataDaRondaNoCartao("2026-12-04", hoje)).toBe("04/12");
    expect(dataDaRondaNoCartao("2026-12-18", hoje)).toBe("18/12");
    expect(dataDaRondaNoCartao("2025-12-10", hoje)).toBe("10/12/2025");
  });

  it("na virada do ano, ontem e o dia por extenso valem entre anos", () => {
    expect(dataDaRondaNoCartao("2026-12-31", "2027-01-01")).toBe("ontem");
    expect(dataDaRondaNoCartao("2026-12-28", "2027-01-02")).toBe("segunda-feira");
    expect(dataDaRondaNoCartao("2026-12-20", "2027-01-02")).toBe("20/12/2026");
  });
});
