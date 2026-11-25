"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Repeat, X } from "lucide-react";
import { CabecalhoOrdenavel } from "@/components/CabecalhoOrdenavel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useHojeDasRondas, useUnidadesManutencao } from "@/hooks/useGestaoManutencao";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useRecorrencia } from "@/hooks/useOcorrenciasManutencao";
import { ROTA_OCORRENCIAS } from "@/lib/ocorrenciasManutencao";
import { ROTULO_CATEGORIA, somarDias } from "@/lib/gestaoManutencao";
import { ordenarPor, proximaOrdenacao, type Ordenacao } from "@/lib/ordenacao";
import { cn } from "@/lib/utils";
import type {
  CategoriaEquipamento,
  RecorrenciaPorEquipamento,
  RecorrenciaPorSala,
  RecorrenciaPorUnidade,
} from "@/types/gestaoManutencao";

const TODAS = "todas";
/** Mesmo padrão da API: os últimos 30 dias, hoje incluído. */
const DIAS_DO_PADRAO = 30;
const PERIODO_MAXIMO_DIAS = 366;

const CLASSE_TH =
  "sticky top-0 z-10 border-b border-border bg-muted px-3 py-2.5 text-left text-[13px] font-bold tracking-wide text-muted-foreground uppercase";

function numeroDaUrl(valor: string | null): number | null {
  if (!valor || !/^\d+$/.test(valor)) return null;
  return Number(valor);
}

function dataDaUrl(valor: string | null): string | null {
  return valor && /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : null;
}

function diasEntre(de: string, ate: string): number {
  const [a1, m1, d1] = de.split("-").map(Number);
  const [a2, m2, d2] = ate.split("-").map(Number);
  return (Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000;
}

function CampoDeData({
  id,
  rotulo,
  valor,
  onChange,
  invalido,
}: {
  id: string;
  rotulo: string;
  valor: string;
  onChange: (valor: string) => void;
  invalido: boolean;
}) {
  return (
    <div
      className={cn(
        "flex h-8 w-[calc(50%-6px)] items-center gap-1.5 rounded-md border border-input bg-transparent px-3 shadow-xs sm:w-auto",
        invalido && "border-destructive",
      )}
    >
      <Label htmlFor={id} className="shrink-0 text-xs whitespace-nowrap text-muted-foreground">
        {rotulo}
      </Label>
      <Input
        id={id}
        type="date"
        value={valor}
        onChange={(evento) => onChange(evento.target.value)}
        aria-invalid={invalido || undefined}
        className="h-full w-full min-w-0 border-0 bg-transparent p-0 text-xs shadow-none focus-visible:ring-0 aria-invalid:ring-0"
      />
    </div>
  );
}

interface ColunaDaRecorrencia<T, Campo extends string> {
  campo: Campo;
  rotulo: string;
  /** Vazia: a coluna fica com o que sobra. A de números tem largura fixa,
   * que cabe "Ocorrências" com a seta de ordenação. */
  largura: string;
  chave: (item: T) => string | number;
  celula: (item: T) => React.ReactNode;
}

/**
 * Um agrupamento da recorrência. Vem da API da maior quantidade para a
 * menor; o cabeçalho reordena, e o terceiro clique volta a essa ordem. A
 * linha abre a lista de Ocorrências filtrada por ela. A tabela cresce com as
 * linhas e só rola quando passa da altura da tela.
 */
function TabelaDaRecorrencia<T, Campo extends string>({
  titulo,
  itens,
  colunas,
  idDe,
  rotaDe,
  carregando,
  rolagemNaPagina,
}: {
  titulo: string;
  itens: T[];
  colunas: ColunaDaRecorrencia<T, Campo>[];
  idDe: (item: T) => number;
  rotaDe: (item: T) => string;
  carregando: boolean;
  rolagemNaPagina: boolean;
}) {
  const router = useRouter();
  const [ordenacao, setOrdenacao] = useState<Ordenacao<Campo> | null>(null);
  const linhas = useMemo(
    () =>
      ordenarPor(
        itens,
        ordenacao,
        Object.fromEntries(colunas.map((coluna) => [coluna.campo, coluna.chave])) as Record<
          Campo,
          (item: T) => string | number
        >,
      ),
    [itens, ordenacao, colunas],
  );
  return (
    <section
      aria-label={titulo}
      className={cn("flex min-w-0 flex-col gap-2", !rolagemNaPagina && "min-h-0")}
    >
      <h2 className="text-[13px] font-semibold text-foreground">{titulo}</h2>
      <div
        className={cn(
          "flex flex-col overflow-hidden rounded-lg border border-border bg-card",
          !rolagemNaPagina && "min-h-0",
        )}
      >
        <div className={cn("scrollbar-discreta min-h-0 min-w-0", !rolagemNaPagina && "overflow-auto")}>
          <table className="w-full table-fixed border-separate border-spacing-0">
            <thead>
              <tr>
                {colunas.map((coluna) => (
                  <CabecalhoOrdenavel
                    key={coluna.campo}
                    campo={coluna.campo}
                    rotulo={coluna.rotulo}
                    ordenacao={ordenacao}
                    onOrdenar={(campo) => setOrdenacao((atual) => proximaOrdenacao(atual, campo))}
                    className={cn(CLASSE_TH, coluna.largura)}
                  />
                ))}
              </tr>
            </thead>
            <tbody>
              {carregando ? (
                Array.from({ length: 4 }, (_, indice) => (
                  <tr key={indice}>
                    {colunas.map((coluna) => (
                      <td key={coluna.campo} className="border-b border-border p-3">
                        <Skeleton className="h-4 w-16" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : linhas.length === 0 ? (
                <tr>
                  <td colSpan={colunas.length} className="px-4 py-8">
                    <div className="flex flex-col items-center gap-2 text-center text-muted-foreground">
                      <Repeat aria-hidden className="size-6" />
                      <span className="text-[13px]">Nenhuma ocorrência no período.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                linhas.map((item) => (
                  <tr
                    key={idDe(item)}
                    onClick={() => router.push(rotaDe(item))}
                    className="cursor-pointer transition-colors hover:bg-secondary/5 [&>td]:border-b [&>td]:border-border last:[&>td]:border-b-0"
                  >
                    {colunas.map((coluna, indice) => (
                      <td key={coluna.campo} className="px-3 py-2.5 align-top">
                        {/* O link no nome leva o teclado e o leitor de tela;
                            o clique no resto da linha faz o mesmo. */}
                        {indice === 0 ? (
                          <Link
                            href={rotaDe(item)}
                            onClick={(evento) => evento.stopPropagation()}
                            className="block min-w-0 rounded focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                          >
                            {coluna.celula(item)}
                          </Link>
                        ) : (
                          coluna.celula(item)
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function Nome({ nome, detalhe }: { nome: string; detalhe?: string }) {
  return (
    <>
      <span className="block truncate text-sm font-medium" title={nome}>
        {nome}
      </span>
      {detalhe && (
        <span className="block truncate text-[12px] text-muted-foreground" title={detalhe}>
          {detalhe}
        </span>
      )}
    </>
  );
}

function Quantidade({ valor }: { valor: number }) {
  return <span className="text-sm font-semibold tabular-nums">{valor}</span>;
}

const COLUNAS_UNIDADE: ColunaDaRecorrencia<RecorrenciaPorUnidade, "nome" | "quantidade">[] = [
  {
    campo: "nome",
    rotulo: "Unidade",
    largura: "",
    chave: (item) => item.nome,
    celula: (item) => <Nome nome={item.nome} />,
  },
  {
    campo: "quantidade",
    rotulo: "Ocorrências",
    largura: "w-40",
    chave: (item) => item.quantidade,
    celula: (item) => <Quantidade valor={item.quantidade} />,
  },
];

const COLUNAS_SALA: ColunaDaRecorrencia<RecorrenciaPorSala, "nome" | "quantidade">[] = [
  {
    campo: "nome",
    rotulo: "Sala",
    largura: "",
    chave: (item) => item.nome,
    celula: (item) => <Nome nome={item.nome} detalhe={item.unidade_nome} />,
  },
  {
    campo: "quantidade",
    rotulo: "Ocorrências",
    largura: "w-40",
    chave: (item) => item.quantidade,
    celula: (item) => <Quantidade valor={item.quantidade} />,
  },
];

const COLUNAS_EQUIPAMENTO: ColunaDaRecorrencia<
  RecorrenciaPorEquipamento,
  "nome" | "quantidade"
>[] = [
  {
    campo: "nome",
    rotulo: "Equipamento",
    largura: "",
    chave: (item) => item.nome,
    celula: (item) => (
      <Nome nome={item.nome} detalhe={`${item.sala_nome} · ${item.unidade_nome}`} />
    ),
  },
  {
    campo: "quantidade",
    rotulo: "Ocorrências",
    largura: "w-40",
    chave: (item) => item.quantidade,
    celula: (item) => <Quantidade valor={item.quantidade} />,
  },
];

/**
 * Aba Recorrência (RF-016): as ocorrências do período agrupadas por
 * unidade, sala e equipamento, para achar o que se repete. Só consulta, sem
 * alerta. A unidade fica na URL, como na lista, para o cartão "Mais
 * recorrente" abrir já filtrado.
 */
export function PainelRecorrencia() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const hoje = useHojeDasRondas();
  // O cartão "Mais recorrente" de Ocorrências manda o período dele na URL,
  // para a aba abrir com a mesma conta; depois disso, o período é da tela.
  const [dataDe, setDataDe] = useState(
    () => dataDaUrl(searchParams.get("data_de")) ?? somarDias(hoje, -(DIAS_DO_PADRAO - 1)),
  );
  const [dataAte, setDataAte] = useState(() => dataDaUrl(searchParams.get("data_ate")) ?? hoje);
  const [categoria, setCategoria] = useState<CategoriaEquipamento | typeof TODAS>(TODAS);
  const ehMobile = useMediaQuery("(max-width: 1023px)");
  const unidade = numeroDaUrl(searchParams.get("unidade"));
  const { unidades } = useUnidadesManutencao();
  const opcoesDeUnidade = useMemo(
    () => (unidades ?? []).toSorted((a, b) => a.nome.localeCompare(b.nome)),
    [unidades],
  );

  // Período inválido não vai para a API: a tela fica no último válido.
  const erroPeriodo = !dataDe || !dataAte
    ? "Informe as duas datas."
    : dataAte < dataDe
      ? "A data final vem depois da inicial."
      : diasEntre(dataDe, dataAte) > PERIODO_MAXIMO_DIAS
        ? `Escolha um período de até ${PERIODO_MAXIMO_DIAS} dias.`
        : null;
  const [periodo, setPeriodo] = useState({ data_de: dataDe, data_ate: dataAte });
  if (!erroPeriodo && (periodo.data_de !== dataDe || periodo.data_ate !== dataAte)) {
    setPeriodo({ data_de: dataDe, data_ate: dataAte });
  }

  const { recorrencia, carregandoPrimeiraVez, atualizando, mensagemErro, recarregar } =
    useRecorrencia({
      ...periodo,
      unidade: unidade ?? undefined,
      categoria: categoria === TODAS ? undefined : categoria,
    });

  const periodoPadrao = { de: somarDias(hoje, -(DIAS_DO_PADRAO - 1)), ate: hoje };
  const temFiltrosAtivos =
    unidade !== null ||
    categoria !== TODAS ||
    dataDe !== periodoPadrao.de ||
    dataAte !== periodoPadrao.ate;

  /**
   * A lista de Ocorrências no período e na categoria, com todos os status.
   * `recorrencia=1` faz a lista avisar que mostra as canceladas, que aqui
   * não contam.
   */
  function rotaDaLista(filtros: Record<string, number>) {
    const params = new URLSearchParams({ ...periodo, status: "todos" });
    if (categoria !== TODAS) params.set("categoria", categoria);
    for (const [nome, valor] of Object.entries(filtros)) params.set(nome, String(valor));
    params.set("recorrencia", "1");
    return `${ROTA_OCORRENCIAS}?${params}`;
  }

  function filtrarUnidade(valor: string) {
    const params = new URLSearchParams(searchParams.toString());
    // O período da URL só abre a tela: dali em diante vale o dos campos.
    params.delete("data_de");
    params.delete("data_ate");
    if (valor === TODAS) params.delete("unidade");
    else params.set("unidade", valor);
    const busca = params.toString();
    router.replace(busca ? `${pathname}?${busca}` : pathname, { scroll: false });
  }

  function limparFiltros() {
    setDataDe(periodoPadrao.de);
    setDataAte(periodoPadrao.ate);
    setCategoria(TODAS);
    filtrarUnidade(TODAS);
  }

  // Falha sem nenhum dado ainda: o aviso fica no lugar das tabelas, com os
  // filtros na tela, para a pessoa poder mudar o que causou o erro (uma data
  // inválida vinda da URL, por exemplo) em vez de só repetir a busca.
  const falhouSemDados = Boolean(mensagemErro) && !recorrencia;
  const carregando = carregandoPrimeiraVez || !recorrencia;
  return (
    <div className={cn("flex h-full min-h-0 flex-col", ehMobile && "overflow-y-auto")}>
      <div className="flex flex-wrap items-center gap-3 px-4 pt-4 pb-4 sm:px-7">
        <CampoDeData id="recorrencia-de" rotulo="De" valor={dataDe} onChange={setDataDe} invalido={Boolean(erroPeriodo)} />
        <CampoDeData id="recorrencia-ate" rotulo="Até" valor={dataAte} onChange={setDataAte} invalido={Boolean(erroPeriodo)} />
        <Select value={unidade === null ? TODAS : String(unidade)} onValueChange={filtrarUnidade}>
          <SelectTrigger size="sm" className="h-8 w-full sm:w-56" aria-label="Unidade">
            <SelectValue placeholder="Unidade" />
          </SelectTrigger>
          <SelectContent position="popper" className="max-h-72">
            <SelectItem value={TODAS}>Todas as unidades</SelectItem>
            {unidade !== null && !opcoesDeUnidade.some((opcao) => opcao.id === unidade) && (
              <SelectItem value={String(unidade)}>Unidade escolhida</SelectItem>
            )}
            {opcoesDeUnidade.map((opcao) => (
              <SelectItem key={opcao.id} value={String(opcao.id)}>
                {opcao.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={categoria}
          onValueChange={(valor) => setCategoria(valor as CategoriaEquipamento | typeof TODAS)}
        >
          <SelectTrigger size="sm" className="h-8 w-full sm:w-52" aria-label="Categoria">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value={TODAS}>Todas as categorias</SelectItem>
            {Object.entries(ROTULO_CATEGORIA).map(([valor, rotulo]) => (
              <SelectItem key={valor} value={valor}>
                {rotulo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {temFiltrosAtivos && (
          <button
            type="button"
            onClick={limparFiltros}
            className="flex items-center gap-1 text-xs font-medium text-secondary hover:underline"
          >
            <X aria-hidden className="size-3.5" />
            Limpar filtros
          </button>
        )}
        <p className="w-full text-[12px] text-muted-foreground">
          Ocorrências registradas no período, sem as canceladas e sem as constatações ligadas a
          uma ocorrência que já estava aberta. Com a categoria escolhida, só as de equipamento.
          Clique numa linha para ver as ocorrências dela.
        </p>
        {erroPeriodo && (
          <p role="alert" className="w-full text-[12.5px] text-destructive">
            {erroPeriodo} Os números abaixo são do último período válido.
          </p>
        )}
      </div>

      {falhouSemDados ? (
        <div
          role="alert"
          className="mx-4 flex flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center text-sm text-destructive sm:mx-7"
        >
          Não foi possível carregar a recorrência: {mensagemErro}
          <Button type="button" variant="outline" size="sm" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          {mensagemErro && (
            <div
              role="alert"
              className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive sm:mx-7"
            >
              Não foi possível atualizar a recorrência: {mensagemErro}
              <Button type="button" variant="outline" size="sm" onClick={recarregar}>
                Tentar novamente
              </Button>
            </div>
          )}

          <div
            aria-busy={atualizando || undefined}
            className={cn(
              "grid gap-4 px-4 pb-6 transition-opacity sm:px-7 sm:pb-7 lg:grid-cols-[1fr_1fr_1.3fr] lg:grid-rows-[minmax(0,1fr)]",
              !ehMobile && "min-h-0 flex-1",
              (atualizando || erroPeriodo) && "opacity-60",
            )}
          >
            <TabelaDaRecorrencia
              titulo="Por unidade"
              itens={recorrencia?.por_unidade ?? []}
              colunas={COLUNAS_UNIDADE}
              idDe={(item) => item.unidade}
              rotaDe={(item) => rotaDaLista({ unidade: item.unidade })}
              carregando={carregando}
              rolagemNaPagina={ehMobile}
            />
            <TabelaDaRecorrencia
              titulo="Por sala"
              itens={recorrencia?.por_sala ?? []}
              colunas={COLUNAS_SALA}
              idDe={(item) => item.sala}
              rotaDe={(item) => rotaDaLista({ unidade: item.unidade, sala: item.sala })}
              carregando={carregando}
              rolagemNaPagina={ehMobile}
            />
            <TabelaDaRecorrencia
              titulo="Por equipamento"
              itens={recorrencia?.por_equipamento ?? []}
              colunas={COLUNAS_EQUIPAMENTO}
              idDe={(item) => item.equipamento}
              rotaDe={(item) =>
                rotaDaLista({ unidade: item.unidade, sala: item.sala, equipamento: item.equipamento })
              }
              carregando={carregando}
              rolagemNaPagina={ehMobile}
            />
          </div>
        </>
      )}
    </div>
  );
}
