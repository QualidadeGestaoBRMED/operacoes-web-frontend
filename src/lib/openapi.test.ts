import { describe, expect, it, vi } from "vitest";
import {
  agruparOperacoesPorTag,
  apenasOperacoesDeLeitura,
  cabecalhosRecursoParaLista,
  corpoDaOperacao,
  labelRecurso,
  temNomeEscrito,
  nomeDoRef,
  operacoesComCabecalhoDeRecurso,
  recursoDoPath,
  resolverSchema,
  respostaDeSucesso,
} from "./openapi";
import type { OperacaoDoc } from "./openapi";
import type { OpenApiDocument } from "@/types/openapi";

// Fixture reduzida, mas com as mesmas formas reais observadas no schema do
// backend (allOf:[{$ref}] pra campo aninhado readOnly, enum com $ref
// próprio, requestBody/responses em application/json) -- não é o schema
// completo, só o suficiente pra exercitar cada função.
const DOC: OpenApiDocument = {
  openapi: "3.0.3",
  info: { title: "Atlas", version: "1" },
  tags: [
    { name: "Plataforma", description: "..." },
    { name: "Legalização", description: "..." },
  ],
  paths: {
    "/api/plataforma/unidades/": {
      get: {
        operationId: "unidades_list",
        summary: "Listar unidades",
        tags: ["Plataforma"],
        responses: {
          "200": {
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Unidade" },
              },
            },
          },
        },
      },
    },
    "/api/modulos/legalizacao/documentos/{id}/": {
      get: {
        operationId: "documentos_retrieve",
        summary: "Detalhar documento",
        tags: ["Legalização"],
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          "200": {
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/DocumentoUnidadeRead" },
              },
            },
          },
          "404": { description: "Não encontrado." },
        },
      },
      patch: {
        operationId: "documentos_partial_update",
        summary: "Atualizar documento",
        tags: ["Legalização"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/DocumentoUnidadeWrite" },
            },
          },
        },
        responses: { "200": { description: "" } },
      },
    },
  },
  components: {
    schemas: {
      Unidade: {
        type: "object",
        properties: {
          id: { type: "integer", readOnly: true },
          nome: { type: "string" },
        },
        required: ["id", "nome"],
      },
      StatusEnum: {
        type: "string",
        enum: ["vencido", "regular"],
      },
      DocumentoUnidadeRead: {
        type: "object",
        properties: {
          id: { type: "integer", readOnly: true },
          status: { $ref: "#/components/schemas/StatusEnum" },
          unidade: {
            allOf: [{ $ref: "#/components/schemas/Unidade" }],
            readOnly: true,
          },
        },
        required: ["id", "unidade"],
      },
      DocumentoUnidadeWrite: {
        type: "object",
        properties: { status: { $ref: "#/components/schemas/StatusEnum" } },
        required: ["status"],
      },
    },
  },
};

describe("agruparOperacoesPorTag", () => {
  it("agrupa por tag na ordem de doc.tags, não alfabética", () => {
    const grupos = agruparOperacoesPorTag(DOC);
    expect(Array.from(grupos.keys())).toEqual(["Plataforma", "Legalização"]);
  });

  it("cada operação (método+path) vira uma entrada, GET e PATCH do mesmo path separados", () => {
    const grupos = agruparOperacoesPorTag(DOC);
    const legalizacao = grupos.get("Legalização")!;
    expect(legalizacao).toHaveLength(2);
    expect(legalizacao.map((o) => o.metodo)).toEqual(["get", "patch"]);
  });

  it("id vem do operationId", () => {
    const grupos = agruparOperacoesPorTag(DOC);
    expect(grupos.get("Plataforma")![0].id).toBe("unidades_list");
  });
});

describe("apenasOperacoesDeLeitura", () => {
  it("mantém só GET, remove POST/PUT/PATCH/DELETE de cada tag", () => {
    const grupos = agruparOperacoesPorTag(DOC);
    const filtrados = apenasOperacoesDeLeitura(grupos);
    expect(filtrados.get("Legalização")!.map((o) => o.metodo)).toEqual(["get"]);
  });

  it("tag sem nenhum GET vira lista vazia, não some do Map", () => {
    const grupos = new Map([
      [
        "SóEscrita",
        [
          {
            id: "a",
            metodo: "post" as const,
            path: "/x/",
            tag: "SóEscrita",
            recurso: "x",
            operation: {},
          },
        ],
      ],
    ]);
    const filtrados = apenasOperacoesDeLeitura(grupos);
    expect(filtrados.get("SóEscrita")).toEqual([]);
  });
});

describe("resolverSchema / nomeDoRef", () => {
  it("resolve $ref direto", () => {
    const resolvido = resolverSchema(DOC, {
      $ref: "#/components/schemas/Unidade",
    });
    expect(resolvido?.properties?.nome).toBeDefined();
  });

  it("resolve allOf:[{$ref}] (padrão de campo aninhado readOnly) e preserva readOnly de fora", () => {
    const campoUnidade =
      DOC.components!.schemas!.DocumentoUnidadeRead.properties!.unidade;
    const resolvido = resolverSchema(DOC, campoUnidade);
    expect(resolvido?.properties?.nome).toBeDefined();
    expect(resolvido?.readOnly).toBe(true);
  });

  it("nomeDoRef extrai o nome do schema tanto de $ref quanto de allOf", () => {
    expect(nomeDoRef({ $ref: "#/components/schemas/Unidade" })).toBe("Unidade");
    expect(
      nomeDoRef({ allOf: [{ $ref: "#/components/schemas/Unidade" }] }),
    ).toBe("Unidade");
    expect(nomeDoRef({ type: "string" })).toBeNull();
  });
});

describe("corpoDaOperacao", () => {
  it("null quando a operação não tem requestBody (GET)", () => {
    const operacao = DOC.paths["/api/plataforma/unidades/"].get!;
    expect(corpoDaOperacao(operacao)).toBeNull();
  });

  it("retorna o schema e required quando tem requestBody (PATCH)", () => {
    const operacao =
      DOC.paths["/api/modulos/legalizacao/documentos/{id}/"].patch!;
    const corpo = corpoDaOperacao(operacao);
    expect(corpo?.required).toBe(true);
    expect(nomeDoRef(corpo!.schema)).toBe("DocumentoUnidadeWrite");
  });
});

describe("respostaDeSucesso", () => {
  it("pega a 1ª resposta 2xx, não uma 4xx", () => {
    const operacao =
      DOC.paths["/api/modulos/legalizacao/documentos/{id}/"].get!;
    const info = respostaDeSucesso(operacao);
    expect(info?.status).toBe("200");
    expect(nomeDoRef(info!.response!)).toBe("DocumentoUnidadeRead");
  });

  it("null quando não há resposta 2xx nenhuma", () => {
    const operacao = { responses: { "404": { description: "..." } } };
    expect(respostaDeSucesso(operacao)).toBeNull();
  });
});

describe("recursoDoPath", () => {
  it("pula 'modulos/<slug>' e pega o segmento seguinte", () => {
    expect(
      recursoDoPath("/api/modulos/gestao-demandas/tipos-gestao/{id}/"),
    ).toBe("tipos-gestao");
  });

  it("sem 'modulos', pega o 2º segmento (ex. plataforma/<recurso>)", () => {
    expect(recursoDoPath("/api/plataforma/unidades/")).toBe("unidades");
  });
});

describe("labelRecurso", () => {
  it("usa o rótulo com acento/plural certo quando conhecido", () => {
    expect(labelRecurso("tipos-gestao")).toBe("Tipos de gestão");
    expect(labelRecurso("notificacoes")).toBe("Notificações");
  });

  it("humaniza (capitaliza + troca hífen por espaço) quando desconhecido", () => {
    expect(labelRecurso("novo-recurso")).toBe("Novo Recurso");
  });
});

// Os recursos com consulta (GET) no schema da API em 01/12/2026 (STC-1168),
// com a regra de `recursoDoPath`. Recurso novo no backend entra aqui junto
// com o nome dele em LABEL_RECURSO; até lá, a página avisa no console em
// desenvolvimento.
const RECURSOS_DO_SCHEMA = [
  "absenteismo", "acessos", "alertas", "categorias", "colaboradores", "dashboard",
  "demandas", "documentos", "equipes", "etiquetas", "ferias", "horas-extras",
  "importacoes", "indicadores", "inspecoes-sala", "lotes-renovacao", "me", "modulos",
  "notificacoes", "ocorrencias", "parametros", "perfis", "permissoes-usuario", "plantas",
  "prestadores", "processos-renovacao", "push", "recorrencia", "regras", "regua-ferias",
  "resumo", "rondas", "salas", "setores", "tipos-documento", "tipos-equipamento",
  "tipos-gestao", "tipos-sala", "unidades", "unidades-manutencao", "usuarios",
];

describe("nomes dos recursos do schema (STC-1168)", () => {
  it("todo recurso do schema tem nome escrito, nenhum no automático", () => {
    expect(RECURSOS_DO_SCHEMA.filter((recurso) => !temNomeEscrito(recurso))).toEqual([]);
  });

  it("os nomes de RH e Manutenção com acento", () => {
    expect(labelRecurso("inspecoes-sala")).toBe("Inspeções de sala");
    expect(labelRecurso("unidades-manutencao")).toBe("Unidades de manutenção");
    expect(labelRecurso("regua-ferias")).toBe("Régua de férias");
    expect(labelRecurso("absenteismo")).toBe("Absenteísmo");
    expect(labelRecurso("lotes-renovacao")).toBe("Lotes de renovação");
  });

  it("em desenvolvimento, recurso sem nome avisa no console uma vez só", () => {
    vi.stubEnv("NODE_ENV", "development");
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      labelRecurso("recurso-sem-nome");
      labelRecurso("recurso-sem-nome");
      labelRecurso("rondas");
      expect(aviso).toHaveBeenCalledTimes(1);
      expect(aviso.mock.calls[0][0]).toContain('"recurso-sem-nome"');
    } finally {
      aviso.mockRestore();
      vi.unstubAllEnvs();
    }
  });

  it("nome automático só para o que não está na lista", () => {
    expect(temNomeEscrito("novo-recurso")).toBe(false);
    // Herdado de Object não conta como nome escrito.
    expect(temNomeEscrito("toString")).toBe(false);
  });
});

describe("operacoesComCabecalhoDeRecurso", () => {
  function operacao(id: string, recurso: string): OperacaoDoc {
    return { id, metodo: "get", path: "/x/", tag: "X", recurso, operation: {} };
  }

  it("grupo pequeno (<= limiar) não ganha cabeçalho nenhum", () => {
    const grupos = new Map([
      ["Pequeno", [operacao("a", "x"), operacao("b", "y")]],
    ]);
    expect(operacoesComCabecalhoDeRecurso(grupos)).toEqual(new Set());
  });

  it("grupo grande ganha cabeçalho só na 1ª operação de cada recurso novo", () => {
    const operacoes = Array.from({ length: 11 }, (_, i) =>
      operacao(`op${i}`, i < 6 ? "recursoA" : "recursoB"),
    );
    const grupos = new Map([["Grande", operacoes]]);
    expect(operacoesComCabecalhoDeRecurso(grupos)).toEqual(
      new Set(["op0", "op6"]),
    );
  });
});

describe("cabecalhosRecursoParaLista", () => {
  function operacao(id: string, recurso: string): OperacaoDoc {
    return { id, metodo: "get", path: "/x/", tag: "X", recurso, operation: {} };
  }

  it("elegivel=false não ganha cabeçalho nenhum, mesmo com múltiplos recursos", () => {
    const operacoes = [operacao("a", "x"), operacao("b", "y")];
    expect(cabecalhosRecursoParaLista(operacoes, false)).toEqual(new Set());
  });

  it("elegivel=true marca a 1ª operação de cada recurso novo, mesmo numa lista curta", () => {
    // Achado no code review da STC-397: a navegação lateral precisa disso
    // sobre uma lista JÁ FILTRADA por busca (poucos itens), de uma tag que
    // é grande o bastante (>LIMIAR_SUBGRUPO_RECURSO) na lista COMPLETA --
    // "elegível" precisa vir de fora, não do tamanho da lista recebida
    // aqui, senão a busca faria os cabeçalhos sumirem.
    const operacoes = [operacao("op3", "recursoA")];
    expect(cabecalhosRecursoParaLista(operacoes, true)).toEqual(
      new Set(["op3"]),
    );
  });
});
