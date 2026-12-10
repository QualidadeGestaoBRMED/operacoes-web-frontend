"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CalendarCheck, CalendarClock, CalendarX, CircleDashed, DoorOpen, Eye, Plus, Timer, X } from "lucide-react";
import { CardIndicador } from "@/components/CardIndicador";
import { FiltrosNoCelular } from "@/components/FiltrosNoCelular";
import { OrdenarNoCelular } from "@/components/OrdenarNoCelular";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAlturaSemLinhaCortada } from "@/hooks/useAlturaSemLinhaCortada";
import { useAuth } from "@/hooks/useAuth";
import {
  useHojeDasRondas,
  useRondas,
  useRondasAguardandoValidacao,
  useUnidadesManutencao,
} from "@/hooks/useGestaoManutencao";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useIndicadoresManutencao } from "@/hooks/useOcorrenciasManutencao";
import { useAlcanceNoModulo } from "@/hooks/useModulosNavegacao";
import {
  ORDEM_SITUACAO_RONDA,
  ordenarRondas,
  percentualLegivel,
  ROTULO_SITUACAO_RONDA,
  somarDias,
  type CampoOrdenavelRondas,
} from "@/lib/gestaoManutencao";
import { proximaOrdenacao, type Ordenacao } from "@/lib/ordenacao";
import { cn } from "@/lib/utils";
import type { Ronda, SituacaoRonda } from "@/types/gestaoManutencao";
import { CartoesRondasProfissional } from "./CartoesRondasProfissional";
import { ModalEncerrarRonda } from "./ModalEncerrarRonda";
import { ModalNovaRonda } from "./ModalNovaRonda";
import { ModalRemarcarRonda } from "./ModalRemarcarRonda";
import { ModalRondaSurpresa } from "./ModalRondaSurpresa";
import {
  ResumoDasRondasNoCelular,
  type BotaoRapido,
  type FiltroRapido,
  type SituacaoEncerrada,
} from "./ResumoDasRondasNoCelular";
import {
  hojePrimeiro,
  ORDENS_DA_LISTA_DE_RONDAS_NO_CELULAR,
  RondasEmCartoes,
} from "./RondasEmCartoes";
import { TabelaRondas } from "./TabelaRondas";

// A janela que abre a tela: a semana que passou (o que ficou sem fazer) e a
// que vem (o que está programado).
const DIAS_ANTES = 7;
const DIAS_DEPOIS = 7;
// Mesmo limite da API.
const PERIODO_MAXIMO_DIAS = 120;

const TODAS = "todas";
const TODOS = "todos";

const ESPACO_ABAIXO_DA_TABELA = 12 + 18 + 28;

function numeroDaUrl(valor: string | null): number | null {
  if (!valor || !/^\d+$/.test(valor)) return null;
  return Number(valor);
}

function dataDaUrl(valor: string | null): string | null {
  return valor && /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : null;
}

/** A ronda que a Concordância conta como divergente (STC-1272). */
function teveDivergencia(ronda: Ronda): boolean {
  return ronda.validada_em !== null && ronda.itens_divergentes > 0 && ronda.origem !== "surpresa";
}

function diasEntre(de: string, ate: string): number {
  const [a1, m1, d1] = de.split("-").map(Number);
  const [a2, m2, d2] = ate.split("-").map(Number);
  return (Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000;
}

/** O que impede o período de ir para a API, ou nulo. */
function erroDoPeriodo(dataDe: string, dataAte: string): string | null {
  if (!dataDe || !dataAte) return "Informe as duas datas.";
  if (dataAte < dataDe) return "A data final vem depois da inicial.";
  if (diasEntre(dataDe, dataAte) > PERIODO_MAXIMO_DIAS) {
    return `Escolha um período de até ${PERIODO_MAXIMO_DIAS} dias.`;
  }
  return null;
}

/** "27/11" de "2026-11-27": o título do painel do celular é curto. */
function diaEMes(data: string): string {
  const [, mes, dia] = data.split("-");
  return `${dia}/${mes}`;
}

const SITUACOES_ENCERRADAS: SituacaoEncerrada[] = [
  "realizada",
  "realizada_parcialmente",
  "nao_realizada",
];

/** Os filtros da folha do celular, antes de aplicar (STC-1214). */
type Rascunho = {
  dataDe: string;
  dataAte: string;
  unidade: string;
  responsavel: string;
  situacao: SituacaoRonda | typeof TODAS;
};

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

function chaveDoResponsavel(ronda: Ronda): string {
  return `${ronda.responsavel.tipo}:${ronda.responsavel.id}`;
}

/**
 * Tela Rondas, entrada do módulo. Quem gere alguma unidade vê a lista das
 * rondas das unidades que gere, com filtros; o profissional, as próprias
 * rondas do dia e da semana em cartões.
 */
// Nova ronda escondida (semanal de 18/11): as rondas seguem os dias fixos
// do perfil de cada unidade, e a ação corretiva pontual é a ocorrência
// avulsa. O modal continua pronto: ligar aqui mostra o botão de novo.
const MOSTRAR_NOVA_RONDA = false;

export function PainelRondas() {
  const alcance = useAlcanceNoModulo("gestao-manutencao");
  return alcance === "completo" ? <RondasDeQuemGere /> : <CartoesRondasProfissional />;
}

function RondasDeQuemGere() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const hoje = useHojeDasRondas();
  // O toque na Concordância do celular (STC-1272) manda na URL o período,
  // o responsável e o recorte das validadas com divergência; depois disso,
  // os filtros são da tela.
  const [dataDe, setDataDe] = useState(
    () => dataDaUrl(searchParams.get("data_de")) ?? somarDias(hoje, -DIAS_ANTES),
  );
  const [dataAte, setDataAte] = useState(
    () => dataDaUrl(searchParams.get("data_ate")) ?? somarDias(hoje, DIAS_DEPOIS),
  );
  const [situacao, setSituacao] = useState<SituacaoRonda | typeof TODAS>(TODAS);
  const [responsavel, setResponsavel] = useState<string>(
    () => searchParams.get("responsavel") ?? TODOS,
  );
  const [soComDivergencia, setSoComDivergencia] = useState(
    () => searchParams.get("divergencia") === "1",
  );
  // Recorte do cartão Hoje; os outros cartões usam o filtro de situação.
  const [soHoje, setSoHoje] = useState(false);
  const [soDuracaoSuspeita, setSoDuracaoSuspeita] = useState(false);
  const [soAguardandoValidacao, setSoAguardandoValidacao] = useState(false);
  const [ordenacao, setOrdenacao] = useState<Ordenacao<CampoOrdenavelRondas> | null>(null);
  const [novaAberta, setNovaAberta] = useState(false);
  const [surpresaAberta, setSurpresaAberta] = useState(false);
  const [remarcando, setRemarcando] = useState<Ronda | null>(null);
  const [encerrando, setEncerrando] = useState<Ronda | null>(null);
  const ehMobile = useMediaQuery("(max-width: 639px)");
  const { refPai, refTabela, maxHeight } = useAlturaSemLinhaCortada(-ESPACO_ABAIXO_DA_TABELA);

  // No celular (STC-1214): o quadro do painel ligado filtra a situação só
  // nas rondas que o painel conta (programadas e manuais).
  const [soDoPainel, setSoDoPainel] = useState(false);
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);

  // Período inválido não vai para a API: a lista fica no último válido.
  const erroPeriodo = erroDoPeriodo(dataDe, dataAte);
  const [periodo, setPeriodo] = useState({ data_de: dataDe, data_ate: dataAte });
  if (!erroPeriodo && (periodo.data_de !== dataDe || periodo.data_ate !== dataAte)) {
    setPeriodo({ data_de: dataDe, data_ate: dataAte });
  }

  const { rondas, carregandoPrimeiraVez, atualizando, mensagemErro, recarregar } =
    useRondas(periodo);
  const { unidades, mensagemErro: erroUnidades } = useUnidadesManutencao();
  const unidadeFiltrada = numeroDaUrl(searchParams.get("unidade"));
  // Cumprimento, salas e duração suspeita são de quem gere a unidade: a API
  // não manda a marca aos demais, e a tela não mostra cartão nem filtro.
  const gereAlguma = (unidades ?? []).some((unidade) => unidade.pode_gerir);
  // Com uma unidade escolhida, a API só manda os números das rondas se a
  // pessoa gere essa unidade: sem isso, Cumprimento e Salas saem da tela.
  const gereAUnidadeFiltrada =
    unidadeFiltrada === null
      ? gereAlguma
      : (unidades ?? []).some((unidade) => unidade.id === unidadeFiltrada && unidade.pode_gerir);
  const {
    indicadores,
    carregando: carregandoIndicadores,
    mensagemErro: erroIndicadores,
  } = useIndicadoresManutencao(
    { ...periodo, unidade: unidadeFiltrada ?? undefined },
    gereAUnidadeFiltrada,
  );
  const indicadoresDasRondas = indicadores?.rondas ?? null;
  const mostraCumprimento =
    gereAUnidadeFiltrada && !(indicadores && indicadores.rondas === null);
  const legendaSemIndicadores = erroIndicadores
    ? "não foi possível carregar"
    : carregandoIndicadores
      ? "carregando..."
      : null;
  // A marca de duração suspeita também só vem para a unidade que a pessoa
  // gere: com outra unidade escolhida, o cartão e a caixa saem (um 0 diria
  // que não houve nada), e um filtro já ligado deixa de valer.
  const veDuracaoSuspeita = gereAUnidadeFiltrada;
  const filtrandoDuracaoSuspeita = soDuracaoSuspeita && veDuracaoSuspeita;
  const quantosCartoes = 3 + (veDuracaoSuspeita ? 1 : 0) + (mostraCumprimento ? 2 : 0);

  const opcoesDeUnidade = useMemo(
    () => (unidades ?? []).toSorted((a, b) => a.nome.localeCompare(b.nome)),
    [unidades],
  );
  // Nova ronda: só nas unidades ativas que a pessoa gere.
  const unidadesParaNovaRonda = useMemo(
    () => opcoesDeUnidade.filter((unidade) => unidade.pode_gerir && unidade.ativa),
    [opcoesDeUnidade],
  );
  // Ronda surpresa: nas unidades ativas em que a pessoa a faz (quem gere e o
  // setor Arquitetura).
  const unidadesParaSurpresa = useMemo(
    () => opcoesDeUnidade.filter((unidade) => unidade.pode_fazer_surpresa && unidade.ativa),
    [opcoesDeUnidade],
  );
  const opcoesDeResponsavel = useMemo(() => {
    const vistos = new Map<string, string>();
    for (const ronda of rondas ?? []) vistos.set(chaveDoResponsavel(ronda), ronda.responsavel.nome);
    return [...vistos].toSorted((a, b) => a[1].localeCompare(b[1]));
  }, [rondas]);
  // Unidade da URL que não está entre as opções do filtro. Enquanto a lista
  // de unidades carrega (ou se ela falhar), o filtro mostra o nome que vem
  // nas próprias rondas, em vez de ficar em branco. Com a lista carregada e
  // a unidade fora dela (link velho, unidade de quem não vê), o filtro sai.
  const unidadeFiltradaNasOpcoes =
    unidadeFiltrada === null || opcoesDeUnidade.some((unidade) => unidade.id === unidadeFiltrada);
  const nomeDaUnidadeFiltrada =
    rondas?.find((ronda) => ronda.unidade === unidadeFiltrada)?.unidade_nome ??
    (erroUnidades ? "Unidade escolhida" : "Carregando unidade...");
  const unidadeForaDoAcesso = Boolean(unidades) && !unidadeFiltradaNasOpcoes;

  // Responsável que saiu do período: o filtro volta para todos, em vez de
  // ficar em branco com a lista vazia.
  if (
    rondas &&
    responsavel !== TODOS &&
    !opcoesDeResponsavel.some(([chave]) => chave === responsavel)
  ) {
    setResponsavel(TODOS);
  }

  // Os cartões contam o que a unidade e o responsável escolhidos deixam ver,
  // sem o recorte de situação nem o de hoje: clicar num cartão não zera os
  // outros (mesmo critério da tela Unidades).
  const daUnidadeEResponsavel = useMemo(
    () =>
      (rondas ?? []).filter(
        (ronda) =>
          (unidadeFiltrada === null || ronda.unidade === unidadeFiltrada) &&
          (responsavel === TODOS || chaveDoResponsavel(ronda) === responsavel),
      ),
    [rondas, unidadeFiltrada, responsavel],
  );
  const deHoje = daUnidadeEResponsavel.filter((ronda) => ronda.data_prevista === hoje);
  const emAndamentoHoje = deHoje.filter((ronda) => ronda.situacao === "em_andamento").length;
  const previstasHoje = deHoje.filter((ronda) => ronda.situacao === "prevista").length;
  const naoRealizadas = daUnidadeEResponsavel.filter(
    (ronda) => ronda.situacao === "nao_realizada",
  ).length;
  const parciais = daUnidadeEResponsavel.filter(
    (ronda) => ronda.situacao === "realizada_parcialmente",
  ).length;
  // Da lista, e não dos indicadores: o cartão filtra a lista, e o número tem
  // de bater com as linhas (responsável e ronda em andamento inclusive).
  const comDuracaoSuspeita = daUnidadeEResponsavel.filter(
    (ronda) => (ronda.salas_duracao_suspeita ?? 0) > 0,
  );
  const salasComDuracaoSuspeita = comDuracaoSuspeita.reduce(
    (soma, ronda) => soma + (ronda.salas_duracao_suspeita ?? 0),
    0,
  );

  // Só quem gere alguma unidade valida ronda (STC-1227). A fila vem da
  // própria API, dos últimos 120 dias, e não do período da tela: a ronda
  // de semanas atrás ainda sem validar continua aparecendo.
  const veValidacao = gereAUnidadeFiltrada;
  const filaDeValidacao = useRondasAguardandoValidacao(gereAlguma);
  const aguardandoDaApi = filaDeValidacao.rondas;
  const aguardandoValidacaoNaVista = useMemo(
    () =>
      (aguardandoDaApi ?? []).filter(
        (ronda) =>
          ronda.pode_validar &&
          (unidadeFiltrada === null || ronda.unidade === unidadeFiltrada) &&
          (responsavel === TODOS || chaveDoResponsavel(ronda) === responsavel),
      ),
    [aguardandoDaApi, unidadeFiltrada, responsavel],
  );
  const aguardandoValidacao = aguardandoValidacaoNaVista.length;
  const filtrandoValidacao = soAguardandoValidacao && veValidacao;

  // O painel do celular conta as mesmas rondas do Cumprimento: programadas e
  // manuais (a surpresa e a não programada ficam fora), das unidades que a
  // pessoa gere. Da lista, e não dos indicadores, para o número de cada
  // quadro bater com a lista ao tocar nele.
  const quadroLigado =
    ehMobile && soDoPainel && (SITUACOES_ENCERRADAS as string[]).includes(situacao);
  const doPainel = useMemo(
    () =>
      daUnidadeEResponsavel.filter(
        (ronda) =>
          (ronda.origem === "programada" || ronda.origem === "manual") &&
          (!gereAUnidadeFiltrada || ronda.pode_gerir),
      ),
    [daUnidadeEResponsavel, gereAUnidadeFiltrada],
  );

  const linhas = useMemo(() => {
    const base = filtrandoValidacao
      ? aguardandoValidacaoNaVista
      : quadroLigado
        ? doPainel
        : daUnidadeEResponsavel;
    const filtradas = base.filter(
      (ronda) =>
        (situacao === TODAS || ronda.situacao === situacao) &&
        (!soHoje || ronda.data_prevista === hoje) &&
        (!filtrandoDuracaoSuspeita || (ronda.salas_duracao_suspeita ?? 0) > 0) &&
        (!soComDivergencia || teveDivergencia(ronda)),
    );
    return ordenarRondas(filtradas, ordenacao);
  }, [
    soComDivergencia,
    aguardandoValidacaoNaVista,
    daUnidadeEResponsavel,
    doPainel,
    quadroLigado,
    situacao,
    soHoje,
    filtrandoDuracaoSuspeita,
    filtrandoValidacao,
    hoje,
    ordenacao,
  ]);

  const contagemDoPainel = {
    realizada: doPainel.filter((ronda) => ronda.situacao === "realizada").length,
    realizada_parcialmente: doPainel.filter((ronda) => ronda.situacao === "realizada_parcialmente")
      .length,
    nao_realizada: doPainel.filter((ronda) => ronda.situacao === "nao_realizada").length,
    // A não realizada não tem salas; a realizada não deixa nenhuma para trás.
    salasNaoInspecionadas: mostraCumprimento
      ? doPainel
          .filter((ronda) => ronda.situacao === "realizada_parcialmente")
          .reduce(
            (soma, ronda) => soma + (ronda.salas_total ?? 0) - (ronda.salas_finalizadas ?? 0),
            0,
          )
      : null,
  };

  const filtroRapido: FiltroRapido | null = quadroLigado
    ? (situacao as SituacaoEncerrada)
    : soHoje
      ? "hoje"
      : filtrandoDuracaoSuspeita
        ? "duracao_suspeita"
        : filtrandoValidacao
          ? "validacao"
          : null;

  // Um filtro rápido por vez; tocar no ligado volta para todas.
  function escolherFiltroRapido(alvo: FiltroRapido) {
    const desligar = filtroRapido === alvo;
    const ehQuadro = (SITUACOES_ENCERRADAS as string[]).includes(alvo);
    setSoHoje(!desligar && alvo === "hoje");
    setSoDuracaoSuspeita(!desligar && alvo === "duracao_suspeita");
    setSoAguardandoValidacao(!desligar && alvo === "validacao");
    setSoDoPainel(!desligar && ehQuadro);
    if (ehQuadro) setSituacao(desligar ? TODAS : (alvo as SituacaoEncerrada));
    else if (quadroLigado) setSituacao(TODAS);
  }

  // Um botão sem nada a mostrar some, menos o que está ligado.
  const botoesRapidos: BotaoRapido[] = [];
  if (deHoje.length > 0 || soHoje) {
    botoesRapidos.push({
      valor: "hoje",
      numero: deHoje.length,
      rotulo: "Hoje",
      legenda:
        emAndamentoHoje > 0
          ? `${emAndamentoHoje} em andamento`
          : `${previstasHoje} ${previstasHoje === 1 ? "prevista" : "previstas"}`,
      cor: "azul",
    });
  }
  if (veDuracaoSuspeita && (salasComDuracaoSuspeita > 0 || filtrandoDuracaoSuspeita)) {
    botoesRapidos.push({
      valor: "duracao_suspeita",
      numero: salasComDuracaoSuspeita,
      rotulo: "Duração suspeita",
      legenda: `${salasComDuracaoSuspeita === 1 ? "sala" : "salas"} em ${comDuracaoSuspeita.length} ${comDuracaoSuspeita.length === 1 ? "ronda" : "rondas"}`,
      cor: "laranja",
    });
  }
  // Sem número enquanto carrega ou se falhou: um 0 diria que não há nada.
  if (veValidacao && aguardandoDaApi && (aguardandoValidacao > 0 || filtrandoValidacao)) {
    botoesRapidos.push({
      valor: "validacao",
      numero: aguardandoValidacao,
      rotulo: "A validar",
      legenda: aguardandoValidacao === 1 ? "ronda" : "rondas",
      cor: "verde-agua",
    });
  }

  // Clicar no cartão já selecionado volta para todas.
  function filtrarSituacaoPeloCartao(alvo: SituacaoRonda) {
    setSituacao((atual) => (atual === alvo ? TODAS : alvo));
  }

  const periodoPadrao = {
    data_de: somarDias(hoje, -DIAS_ANTES),
    data_ate: somarDias(hoje, DIAS_DEPOIS),
  };
  const temFiltrosAtivos =
    unidadeFiltrada !== null ||
    responsavel !== TODOS ||
    situacao !== TODAS ||
    soHoje ||
    filtrandoDuracaoSuspeita ||
    filtrandoValidacao ||
    soComDivergencia ||
    dataDe !== periodoPadrao.data_de ||
    dataAte !== periodoPadrao.data_ate;

  // Situação ligada por um quadro não conta na folha: o quadro já mostra.
  const filtrosAtivosNoCelular =
    (unidadeFiltrada !== null ? 1 : 0) +
    (responsavel !== TODOS ? 1 : 0) +
    (situacao !== TODAS && !quadroLigado ? 1 : 0) +
    (dataDe !== periodoPadrao.data_de || dataAte !== periodoPadrao.data_ate ? 1 : 0);
  const erroDoRascunho = rascunho ? erroDoPeriodo(rascunho.dataDe, rascunho.dataAte) : null;

  function abrirFolha() {
    setRascunho({
      dataDe,
      dataAte,
      unidade: unidadeFiltrada === null ? TODAS : String(unidadeFiltrada),
      responsavel,
      situacao,
    });
  }

  function aplicarRascunho() {
    if (!rascunho || erroDoRascunho) return;
    setDataDe(rascunho.dataDe);
    setDataAte(rascunho.dataAte);
    setResponsavel(rascunho.responsavel);
    // Outra situação na folha desliga o quadro, que só vale nas do painel.
    if (rascunho.situacao !== situacao) {
      setSituacao(rascunho.situacao);
      setSoDoPainel(false);
    }
    const unidadeAtual = unidadeFiltrada === null ? TODAS : String(unidadeFiltrada);
    if (rascunho.unidade !== unidadeAtual) filtrarUnidade(rascunho.unidade);
  }

  function limparFiltros() {
    setDataDe(periodoPadrao.data_de);
    setDataAte(periodoPadrao.data_ate);
    setResponsavel(TODOS);
    setSituacao(TODAS);
    setSoHoje(false);
    setSoDuracaoSuspeita(false);
    setSoAguardandoValidacao(false);
    setSoDoPainel(false);
    setSoComDivergencia(false);
    if (unidadeFiltrada !== null) filtrarUnidade(TODAS);
  }

  useEffect(() => {
    if (!unidadeForaDoAcesso) return;
    toast.info("A unidade do link não está entre as suas: mostrando todas.");
    filtrarUnidade(TODAS);
    // filtrarUnidade só troca a URL; roda uma vez por unidade fora do acesso.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unidadeForaDoAcesso]);

  // A unidade fica na URL: o atalho da tela Unidades abre a lista já filtrada.
  function filtrarUnidade(valor: string) {
    const params = new URLSearchParams(searchParams.toString());
    // O que veio da Concordância só abre a tela: dali em diante vale o estado.
    for (const nome of ["data_de", "data_ate", "responsavel", "divergencia"]) params.delete(nome);
    if (valor === TODAS) params.delete("unidade");
    else params.set("unidade", valor);
    const busca = params.toString();
    router.replace(busca ? `${pathname}?${busca}` : pathname, { scroll: false });
  }

  // Topo das Rondas no celular (STC-1214): painel de cumprimento, botões
  // rápidos e a barra [ Filtros ] [ Ordenar ] [ + Surpresa ].
  const topoNoCelular = (
    <div className="flex flex-col gap-3 px-4 pt-4 pb-3">
      {rondas ? (
        <ResumoDasRondasNoCelular
          periodo={`${diaEMes(periodo.data_de)} a ${diaEMes(periodo.data_ate)}`}
          contagem={contagemDoPainel}
          mostraCumprimento={mostraCumprimento}
          botoes={botoesRapidos}
          ativo={filtroRapido}
          onFiltrar={escolherFiltroRapido}
        />
      ) : (
        <Skeleton className="h-[190px] w-full rounded-lg" />
      )}
      {/* Daqui para baixo, a lista e os controles dela. */}
      <div aria-hidden className="border-t border-border" />
      <FiltrosNoCelular
        ativos={filtrosAtivosNoCelular}
        onAbrir={abrirFolha}
        onLimpar={() =>
          setRascunho({
            dataDe: periodoPadrao.data_de,
            dataAte: periodoPadrao.data_ate,
            unidade: TODAS,
            responsavel: TODOS,
            situacao: TODAS,
          })
        }
        onAplicar={aplicarRascunho}
        podeAplicar={erroDoRascunho === null}
        aoLado={
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <OrdenarNoCelular
                opcoes={ORDENS_DA_LISTA_DE_RONDAS_NO_CELULAR}
                ordenacao={ordenacao}
                onOrdenar={setOrdenacao}
              />
            </div>
            {unidadesParaSurpresa.length > 0 && (
              <Button
                type="button"
                variant="outline"
                className="h-9 shrink-0 gap-1 px-3 text-[13px]"
                aria-label="Ronda surpresa"
                onClick={() => setSurpresaAberta(true)}
              >
                <Plus aria-hidden className="size-4" />
                {/* Abaixo de 360 px, só o "+": o Ordenar precisa do espaço. */}
                <span className="hidden min-[360px]:inline">Surpresa</span>
              </Button>
            )}
          </div>
        }
      >
        {rascunho && (
          <>
            <div className="flex w-full flex-col gap-1.5">
              <span className="text-[12.5px] font-medium text-muted-foreground">Período</span>
              <div className="flex gap-3">
                <CampoDeData
                  id="rondas-folha-de"
                  rotulo="De"
                  valor={rascunho.dataDe}
                  onChange={(valor) => setRascunho({ ...rascunho, dataDe: valor })}
                  invalido={Boolean(erroDoRascunho)}
                />
                <CampoDeData
                  id="rondas-folha-ate"
                  rotulo="Até"
                  valor={rascunho.dataAte}
                  onChange={(valor) => setRascunho({ ...rascunho, dataAte: valor })}
                  invalido={Boolean(erroDoRascunho)}
                />
              </div>
              {erroDoRascunho && (
                <p role="alert" className="text-[12.5px] text-destructive">
                  {erroDoRascunho}
                </p>
              )}
            </div>
            {(
              [
                {
                  rotulo: "Unidade",
                  valor: rascunho.unidade,
                  onChange: (valor: string) => setRascunho({ ...rascunho, unidade: valor }),
                  opcoes: [
                    [TODAS, "Todas as unidades"],
                    ...(rascunho.unidade !== TODAS &&
                    !opcoesDeUnidade.some((unidade) => String(unidade.id) === rascunho.unidade)
                      ? [[rascunho.unidade, nomeDaUnidadeFiltrada]]
                      : []),
                    ...opcoesDeUnidade.map((unidade) => [String(unidade.id), unidade.nome]),
                  ],
                },
                {
                  rotulo: "Responsável",
                  valor: rascunho.responsavel,
                  onChange: (valor: string) => setRascunho({ ...rascunho, responsavel: valor }),
                  opcoes: [[TODOS, "Todos os responsáveis"], ...opcoesDeResponsavel],
                },
                {
                  rotulo: "Situação",
                  valor: rascunho.situacao,
                  onChange: (valor: string) =>
                    setRascunho({ ...rascunho, situacao: valor as SituacaoRonda | typeof TODAS }),
                  opcoes: [
                    [TODAS, "Todas as situações"],
                    ...ORDEM_SITUACAO_RONDA.map((valor) => [valor, ROTULO_SITUACAO_RONDA[valor]]),
                  ],
                },
              ] as {
                rotulo: string;
                valor: string;
                onChange: (valor: string) => void;
                opcoes: [string, string][];
              }[]
            ).map((campo) => (
              <div key={campo.rotulo} className="flex w-full flex-col gap-1.5">
                <span className="text-[12.5px] font-medium text-muted-foreground">
                  {campo.rotulo}
                </span>
                <Select value={campo.valor} onValueChange={campo.onChange}>
                  <SelectTrigger aria-label={campo.rotulo} className="h-9 w-full text-[13px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper" className="max-h-72">
                    {campo.opcoes.map(([valor, nome]) => (
                      <SelectItem key={valor} value={valor}>
                        {nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </>
        )}
      </FiltrosNoCelular>
      {erroPeriodo && (
        <p role="alert" className="w-full text-[12.5px] text-destructive">
          {erroPeriodo}
        </p>
      )}
    </div>
  );

  return (
    <div ref={refPai} className={cn("flex h-full min-h-0 flex-col", ehMobile && "overflow-y-auto")}>
      {mensagemErro && !rondas ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-sm text-destructive">
          Não foi possível carregar as rondas: {mensagemErro}
          <Button type="button" variant="outline" size="sm" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          {ehMobile ? topoNoCelular : (
          <>
          {rondas && (
            // Seis cartões numa linha só a partir de 2xl, com o rótulo em duas
            // linhas, como no Absenteísmo: abaixo disso o rótulo não cabe, e
            // a grade fica em duas linhas de cartões compactos, de rótulo numa
            // linha só, para não empurrar a lista para baixo.
            <div
              className={cn(
                "grid grid-cols-2 gap-3 px-4 pt-4 sm:px-7",
                quantosCartoes === 4 ? "sm:grid-cols-4" : "sm:grid-cols-3",
                quantosCartoes === 6 && "2xl:grid-cols-6",
              )}
            >
              <CardIndicador
                rotulo="Rondas de hoje"
                rotuloEmDuasLinhas={quantosCartoes === 6 ? "2xl" : quantosCartoes > 3}
                compacto
                valor={deHoje.length}
                legenda={
                  deHoje.length > 0
                    ? `${emAndamentoHoje} em andamento · ${previstasHoje} ${previstasHoje === 1 ? "prevista" : "previstas"}`
                    : "nenhuma para hoje"
                }
                cor={deHoje.length > 0 ? "andamento" : "neutro"}
                Icone={CalendarClock}
                onClick={() => setSoHoje((atual) => !atual)}
                selecionado={soHoje}
              />
              <CardIndicador
                rotulo="Não realizadas"
                rotuloEmDuasLinhas={quantosCartoes === 6 ? "2xl" : quantosCartoes > 3}
                compacto
                valor={naoRealizadas}
                legenda={naoRealizadas > 0 ? "só voltam a valer se remarcadas" : "nenhuma no período"}
                cor={naoRealizadas > 0 ? "vencido" : "neutro"}
                Icone={CalendarX}
                onClick={() => filtrarSituacaoPeloCartao("nao_realizada")}
                selecionado={situacao === "nao_realizada"}
                dica="Rondas do período em que nenhuma sala foi iniciada no dia"
              />
              <CardIndicador
                rotulo="Realizadas parcialmente"
                rotuloEmDuasLinhas={quantosCartoes === 6 ? "2xl" : quantosCartoes > 3}
                compacto
                valor={parciais}
                legenda={parciais > 0 ? "com sala que ficou para trás" : "nenhuma no período"}
                cor={parciais > 0 ? "atencao" : "neutro"}
                Icone={CircleDashed}
                onClick={() => filtrarSituacaoPeloCartao("realizada_parcialmente")}
                selecionado={situacao === "realizada_parcialmente"}
                dica="Rondas encerradas com sala Não inspecionada ou Interrompida"
              />
              {mostraCumprimento && (
                <>
                  <CardIndicador
                    rotulo="Cumprimento"
                    rotuloEmDuasLinhas={quantosCartoes === 6 ? "2xl" : quantosCartoes > 3}
                    compacto
                    valor={
                      indicadoresDasRondas?.percentual_realizadas == null
                        ? "—"
                        : percentualLegivel(indicadoresDasRondas.percentual_realizadas)
                    }
                    legenda={
                      !indicadoresDasRondas
                        ? legendaSemIndicadores
                        : indicadoresDasRondas.previstas > 0
                          ? `${indicadoresDasRondas.realizadas} de ${indicadoresDasRondas.previstas} previstas realizadas`
                          : "nenhuma prevista encerrada"
                    }
                    cor={indicadoresDasRondas?.percentual_realizadas == null ? "neutro" : "andamento"}
                    Icone={CalendarCheck}
                    dica="Rondas programadas e manuais já encerradas no período que foram realizadas por completo. Conta todos os responsáveis."
                  />
                  <CardIndicador
                    rotulo="Salas não inspecionadas"
                    rotuloEmDuasLinhas={quantosCartoes === 6 ? "2xl" : quantosCartoes > 3}
                    compacto
                    valor={indicadoresDasRondas?.salas.nao_inspecionadas ?? "—"}
                    legenda={
                      !indicadoresDasRondas
                        ? legendaSemIndicadores
                        : indicadoresDasRondas.salas.percentual_inspecionadas === null
                          ? "nenhuma sala em ronda encerrada"
                          : `${percentualLegivel(indicadoresDasRondas.salas.percentual_inspecionadas)} inspecionadas`
                    }
                    cor={(indicadoresDasRondas?.salas.nao_inspecionadas ?? 0) > 0 ? "atencao" : "neutro"}
                    Icone={DoorOpen}
                    dica="Salas das rondas programadas e manuais já encerradas no período que ficaram Não inspecionadas ou Interrompidas. Conta todos os responsáveis."
                  />
                </>
              )}
              {veDuracaoSuspeita && (
                <CardIndicador
                  rotulo="Duração suspeita"
                  rotuloEmDuasLinhas={quantosCartoes === 6 ? "2xl" : quantosCartoes > 3}
                  compacto
                  valor={salasComDuracaoSuspeita}
                  legenda={
                    comDuracaoSuspeita.length > 0
                      ? `${salasComDuracaoSuspeita === 1 ? "sala" : "salas"} em ${comDuracaoSuspeita.length} ${comDuracaoSuspeita.length === 1 ? "ronda" : "rondas"}`
                      : "nenhuma no período"
                  }
                  cor={salasComDuracaoSuspeita > 0 ? "atencao" : "neutro"}
                  Icone={Timer}
                  onClick={() => setSoDuracaoSuspeita((atual) => !atual)}
                  selecionado={filtrandoDuracaoSuspeita}
                  dica="Salas finalizadas em menos tempo que o mínimo dos Parâmetros de Manutenção"
                />
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 px-4 pt-4 pb-4 sm:px-7">
            {/* Mesmo campo de data dos filtros da Matriz ("Prazo até"): o
                rótulo dentro, com a borda e a altura dos Selects ao lado. */}
            <CampoDeData id="rondas-de" rotulo="De" valor={dataDe} onChange={setDataDe} invalido={Boolean(erroPeriodo)} />
            <CampoDeData id="rondas-ate" rotulo="Até" valor={dataAte} onChange={setDataAte} invalido={Boolean(erroPeriodo)} />
            <Select
              value={unidadeFiltrada === null ? TODAS : String(unidadeFiltrada)}
              onValueChange={filtrarUnidade}
            >
              <SelectTrigger size="sm" className="h-8 w-full sm:w-56" aria-label="Unidade">
                <SelectValue placeholder="Unidade" />
              </SelectTrigger>
              <SelectContent position="popper" className="max-h-72">
                <SelectItem value={TODAS}>Todas as unidades</SelectItem>
                {!unidadeFiltradaNasOpcoes && !unidadeForaDoAcesso && (
                  <SelectItem value={String(unidadeFiltrada)}>{nomeDaUnidadeFiltrada}</SelectItem>
                )}
                {opcoesDeUnidade.map((unidade) => (
                  <SelectItem key={unidade.id} value={String(unidade.id)}>
                    {unidade.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={responsavel} onValueChange={setResponsavel}>
              <SelectTrigger
                size="sm"
                className="h-8 w-[calc(50%-6px)] sm:w-48"
                aria-label="Responsável"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" className="max-h-72">
                <SelectItem value={TODOS}>Todos os responsáveis</SelectItem>
                {opcoesDeResponsavel.map(([chave, nome]) => (
                  <SelectItem key={chave} value={chave}>
                    {nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={situacao}
              onValueChange={(valor) => setSituacao(valor as SituacaoRonda | typeof TODAS)}
            >
              <SelectTrigger
                size="sm"
                className="h-8 w-[calc(50%-6px)] sm:w-48"
                aria-label="Situação"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value={TODAS}>Todas as situações</SelectItem>
                {ORDEM_SITUACAO_RONDA.map((valor) => (
                  <SelectItem key={valor} value={valor}>
                    {ROTULO_SITUACAO_RONDA[valor]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {veDuracaoSuspeita && (
              <label className="flex h-8 items-center gap-2 rounded-md border border-input px-3 text-[13px] shadow-xs">
                <Checkbox
                  checked={filtrandoDuracaoSuspeita}
                  onCheckedChange={(valor) => setSoDuracaoSuspeita(valor === true)}
                />
                Só com duração suspeita
              </label>
            )}
            {veValidacao && (
              <label
                title="Rondas dos últimos 120 dias ainda sem validação, mesmo fora do período escolhido."
                className="flex h-8 items-center gap-2 rounded-md border border-input px-3 text-[13px] shadow-xs"
              >
                <Checkbox
                  checked={filtrandoValidacao}
                  onCheckedChange={(valor) => setSoAguardandoValidacao(valor === true)}
                />
                {/* Sem número enquanto carrega ou se falhou: um 0 diria que não há nada a validar. */}
                Só aguardando validação{aguardandoDaApi ? ` (${aguardandoValidacao})` : ""}
              </label>
            )}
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
            {/* A ronda surpresa (STC-1228), nas unidades em que a pessoa a faz. */}
            {unidadesParaSurpresa.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 w-full sm:ml-auto sm:w-auto"
                onClick={() => setSurpresaAberta(true)}
              >
                <Eye aria-hidden className="size-4" />
                Ronda surpresa
              </Button>
            )}
            {MOSTRAR_NOVA_RONDA && unidadesParaNovaRonda.length > 0 && (
              <Button type="button" size="sm" className="h-8 w-full sm:ml-auto sm:w-auto" onClick={() => setNovaAberta(true)}>
                <Plus aria-hidden className="size-4" />
                Nova ronda
              </Button>
            )}
            {erroPeriodo && (
              <p role="alert" className="w-full text-[12.5px] text-destructive">
                {erroPeriodo}
              </p>
            )}
          </div>
          </>
          )}

          {mensagemErro && (
            <div
              role="alert"
              className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive sm:mx-7"
            >
              Não foi possível atualizar as rondas: {mensagemErro}
              <Button type="button" variant="outline" size="sm" onClick={recarregar}>
                Tentar novamente
              </Button>
            </div>
          )}

          {filtrandoValidacao && filaDeValidacao.mensagemErro && (
            <div
              role="alert"
              className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive sm:mx-7"
            >
              Não foi possível carregar as rondas aguardando validação: {filaDeValidacao.mensagemErro}
              <Button type="button" variant="outline" size="sm" onClick={filaDeValidacao.recarregar}>
                Tentar novamente
              </Button>
            </div>
          )}

          {soComDivergencia && (
            <div className="mx-4 mb-3 flex items-center justify-between gap-2 rounded-md border border-secondary/30 bg-secondary/5 px-3 py-2 text-[12.5px] text-foreground sm:mx-7">
              <span>Só as rondas validadas com divergência</span>
              <button
                type="button"
                onClick={() => setSoComDivergencia(false)}
                className="flex shrink-0 items-center gap-1 font-semibold text-secondary outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <X aria-hidden className="size-3.5" />
                Ver todas
              </button>
            </div>
          )}

          {ehMobile ? (
            <RondasEmCartoes
              rondas={ordenacao ? linhas : hojePrimeiro(linhas, hoje)}
              hoje={hoje}
              carregandoPrimeiraVez={
                carregandoPrimeiraVez || (filtrandoValidacao && filaDeValidacao.carregando)
              }
              atualizando={atualizando}
              onRemarcar={setRemarcando}
              onEncerrar={setEncerrando}
            />
          ) : (
          <TabelaRondas
            rondas={linhas}
            hoje={hoje}
            carregandoPrimeiraVez={carregandoPrimeiraVez || (filtrandoValidacao && filaDeValidacao.carregando)}
            atualizando={atualizando}
            ordenacao={ordenacao}
            onOrdenar={(campo) => setOrdenacao((atual) => proximaOrdenacao(atual, campo))}
            rolagemNaPagina={ehMobile}
            onRemarcar={setRemarcando}
            onEncerrar={setEncerrando}
            refTabela={refTabela}
            maxHeight={maxHeight}
          />
          )}
        </>
      )}

      <ModalNovaRonda
        aberto={novaAberta}
        onFechar={() => setNovaAberta(false)}
        unidades={unidadesParaNovaRonda}
        unidadeInicial={unidadeFiltrada}
        // A ronda nova é Prevista e o responsável vem no mesmo formato da
        // chave do filtro ("usuario:7").
        estaNaVista={(data, unidade, responsavelDaNova) =>
          data >= periodo.data_de &&
          data <= periodo.data_ate &&
          (unidadeFiltrada === null || unidade === unidadeFiltrada) &&
          (situacao === TODAS || situacao === "prevista") &&
          (!soHoje || data === hoje) &&
          !filtrandoDuracaoSuspeita &&
          !filtrandoValidacao &&
          (responsavel === TODOS || responsavel === responsavelDaNova)
        }
      />
      <ModalRondaSurpresa
        aberto={surpresaAberta}
        onFechar={() => setSurpresaAberta(false)}
        unidades={unidadesParaSurpresa}
        unidadeInicial={unidadeFiltrada}
        // A surpresa nasce Prevista, com quem a cria de responsável.
        estaNaVista={(data, unidade) =>
          data >= periodo.data_de &&
          data <= periodo.data_ate &&
          (unidadeFiltrada === null || unidade === unidadeFiltrada) &&
          (situacao === TODAS || situacao === "prevista") &&
          (!soHoje || data === hoje) &&
          !filtrandoDuracaoSuspeita &&
          !filtrandoValidacao &&
          (responsavel === TODOS || responsavel === `usuario:${user?.usuarioId}`)
        }
      />
      <ModalRemarcarRonda ronda={remarcando} onFechar={() => setRemarcando(null)} />
      <ModalEncerrarRonda ronda={encerrando} onFechar={() => setEncerrando(null)} />
    </div>
  );
}
