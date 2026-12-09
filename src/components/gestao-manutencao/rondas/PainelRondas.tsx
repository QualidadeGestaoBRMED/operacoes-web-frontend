"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CalendarCheck, CalendarClock, CalendarX, CircleDashed, DoorOpen, Eye, Plus, Timer, X } from "lucide-react";
import { CardIndicador } from "@/components/gestao-rh/CardIndicador";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  const [dataDe, setDataDe] = useState(() => somarDias(hoje, -DIAS_ANTES));
  const [dataAte, setDataAte] = useState(() => somarDias(hoje, DIAS_DEPOIS));
  const [situacao, setSituacao] = useState<SituacaoRonda | typeof TODAS>(TODAS);
  const [responsavel, setResponsavel] = useState<string>(TODOS);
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

  // Período inválido não vai para a API: a lista fica no último válido.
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

  const linhas = useMemo(() => {
    const base = filtrandoValidacao ? aguardandoValidacaoNaVista : daUnidadeEResponsavel;
    const filtradas = base.filter(
      (ronda) =>
        (situacao === TODAS || ronda.situacao === situacao) &&
        (!soHoje || ronda.data_prevista === hoje) &&
        (!filtrandoDuracaoSuspeita || (ronda.salas_duracao_suspeita ?? 0) > 0),
    );
    return ordenarRondas(filtradas, ordenacao);
  }, [
    aguardandoValidacaoNaVista,
    daUnidadeEResponsavel,
    situacao,
    soHoje,
    filtrandoDuracaoSuspeita,
    filtrandoValidacao,
    hoje,
    ordenacao,
  ]);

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
    dataDe !== periodoPadrao.data_de ||
    dataAte !== periodoPadrao.data_ate;

  function limparFiltros() {
    setDataDe(periodoPadrao.data_de);
    setDataAte(periodoPadrao.data_ate);
    setResponsavel(TODOS);
    setSituacao(TODAS);
    setSoHoje(false);
    setSoDuracaoSuspeita(false);
    setSoAguardandoValidacao(false);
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
    if (valor === TODAS) params.delete("unidade");
    else params.set("unidade", valor);
    const busca = params.toString();
    router.replace(busca ? `${pathname}?${busca}` : pathname, { scroll: false });
  }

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
