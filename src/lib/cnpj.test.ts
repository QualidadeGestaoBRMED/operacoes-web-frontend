import { describe, expect, it } from "vitest";
import { cnpjValido, formatarCnpj } from "./cnpj";

describe("cnpj", () => {
  it("formata enquanto é digitado e corta no 14º dígito", () => {
    expect(formatarCnpj("11")).toBe("11");
    expect(formatarCnpj("11222")).toBe("11.222");
    expect(formatarCnpj("11222333")).toBe("11.222.333");
    expect(formatarCnpj("112223330001")).toBe("11.222.333/0001");
    expect(formatarCnpj("11.222.333/0001-8199")).toBe("11.222.333/0001-81");
  });

  it("confere os dígitos verificadores", () => {
    expect(cnpjValido("11.222.333/0001-81")).toBe(true);
    expect(cnpjValido("11222333000181")).toBe(true);
    expect(cnpjValido("11.222.333/0001-82")).toBe(false);
    expect(cnpjValido("11.222.333/0001")).toBe(false);
    expect(cnpjValido("00.000.000/0000-00")).toBe(false);
  });
});
