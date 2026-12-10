"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CircleHelp, Repeat, X } from "lucide-react";
import { CabecalhoOrdenavel } from "@/components/CabecalhoOrdenavel";
import { FiltrosNoCelular } from "@/components/FiltrosNoCelular";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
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
import {
  CampoDeData,
  DIAS_DO_PADRAO,
  dataDaUrl,
  erroDoPeriodo,
  numeroDaUrl,
} from "@/components/gestao-manutencao/PeriodoDosIndicadores";
import { ROTA_OCORRENCIAS } from "@/lib/ocorrenciasManutencao";
import { ROTULO_CATEGORIA, somarDias } from "@/lib/gestaoManutencao";
import { ordenarPor, proximaOrdenacao, type Ordenacao } from "@/lib/ordenacao";
import { cn } from "@/lib/utils";
import {
  RecorrenciaNoCelular,
  type AgrupamentoDaRecorrencia,
  type ItemDaRecorrencia,
} from "./RecorrenciaNoCelular";
import type {
  CategoriaEquipamento,
  RecorrenciaPorEquipamento,
  RecorrenciaPorSala,
  RecorrenciaPorUnidade,
} from "@/types/gestaoManutencao";

const TODAS = "todas";

/** Períodos de um toque no celular, contados até hoje, hoje incluído. */
const PERIODOS_RAPIDOS = [7, 30, 90];
const ESCOLHER_DATAS = "datas";

/** "05/11" de "2026-11-05": o botão do período é estreito. */
function diaEMes(data: string): string {
  const [, mes, dia] = data.split("-");
  return `${dia}/${mes}`;
}

type Rascunho = { unidade: string; categoria: CategoriaEquipamento | typeof TODAS };

const CLASSE_TH =
  "sticky top-0 z-10 border-b border-border bg-muted px-3 py-2.5 text-left text-[13px] font-bold tracking-wide text-muted-foreground uppercase";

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
  // No celular, uma lista por vez em vez das três tabelas (STC-1213).
  const ehCelular = useMediaQuery("(max-width: 639px)");
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [escolhendoDatas, setEscolhendoDatas] = useState(false);
  const [ajudaAberta, setAjudaAberta] = useState(false);
  const unidade = numeroDaUrl(searchParams.get("unidade"));
  const { unidades } = useUnidadesManutencao();
  const opcoesDeUnidade = useMemo(
    () => (unidades ?? []).toSorted((a, b) => a.nome.localeCompare(b.nome)),
    [unidades],
  );

  // Período inválido não vai para a API: a tela fica no último válido.
  const erroPeriodo = erroDoPeriodo(dataDe, dataAte);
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

  const periodoRapido =
    dataAte === hoje
      ? PERIODOS_RAPIDOS.find((dias) => dataDe === somarDias(hoje, -(dias - 1)))
      : undefined;
  // Um período que não é de um toque (vindo da URL, ou escolhido nos campos)
  // aparece em datas no botão, e os campos ficam à vista.
  const valorDoPeriodo =
    escolhendoDatas || periodoRapido === undefined ? ESCOLHER_DATAS : String(periodoRapido);
  const rotuloDoPeriodo =
    valorDoPeriodo !== ESCOLHER_DATAS
      ? `Últimos ${periodoRapido} dias`
      : dataDe && dataAte
        ? `${diaEMes(dataDe)} a ${diaEMes(dataAte)}`
        : "Escolher datas";

  function escolherPeriodo(valor: string) {
    if (valor === ESCOLHER_DATAS) {
      setEscolhendoDatas(true);
      return;
    }
    setEscolhendoDatas(false);
    setDataDe(somarDias(hoje, -(Number(valor) - 1)));
    setDataAte(hoje);
  }

  const filtrosAtivosNoCelular = (unidade !== null ? 1 : 0) + (categoria !== TODAS ? 1 : 0);

  function aplicarRascunho() {
    if (!rascunho) return;
    setCategoria(rascunho.categoria);
    const unidadeAtual = unidade === null ? TODAS : String(unidade);
    if (rascunho.unidade !== unidadeAtual) filtrarUnidade(rascunho.unidade);
  }

  function limparFiltros() {
    setDataDe(periodoPadrao.de);
    setDataAte(periodoPadrao.ate);
    setCategoria(TODAS);
    filtrarUnidade(TODAS);
  }

  // Na falha (na primeira busca ou depois de trocar um filtro), o aviso fica
  // no lugar das tabelas, com os filtros na tela: nada de números de outro
  // filtro, e a pessoa pode mudar o que causou o erro (uma data inválida vinda
  // da URL, por exemplo) em vez de só repetir a busca.
  const falhouSemDados = Boolean(mensagemErro) && !recorrencia;
  const carregando = carregandoPrimeiraVez || !recorrencia;
  const avisoDoPeriodo = erroPeriodo && (
    <p role="alert" className="w-full text-[12.5px] text-destructive">
      {erroPeriodo} Os números abaixo são do último período válido.
    </p>
  );
  const avisoDeFalha = (
    <div
      role="alert"
      className="mx-4 flex flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center text-sm text-destructive sm:mx-7"
    >
      Não foi possível carregar a recorrência: {mensagemErro}
      <Button type="button" variant="outline" size="sm" onClick={recarregar}>
        Tentar novamente
      </Button>
    </div>
  );

  if (ehCelular) {
    const itensNoCelular: Record<AgrupamentoDaRecorrencia, ItemDaRecorrencia[]> | null =
      recorrencia
        ? {
            equipamento: recorrencia.por_equipamento.map((item) => ({
              id: item.equipamento,
              nome: item.nome,
              local: `${item.sala_nome} · ${item.unidade_nome}`,
              quantidade: item.quantidade,
              rota: rotaDaLista({
                unidade: item.unidade,
                sala: item.sala,
                equipamento: item.equipamento,
              }),
            })),
            sala: recorrencia.por_sala.map((item) => ({
              id: item.sala,
              nome: item.nome,
              local: item.unidade_nome,
              quantidade: item.quantidade,
              rota: rotaDaLista({ unidade: item.unidade, sala: item.sala }),
            })),
            unidade: recorrencia.por_unidade.map((item) => ({
              id: item.unidade,
              nome: item.nome,
              quantidade: item.quantidade,
              rota: rotaDaLista({ unidade: item.unidade }),
            })),
          }
        : null;
    return (
      <div className="flex h-full min-h-0 flex-col overflow-y-auto">
        <div className="flex flex-col gap-3 px-4 pt-4 pb-3">
          {/* [ Filtros ] [ Período ] [ ? ]: a lista já vem pela quantidade,
              então no lugar do "Ordenar" fica o período. */}
          <FiltrosNoCelular
            ativos={filtrosAtivosNoCelular}
            onAbrir={() =>
              setRascunho({ unidade: unidade === null ? TODAS : String(unidade), categoria })
            }
            onLimpar={() => setRascunho({ unidade: TODAS, categoria: TODAS })}
            onAplicar={aplicarRascunho}
            aoLado={
              <div className="flex items-center gap-2">
                {/* O seletor não dispara o "clique fora" da dica: sem fechar
                    aqui, a dica ficaria aberta por baixo das opções. */}
                <Select
                  value={valorDoPeriodo}
                  onValueChange={escolherPeriodo}
                  onOpenChange={(aberto) => aberto && setAjudaAberta(false)}
                >
                  <SelectTrigger aria-label="Período" className="h-9 min-w-0 flex-1 text-[13px]">
                    <SelectValue>{rotuloDoPeriodo}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PERIODOS_RAPIDOS.map((dias) => (
                      <SelectItem key={dias} value={String(dias)}>
                        Últimos {dias} dias
                      </SelectItem>
                    ))}
                    <SelectItem value={ESCOLHER_DATAS}>Escolher datas</SelectItem>
                  </SelectContent>
                </Select>
                <Popover open={ajudaAberta} onOpenChange={setAjudaAberta}>
                  <PopoverTrigger asChild>
                    <Button
                      type="button"
                      variant="outline"
                      className="size-9 shrink-0 p-0"
                      aria-label="Como a recorrência é contada"
                    >
                      <CircleHelp aria-hidden className="size-4" />
                    </Button>
                  </PopoverTrigger>
                  {/* A regra da conta em itens curtos: no celular, um parágrafo
                      corrido numa caixa estreita fica difícil de ler. */}
                  <PopoverContent align="end" className="w-72 text-[12.5px] leading-relaxed">
                    <p className="mb-1.5 text-[13px] font-semibold text-foreground">Como contamos</p>
                    <ul className="flex list-disc flex-col gap-1 pl-4">
                      <li>Cada ocorrência registrada no período conta uma vez.</li>
                      <li>
                        Não contam as canceladas, nem a mesma falha vista de novo enquanto a
                        ocorrência dela ainda estava aberta.
                      </li>
                      <li>Com uma categoria escolhida, só entram as de equipamento.</li>
                    </ul>
                  </PopoverContent>
                </Popover>
              </div>
            }
          >
            {rascunho && (
              <>
                <div className="flex w-full flex-col gap-1.5">
                  <span className="text-[12.5px] font-medium text-muted-foreground">Unidade</span>
                  <Select
                    value={rascunho.unidade}
                    onValueChange={(valor) => setRascunho({ ...rascunho, unidade: valor })}
                  >
                    <SelectTrigger aria-label="Unidade" className="h-9 w-full text-[13px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper" className="max-h-72">
                      <SelectItem value={TODAS}>Todas as unidades</SelectItem>
                      {rascunho.unidade !== TODAS &&
                        !opcoesDeUnidade.some((opcao) => String(opcao.id) === rascunho.unidade) && (
                          <SelectItem value={rascunho.unidade}>Unidade escolhida</SelectItem>
                        )}
                      {opcoesDeUnidade.map((opcao) => (
                        <SelectItem key={opcao.id} value={String(opcao.id)}>
                          {opcao.nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex w-full flex-col gap-1.5">
                  <span className="text-[12.5px] font-medium text-muted-foreground">Categoria</span>
                  {/* São poucas: um toque em vez de abrir uma lista. */}
                  <div role="group" aria-label="Categoria" className="flex flex-wrap gap-2">
                    {(
                      [[TODAS, "Todas"], ...Object.entries(ROTULO_CATEGORIA)] as [
                        CategoriaEquipamento | typeof TODAS,
                        string,
                      ][]
                    ).map(([valor, rotulo]) => (
                      <button
                        key={valor}
                        type="button"
                        aria-pressed={rascunho.categoria === valor}
                        onClick={() => setRascunho({ ...rascunho, categoria: valor })}
                        className={cn(
                          "h-9 rounded-full border border-input bg-card px-3.5 text-[13px] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                          rascunho.categoria === valor &&
                            "border-primary bg-primary text-primary-foreground",
                        )}
                      >
                        {rotulo}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </FiltrosNoCelular>
          {valorDoPeriodo === ESCOLHER_DATAS && (
            <div className="flex gap-3">
              <CampoDeData id="recorrencia-de" rotulo="De" valor={dataDe} onChange={setDataDe} invalido={Boolean(erroPeriodo)} />
              <CampoDeData id="recorrencia-ate" rotulo="Até" valor={dataAte} onChange={setDataAte} invalido={Boolean(erroPeriodo)} />
            </div>
          )}
          {avisoDoPeriodo}
        </div>
        {falhouSemDados ? (
          avisoDeFalha
        ) : (
          <RecorrenciaNoCelular
            itens={itensNoCelular}
            carregando={carregando}
            atualizando={atualizando || Boolean(erroPeriodo)}
          />
        )}
      </div>
    );
  }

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
        {avisoDoPeriodo}
      </div>

      {falhouSemDados ? (
        avisoDeFalha
      ) : (
        <>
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
