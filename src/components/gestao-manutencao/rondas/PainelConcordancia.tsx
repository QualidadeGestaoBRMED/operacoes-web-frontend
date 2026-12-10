"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CircleHelp, ClipboardCheck, X } from "lucide-react";
import { CabecalhoOrdenavel } from "@/components/CabecalhoOrdenavel";
import { FiltrosNoCelular } from "@/components/FiltrosNoCelular";
import {
  CampoDeData,
  DIAS_DO_PADRAO,
  erroDoPeriodo,
  numeroDaUrl,
} from "@/components/gestao-manutencao/PeriodoDosIndicadores";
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
import { useIndicadoresManutencao } from "@/hooks/useOcorrenciasManutencao";
import {
  percentualLegivel,
  rotaDasRondasDaConcordancia,
  somarDias,
} from "@/lib/gestaoManutencao";
import { ordenarPor, proximaOrdenacao, type Ordenacao } from "@/lib/ordenacao";
import { cn } from "@/lib/utils";
import type {
  ContagemDaConcordancia,
  ConcordanciaPorResponsavel,
  ConcordanciaPorUnidade,
} from "@/types/gestaoManutencao";
import {
  ConcordanciaNoCelular,
  type ItemDaConcordancia,
  type VisaoDaConcordancia,
} from "./ConcordanciaNoCelular";

const TODAS = "todas";
const PERIODOS_RAPIDOS = [7, 30, 90];
const ESCOLHER_DATAS = "datas";

const CLASSE_TH =
  "sticky top-0 z-10 border-b border-border bg-muted px-3 py-2.5 text-left text-[13px] font-bold tracking-wide text-muted-foreground uppercase";

type Campo = "nome" | "rondas" | "itens" | "divergencias" | "percentual";

interface Coluna<T> {
  campo: Campo;
  rotulo: string;
  /** Vazia: a coluna fica com o que sobra. */
  largura: string;
  chave: (item: T) => string | number | null;
  celula: (item: T) => React.ReactNode;
}

function textoDoPercentual(valor: number | null): string {
  return valor === null ? "—" : percentualLegivel(valor);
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

function Numero({ valor }: { valor: number }) {
  return <span className="block text-sm tabular-nums">{valor}</span>;
}

function Percentual({ valor, detalhe }: { valor: number | null; detalhe?: string }) {
  return (
    <>
      <span className="block text-sm font-semibold tabular-nums">{textoDoPercentual(valor)}</span>
      {detalhe && <span className="block text-[12px] text-muted-foreground">{detalhe}</span>}
    </>
  );
}

/** "05/11" de "2026-11-05": o título do cartão é curto. */
function diaEMes(data: string): string {
  const [, mes, dia] = data.split("-");
  return `${dia}/${mes}`;
}

function plural(quantidade: number, singular: string, plural: string) {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}

/**
 * Colunas de uma das tabelas. No computador, cada número na própria coluna;
 * no celular, só o nome e o percentual, com os números embaixo, para caber
 * sem rolar de lado.
 */
function colunas<T extends ContagemDaConcordancia & { nome: string }>(
  rotuloDoNome: string,
  detalheDoNome: (item: T) => string | undefined,
  celular: boolean,
): Coluna<T>[] {
  const nome: Coluna<T> = {
    campo: "nome",
    rotulo: rotuloDoNome,
    largura: "",
    chave: (item) => item.nome,
    celula: (item) =>
      celular ? (
        <Nome
          nome={item.nome}
          detalhe={[
            detalheDoNome(item),
            plural(item.rondas_validadas, "ronda", "rondas"),
            plural(item.itens_validados, "item", "itens"),
          ]
            .filter(Boolean)
            .join(" · ")}
        />
      ) : (
        <Nome nome={item.nome} detalhe={detalheDoNome(item)} />
      ),
  };
  const percentual: Coluna<T> = {
    campo: "percentual",
    rotulo: "Concordância",
    largura: "w-36",
    // Sem item validado, o percentual não existe: vai para o fim nas duas direções.
    chave: (item) => item.percentual,
    celula: (item) => (
      <Percentual
        valor={item.percentual}
        detalhe={
          celular ? plural(item.itens_divergentes, "divergência", "divergências") : undefined
        }
      />
    ),
  };
  if (celular) return [nome, percentual];
  return [
    nome,
    {
      campo: "rondas",
      rotulo: "Rondas",
      largura: "w-24",
      chave: (item) => item.rondas_validadas,
      celula: (item) => <Numero valor={item.rondas_validadas} />,
    },
    {
      campo: "itens",
      rotulo: "Itens conferidos",
      largura: "w-44",
      chave: (item) => item.itens_validados,
      celula: (item) => <Numero valor={item.itens_validados} />,
    },
    {
      campo: "divergencias",
      rotulo: "Divergências",
      largura: "w-36",
      chave: (item) => item.itens_divergentes,
      celula: (item) => <Numero valor={item.itens_divergentes} />,
    },
    percentual,
  ];
}

/**
 * Uma das tabelas da concordância. Vem da API em ordem de nome; o cabeçalho
 * reordena, e o terceiro clique volta a essa ordem. Só consulta.
 */
function TabelaDaConcordancia<T extends ContagemDaConcordancia & { nome: string }>({
  titulo,
  itens,
  colunas: colunasDaTabela,
  idDe,
  carregando,
  rolagemNaPagina,
}: {
  titulo: string;
  itens: T[];
  colunas: Coluna<T>[];
  idDe: (item: T) => string;
  carregando: boolean;
  rolagemNaPagina: boolean;
}) {
  const [escolhida, setOrdenacao] = useState<Ordenacao<Campo> | null>(null);
  // Ao passar do computador para o celular, a coluna ordenada pode sumir;
  // aí a tabela volta para a ordem da API.
  const ordenacao =
    escolhida && colunasDaTabela.some((coluna) => coluna.campo === escolhida.campo) ? escolhida : null;
  const linhas = useMemo(
    () =>
      ordenarPor(
        itens,
        ordenacao,
        Object.fromEntries(colunasDaTabela.map((coluna) => [coluna.campo, coluna.chave])) as Record<
          Campo,
          (item: T) => string | number | null
        >,
      ),
    [itens, ordenacao, colunasDaTabela],
  );
  return (
    <section
      aria-label={titulo}
      className={cn("flex min-w-0 flex-col gap-2", !rolagemNaPagina && "min-h-0 2xl:max-h-full 2xl:flex-1")}
    >
      <h2 className="text-[13px] font-semibold text-foreground">{titulo}</h2>
      <div
        className={cn(
          "flex flex-col overflow-hidden rounded-lg border border-border bg-card",
          !rolagemNaPagina && "min-h-0",
        )}
      >
        {/* No computador, rolagem dentro da tabela com o cabeçalho fixo; no
            celular, a página rola. */}
        <div className={cn("scrollbar-discreta min-h-0 min-w-0", !rolagemNaPagina && "overflow-auto")}>
          <table className="w-full table-fixed border-separate border-spacing-0">
            <thead>
              <tr>
                {colunasDaTabela.map((coluna) => (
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
              {carregando
                ? Array.from({ length: 4 }, (_, indice) => (
                    <tr key={indice}>
                      {colunasDaTabela.map((coluna) => (
                        <td key={coluna.campo} className="border-b border-border p-3">
                          <Skeleton className="h-4 w-12" />
                        </td>
                      ))}
                    </tr>
                  ))
                : linhas.map((item) => (
                    <tr
                      key={idDe(item)}
                      className="[&>td]:border-b [&>td]:border-border last:[&>td]:border-b-0"
                    >
                      {colunasDaTabela.map((coluna) => (
                        <td key={coluna.campo} className="px-3 py-2.5 align-middle">
                          {coluna.celula(item)}
                        </td>
                      ))}
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function Aviso({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="mx-4 flex flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card px-6 py-10 text-center sm:mx-7">
      <ClipboardCheck aria-hidden className="size-6 text-muted-foreground" />
      <p className="text-sm font-medium text-foreground">{titulo}</p>
      <p className="max-w-md text-[13px] text-muted-foreground">{texto}</p>
    </div>
  );
}

/**
 * Aba Concordância (STC-1230): quanto o coordenador confirmou, ao validar a
 * ronda, do que cada técnico ou prestador registrou, e o mesmo por unidade.
 * Muita divergência indica que é preciso alinhar com o profissional ou com a
 * empresa contratada. Só as rondas validadas do período, sem a surpresa; a
 * conta vem pronta da API (indicadores das rondas).
 */
export function PainelConcordancia() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const hoje = useHojeDasRondas();
  const periodoPadrao = { de: somarDias(hoje, -(DIAS_DO_PADRAO - 1)), ate: hoje };
  const [dataDe, setDataDe] = useState(periodoPadrao.de);
  const [dataAte, setDataAte] = useState(periodoPadrao.ate);
  const ehMobile = useMediaQuery("(max-width: 1023px)");
  // No celular, uma lista por vez com as divergências primeiro (STC-1272).
  const ehCelular = useMediaQuery("(max-width: 639px)");
  const [escolhendoDatas, setEscolhendoDatas] = useState(false);
  const [ajudaAberta, setAjudaAberta] = useState(false);
  const [rascunhoDaUnidade, setRascunhoDaUnidade] = useState<string | null>(null);
  const unidade = numeroDaUrl(searchParams.get("unidade"));
  const { unidades } = useUnidadesManutencao();
  const opcoesDeUnidade = useMemo(
    () =>
      (unidades ?? [])
        .filter((opcao) => opcao.pode_gerir)
        .toSorted((a, b) => a.nome.localeCompare(b.nome)),
    [unidades],
  );

  // Período inválido não vai para a API: a tela fica no último válido.
  const erroPeriodo = erroDoPeriodo(dataDe, dataAte);
  const [periodo, setPeriodo] = useState({ data_de: dataDe, data_ate: dataAte });
  if (!erroPeriodo && (periodo.data_de !== dataDe || periodo.data_ate !== dataAte)) {
    setPeriodo({ data_de: dataDe, data_ate: dataAte });
  }

  const { indicadores, carregando, mensagemErro, recarregar } = useIndicadoresManutencao({
    ...periodo,
    unidade: unidade ?? undefined,
  });
  const concordancia = indicadores?.rondas?.concordancia;

  const temFiltrosAtivos =
    unidade !== null || dataDe !== periodoPadrao.de || dataAte !== periodoPadrao.ate;

  function filtrarUnidade(valor: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (valor === TODAS) params.delete("unidade");
    else params.set("unidade", valor);
    const busca = params.toString();
    router.replace(busca ? `${pathname}?${busca}` : pathname, { scroll: false });
  }

  function limparFiltros() {
    setDataDe(periodoPadrao.de);
    setDataAte(periodoPadrao.ate);
    filtrarUnidade(TODAS);
  }

  const colunasResponsavel = useMemo(
    () =>
      colunas<ConcordanciaPorResponsavel>(
        "Técnico ou prestador",
        (item) => (item.tipo === "prestador" ? "Prestador" : undefined),
        ehMobile,
      ),
    [ehMobile],
  );
  const colunasUnidade = useMemo(
    () => colunas<ConcordanciaPorUnidade>("Unidade", () => undefined, ehMobile),
    [ehMobile],
  );

  const periodoRapido =
    dataAte === hoje
      ? PERIODOS_RAPIDOS.find((dias) => dataDe === somarDias(hoje, -(dias - 1)))
      : undefined;
  const valorDoPeriodo =
    escolhendoDatas || periodoRapido === undefined ? ESCOLHER_DATAS : String(periodoRapido);

  function escolherPeriodo(valor: string) {
    if (valor === ESCOLHER_DATAS) {
      setEscolhendoDatas(true);
      return;
    }
    setEscolhendoDatas(false);
    setDataDe(somarDias(hoje, -(Number(valor) - 1)));
    setDataAte(hoje);
  }

  function conteudo() {
    if (mensagemErro) {
      return (
        <div
          role="alert"
          className="mx-4 flex flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-center text-sm text-destructive sm:mx-7"
        >
          Não foi possível carregar a concordância: {mensagemErro}
          <Button type="button" variant="outline" size="sm" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      );
    }
    // A API só manda as rondas de quem gere a unidade escolhida.
    if (indicadores && !indicadores.rondas) {
      return (
        <Aviso
          titulo="Sem concordância para esta unidade."
          texto="A concordância mostra só as unidades em que você gere a manutenção."
        />
      );
    }
    if (concordancia && concordancia.rondas_validadas === 0) {
      return (
        <Aviso
          titulo="Nenhuma ronda validada no período."
          texto="A concordância aparece depois que o coordenador valida as rondas encerradas, em Rondas."
        />
      );
    }
    const carregandoTabelas = carregando || !concordancia;
    return (
      <>
        {concordancia && (
          <p className="px-4 pb-3 text-[13px] text-muted-foreground sm:px-7">
            <span className="font-semibold text-foreground">
              {concordancia.percentual === null
                ? "Sem itens conferidos"
                : `${textoDoPercentual(concordancia.percentual)} de concordância`}
            </span>{" "}
            · {plural(concordancia.rondas_validadas, "ronda validada", "rondas validadas")} ·{" "}
            {plural(concordancia.itens_validados, "item conferido", "itens conferidos")} ·{" "}
            {plural(concordancia.itens_divergentes, "divergência", "divergências")}
          </p>
        )}
        {/* Cinco colunas cada: lado a lado só em tela larga; abaixo disso,
            uma embaixo da outra. No computador as duas dividem a altura que
            sobra da tela (cada uma encolhe na proporção do tamanho e rola por
            dentro); com poucas linhas, ficam do tamanho do conteúdo. */}
        <div
          className={cn(
            "flex gap-4 px-4 pb-6 sm:px-7 sm:pb-7",
            ehMobile ? "flex-col" : "min-h-0 flex-1 flex-col 2xl:flex-row 2xl:items-start",
            erroPeriodo && "opacity-60",
          )}
        >
          <TabelaDaConcordancia
            titulo="Por técnico ou prestador"
            itens={concordancia?.por_responsavel ?? []}
            colunas={colunasResponsavel}
            idDe={(item) => `${item.tipo}-${item.id}`}
            carregando={carregandoTabelas}
            rolagemNaPagina={ehMobile}
          />
          <TabelaDaConcordancia
            titulo="Por unidade"
            itens={concordancia?.por_unidade ?? []}
            colunas={colunasUnidade}
            idDe={(item) => String(item.unidade)}
            carregando={carregandoTabelas}
            rolagemNaPagina={ehMobile}
          />
        </div>
      </>
    );
  }

  if (ehCelular) {
    /** Com divergência, as rondas que divergiram; sem, todas as do período. */
    function rota(filtros: { unidade?: number; responsavel?: string }, divergencias: number) {
      return rotaDasRondasDaConcordancia({
        ...periodo,
        ...filtros,
        soComDivergencia: divergencias > 0,
      });
    }
    const unidadeDaRota = unidade ?? undefined;
    const itens: Record<VisaoDaConcordancia, ItemDaConcordancia[]> | null = concordancia
      ? {
          responsavel: concordancia.por_responsavel.map((item) => ({
            chave: `${item.tipo}-${item.id}`,
            nome: item.nome,
            detalhe: item.tipo === "prestador" ? "Prestador" : undefined,
            rondas: item.rondas_validadas,
            itens: item.itens_validados,
            divergencias: item.itens_divergentes,
            percentual: item.percentual,
            rota: rota(
              { unidade: unidadeDaRota, responsavel: `${item.tipo}:${item.id}` },
              item.itens_divergentes,
            ),
          })),
          unidade: concordancia.por_unidade.map((item) => ({
            chave: String(item.unidade),
            nome: item.nome,
            rondas: item.rondas_validadas,
            itens: item.itens_validados,
            divergencias: item.itens_divergentes,
            percentual: item.percentual,
            rota: rota({ unidade: item.unidade }, item.itens_divergentes),
          })),
        }
      : null;
    const semRondas = concordancia?.rondas_validadas === 0;
    return (
      <div className="flex h-full min-h-0 flex-col overflow-y-auto">
        <div className="flex flex-col gap-3 px-4 pt-4 pb-6">
          {/* [ Filtros ] [ Período ]: o período e a unidade mudam o número do
              cartão, então ficam antes dele, numa linha só. */}
          <FiltrosNoCelular
            ativos={unidade !== null ? 1 : 0}
            onAbrir={() => setRascunhoDaUnidade(unidade === null ? TODAS : String(unidade))}
            onLimpar={() => setRascunhoDaUnidade(TODAS)}
            onAplicar={() => {
              const atual = unidade === null ? TODAS : String(unidade);
              if (rascunhoDaUnidade !== null && rascunhoDaUnidade !== atual) {
                filtrarUnidade(rascunhoDaUnidade);
              }
            }}
            aoLado={
              <div className="flex">
              <Select
                value={valorDoPeriodo}
                onValueChange={escolherPeriodo}
                onOpenChange={(aberto) => aberto && setAjudaAberta(false)}
              >
                <SelectTrigger aria-label="Período" className="h-9 min-w-0 flex-1 text-[13px]">
                  <SelectValue>
                    {valorDoPeriodo === ESCOLHER_DATAS
                      ? `${diaEMes(dataDe)} a ${diaEMes(dataAte)}`
                      : `Últimos ${periodoRapido} dias`}
                  </SelectValue>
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
              </div>
            }
          >
            {rascunhoDaUnidade !== null && (
              <div className="flex w-full flex-col gap-1.5">
                <span className="text-[12.5px] font-medium text-muted-foreground">Unidade</span>
                <Select value={rascunhoDaUnidade} onValueChange={setRascunhoDaUnidade}>
                  <SelectTrigger aria-label="Unidade" className="h-9 w-full text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper" className="max-h-72">
                    <SelectItem value={TODAS}>Todas as unidades</SelectItem>
                    {rascunhoDaUnidade !== TODAS &&
                      !opcoesDeUnidade.some((opcao) => String(opcao.id) === rascunhoDaUnidade) && (
                        <SelectItem value={rascunhoDaUnidade}>Unidade escolhida</SelectItem>
                      )}
                    {opcoesDeUnidade.map((opcao) => (
                      <SelectItem key={opcao.id} value={String(opcao.id)}>
                        {opcao.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </FiltrosNoCelular>
          {valorDoPeriodo === ESCOLHER_DATAS && (
            <div className="flex gap-3">
              <CampoDeData id="concordancia-de" rotulo="De" valor={dataDe} onChange={setDataDe} invalido={Boolean(erroPeriodo)} />
              <CampoDeData id="concordancia-ate" rotulo="Até" valor={dataAte} onChange={setDataAte} invalido={Boolean(erroPeriodo)} />
            </div>
          )}
          {erroPeriodo && (
            <p role="alert" className="text-[12.5px] text-destructive">
              {erroPeriodo} Os números abaixo são do último período válido.
            </p>
          )}
          {mensagemErro || (indicadores && !indicadores.rondas) || semRondas ? (
            <div className="-mx-4">{conteudo()}</div>
          ) : (
            <>
              <section
                aria-label="Concordância no período"
                className="flex flex-col gap-2 rounded-lg border border-border bg-card px-4 py-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-muted-foreground">
                    Concordância ·{" "}
                    <span className="tabular-nums">
                      {diaEMes(periodo.data_de)} a {diaEMes(periodo.data_ate)}
                    </span>
                  </span>
                  <Popover open={ajudaAberta} onOpenChange={setAjudaAberta}>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className="size-8 shrink-0 p-0"
                        aria-label="Como a concordância é contada"
                      >
                        <CircleHelp aria-hidden className="size-4" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="end" className="w-72 text-[12.5px] leading-relaxed">
                      <p className="mb-1.5 text-[13px] font-semibold text-foreground">Como contamos</p>
                      <ul className="flex list-disc flex-col gap-1 pl-4">
                        <li>
                          Quanto o coordenador confirmou, ao validar a ronda, do que o técnico ou
                          prestador registrou.
                        </li>
                        <li>Entram as rondas do período já validadas, sem a ronda surpresa.</li>
                        <li>
                          Cada item Conforme de que o coordenador discordou é uma divergência.
                        </li>
                      </ul>
                    </PopoverContent>
                  </Popover>
                </div>
                {concordancia && !carregando ? (
                  <>
                    <span className="text-[28px] leading-none font-bold tabular-nums text-foreground">
                      {concordancia.percentual === null
                        ? "Sem itens conferidos"
                        : textoDoPercentual(concordancia.percentual)}
                    </span>
                    {concordancia.percentual !== null && (
                      <span aria-hidden className="flex h-1.5 w-full overflow-hidden rounded-full bg-amber-600/70">
                        <span
                          className="block h-full bg-secondary"
                          style={{ width: `${concordancia.percentual}%` }}
                        />
                      </span>
                    )}
                    <span className="text-[12.5px] text-muted-foreground">
                      {plural(concordancia.rondas_validadas, "ronda", "rondas")} ·{" "}
                      {plural(concordancia.itens_validados, "item", "itens")} ·{" "}
                      <strong className="font-semibold text-amber-700">
                        {plural(concordancia.itens_divergentes, "divergência", "divergências")}
                      </strong>
                    </span>
                  </>
                ) : (
                  <Skeleton className="h-12 w-full" />
                )}
              </section>
              {/* Daqui para baixo, a lista e o que troca a lista. */}
              <div aria-hidden className="border-t border-border" />
              <ConcordanciaNoCelular
                itens={itens}
                carregando={carregando || !concordancia}
                atualizando={Boolean(erroPeriodo)}
              />
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex h-full min-h-0 flex-col", ehMobile && "overflow-y-auto")}>
      <div className="flex flex-wrap items-center gap-3 px-4 pt-4 pb-4 sm:px-7">
        <CampoDeData
          id="concordancia-de"
          rotulo="De"
          valor={dataDe}
          onChange={setDataDe}
          invalido={Boolean(erroPeriodo)}
        />
        <CampoDeData
          id="concordancia-ate"
          rotulo="Até"
          valor={dataAte}
          onChange={setDataAte}
          invalido={Boolean(erroPeriodo)}
        />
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
          Quanto o coordenador confirmou, ao validar a ronda, do que cada técnico ou prestador
          registrou. Conta as rondas do período já validadas, sem a ronda surpresa, e os itens das
          salas finalizadas. Cada item Conforme de que o coordenador discordou é uma divergência.
        </p>
        {erroPeriodo && (
          <p role="alert" className="w-full text-[12.5px] text-destructive">
            {erroPeriodo} Os números abaixo são do último período válido.
          </p>
        )}
      </div>
      {conteudo()}
    </div>
  );
}
