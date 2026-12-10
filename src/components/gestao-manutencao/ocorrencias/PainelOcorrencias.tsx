"use client";

import { useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CircleCheckBig, ClipboardList, Plus, Repeat, TriangleAlert, X } from "lucide-react";
import { AlterarPrazoSection } from "@/components/demanda/AlterarPrazoSection";
import { FiltrosNoCelular } from "@/components/FiltrosNoCelular";
import { OrdenarNoCelular } from "@/components/OrdenarNoCelular";
import { AtalhoDoResumo, ResumoEmBotoes } from "@/components/ResumoEmBotoes";
import { CardIndicador } from "@/components/CardIndicador";
import { Button } from "@/components/ui/button";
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
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useAlcanceNoModulo, veSoOsProprios } from "@/hooks/useModulosNavegacao";
import { useRonda, useUnidadesManutencao } from "@/hooks/useGestaoManutencao";
import { useIndicadoresManutencao, useOcorrencias } from "@/hooks/useOcorrenciasManutencao";
import { ROTULO_CATEGORIA, tempoLegivel } from "@/lib/gestaoManutencao";
import { formatarDataISO } from "@/lib/gestaoRH";
import {
  chaveDaRonda,
  ORDEM_CLASSIFICACAO_OCORRENCIA,
  ORDEM_STATUS_OCORRENCIA,
  ordenarOcorrencias,
  ROTULO_CLASSIFICACAO_OCORRENCIA,
  ROTA_RECORRENCIA,
  ROTULO_STATUS_OCORRENCIA,
  STATUS_FINAIS_OCORRENCIA,
  type CampoOrdenavelGrupos,
  type CampoOrdenavelOcorrencias,
} from "@/lib/ocorrenciasManutencao";
import { proximaOrdenacao, type Ordenacao } from "@/lib/ordenacao";
import { cn } from "@/lib/utils";
import type {
  CategoriaEquipamento,
  ClassificacaoOcorrencia,
  IndicadoresDasOcorrencias,
  Ocorrencia,
  OcorrenciaDetalhe,
  StatusOcorrencia,
} from "@/types/gestaoManutencao";
import { DetalheOcorrencia } from "./DetalheOcorrencia";
import { ModalCancelarOcorrencia } from "./ModalCancelarOcorrencia";
import { ModalNovaOcorrencia } from "./ModalNovaOcorrencia";
import { TabelaOcorrencias } from "./TabelaOcorrencias";
import { OcorrenciasEmCartoes, ORDENS_DAS_OCORRENCIAS_NO_CELULAR } from "./OcorrenciasEmCartoes";
import { ORDENS_DAS_RONDAS_NO_CELULAR, VisaoPorRonda } from "./VisaoPorRonda";

const TODOS = "todos";
type Visao = "ronda" | "ocorrencia";
const OPCOES_DE_VISAO: [Visao, string][] = [
  ["ronda", "Por ronda"],
  ["ocorrencia", "Por ocorrência"],
];
/** Status "em aberto": tudo que ainda não foi Concluída nem Cancelada. */
const EM_ABERTO = "abertas";
const PERIODO_MAXIMO_DIAS = 366;
const ESPACO_ABAIXO_DA_TABELA = 12 + 18 + 28;

type FiltroStatus = StatusOcorrencia | typeof EM_ABERTO | typeof TODOS;

/**
 * No celular, os botões do resumo (STC-1211) substituem o filtro de status:
 * cada um é um status da lista, e Registradas e Concluídas também ficam no
 * período do resumo, para o número do botão ser o que a lista mostra.
 */
type Recorte = "em_aberto" | "registradas" | "concluidas";
const STATUS_DO_RECORTE: Record<Recorte, FiltroStatus> = {
  em_aberto: EM_ABERTO,
  registradas: TODOS,
  concluidas: "concluida",
};

const DIA_EM_SAO_PAULO = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" });

/** A data de abertura no período (AAAA-MM-DD), no fuso do backend. */
function abertaNoPeriodo(
  ocorrencia: Ocorrencia,
  periodo: { data_de: string; data_ate: string },
): boolean {
  const dia = DIA_EM_SAO_PAULO.format(new Date(ocorrencia.aberta_em));
  return dia >= periodo.data_de && dia <= periodo.data_ate;
}

/** Os filtros escolhidos na folha do celular antes do "Aplicar". */
type Rascunho = {
  dataDe: string;
  dataAte: string;
  unidade: string;
  sala: string;
  categoria: CategoriaEquipamento | typeof TODOS;
  status: FiltroStatus;
  classificacao: ClassificacaoOcorrencia | typeof TODOS;
  responsavel: string;
  /** "Mostrar" (STC-1215): não é filtro, não conta no botão e o Limpar não mexe. */
  visao: Visao;
};

function numeroDaUrl(valor: string | null): number | null {
  if (!valor || !/^\d+$/.test(valor)) return null;
  return Number(valor);
}

function dataDaUrl(valor: string | null): string {
  return valor && /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : "";
}

/** Sem status na URL, abre nas Em aberto: o que ainda pede ação. */
function statusDaUrl(valor: string | null): FiltroStatus {
  if (valor === TODOS) return TODOS;
  return ORDEM_STATUS_OCORRENCIA.includes(valor as StatusOcorrencia)
    ? (valor as StatusOcorrencia)
    : EM_ABERTO;
}

function diasEntre(de: string, ate: string): number {
  const [a1, m1, d1] = de.split("-").map(Number);
  const [a2, m2, d2] = ate.split("-").map(Number);
  return (Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000;
}

/** Período incompleto vale; ao contrário ou longo demais, não. */
function erroDoPeriodo(de: string, ate: string): string | null {
  if (!de || !ate) return null;
  if (ate < de) return "A data final vem depois da inicial.";
  if (diasEntre(de, ate) > PERIODO_MAXIMO_DIAS) {
    return `Escolha um período de até ${PERIODO_MAXIMO_DIAS} dias.`;
  }
  return null;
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

function Filtro<T extends string>({
  rotulo,
  valor,
  onChange,
  opcoes,
  todos,
  largura = "sm:w-48",
  rotuloVisivel = false,
}: {
  rotulo: string;
  valor: T;
  onChange: (valor: T) => void;
  opcoes: [string, string][];
  todos: string;
  largura?: string;
  /** Na folha do celular, o nome do filtro vai escrito antes do valor. */
  rotuloVisivel?: boolean;
}) {
  return (
    <Select value={valor} onValueChange={(proximo) => onChange(proximo as T)}>
      <SelectTrigger
        size="sm"
        className={cn("h-8 w-[calc(50%-6px)]", largura, rotuloVisivel && "h-10")}
        aria-label={rotulo}
      >
        {rotuloVisivel ? (
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 text-muted-foreground">{rotulo}</span>
            <span className="truncate">
              <SelectValue />
            </span>
          </span>
        ) : (
          <SelectValue />
        )}
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-72">
        <SelectItem value={TODOS}>{todos}</SelectItem>
        {opcoes.map(([chave, nome]) => (
          <SelectItem key={chave} value={chave}>
            {nome}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function opcoesUnicas(
  ocorrencias: Ocorrencia[],
  extrair: (ocorrencia: Ocorrencia) => { id: number; nome: string } | null,
): [string, string][] {
  const vistos = new Map<string, string>();
  for (const ocorrencia of ocorrencias) {
    const valor = extrair(ocorrencia);
    if (valor) vistos.set(String(valor.id), valor.nome);
  }
  return [...vistos].toSorted((a, b) => a[1].localeCompare(b[1]));
}

/** A Recorrência no período e na unidade dos cartões. */
function rotaDaRecorrencia(
  periodo: { data_de: string; data_ate: string },
  unidade: number | null,
): string {
  const params = new URLSearchParams(periodo);
  if (unidade !== null) params.set("unidade", String(unidade));
  return `${ROTA_RECORRENCIA}?${params}`;
}

function plural(quantidade: number, singular: string, varios: string) {
  return quantidade === 1 ? singular : varios;
}

/**
 * Cartões de resumo (RF-018). Seguem o período e a unidade da tela (sem
 * período, os últimos 30 dias); os outros filtros, não. As em aberto são as
 * de hoje, de qualquer data.
 */
function CartoesOcorrencias({
  indicadores,
  periodo,
  nomeDaUnidade,
  onRecorrencia,
}: {
  indicadores: IndicadoresDasOcorrencias;
  periodo: { data_de: string; data_ate: string };
  /** Unidade filtrada; sem filtro, todas. */
  nomeDaUnidade: string | null;
  onRecorrencia: () => void;
}) {
  const { em_aberto: emAberto } = indicadores;
  const doPeriodo = `De ${formatarDataISO(periodo.data_de)} a ${formatarDataISO(periodo.data_ate)}. Segue o período e a unidade; os outros filtros, não.`;
  const porStatus = ORDEM_STATUS_OCORRENCIA.filter(
    (status): status is keyof typeof emAberto.por_status =>
      !STATUS_FINAIS_OCORRENCIA.includes(status) &&
      emAberto.por_status[status as keyof typeof emAberto.por_status] > 0,
  )
    .map((status) => `${ROTULO_STATUS_OCORRENCIA[status]}: ${emAberto.por_status[status]}`)
    .join(" · ");
  // Recorrente é o que se repete: com uma ocorrência só, não há destaque.
  const topo = indicadores.equipamentos_mais_recorrentes[0];
  const maisRecorrente = topo && topo.quantidade >= 2 ? topo : undefined;
  return (
    <div className="grid grid-cols-2 gap-3 px-4 pt-4 sm:grid-cols-4 sm:px-7">
      {/* O período dos cartões não é o da lista (sem datas, a lista traz as
          em aberto e as encerradas dos últimos 90 dias): fica escrito aqui,
          sem depender da dica. */}
      <p className="col-span-2 -mb-1 text-[12px] text-muted-foreground sm:col-span-4">
        Resumo de {formatarDataISO(periodo.data_de)} a {formatarDataISO(periodo.data_ate)}
        {" · "}
        {nomeDaUnidade ?? "todas as unidades"}
      </p>
      <CardIndicador
        rotulo="Em aberto"
        valor={emAberto.total}
        legenda={
          emAberto.total > 0 && emAberto.tempo_medio_em_aberto_segundos !== null
            ? `há ${tempoLegivel(emAberto.tempo_medio_em_aberto_segundos)} em média`
            : "nenhuma em aberto"
        }
        cor={emAberto.total > 0 ? "atencao" : "neutro"}
        Icone={ClipboardList}
        dica={`Hoje, de qualquer data. Segue a unidade; os outros filtros, não.${porStatus ? ` ${porStatus}.` : ""}`}
      />
      <CardIndicador
        rotulo="Registradas"
        valor={indicadores.registradas}
        legenda={`${indicadores.fora_de_rota} fora de rota`}
        cor={indicadores.registradas > 0 ? "andamento" : "neutro"}
        Icone={TriangleAlert}
        dica={`${doPeriodo} Fora de rota: as avulsas, abertas sem ronda.`}
      />
      <CardIndicador
        rotulo="Concluídas"
        valor={indicadores.concluidas}
        legenda={
          indicadores.concluidas === 0
            ? "nenhuma no período"
            : indicadores.tempo_medio_ate_conclusao_segundos !== null
              ? `em ${tempoLegivel(indicadores.tempo_medio_ate_conclusao_segundos)} em média`
              : // Só "Já corrigi", que fica fora do tempo médio.
                "todas corrigidas na hora"
        }
        cor="neutro"
        Icone={CircleCheckBig}
        dica={`${doPeriodo} Das registradas no período, as já concluídas. O tempo vai do registro à conclusão e não conta o Já corrigi.`}
      />
      <CardIndicador
        rotulo="Mais recorrente"
        valor={maisRecorrente?.quantidade ?? "—"}
        legenda={
          maisRecorrente
            ? `${maisRecorrente.nome} · ${maisRecorrente.sala_nome}`
            : "nenhum equipamento repetido"
        }
        cor={maisRecorrente ? "atencao" : "neutro"}
        Icone={Repeat}
        onClick={onRecorrencia}
        dica={
          maisRecorrente
            ? `${doPeriodo} ${maisRecorrente.quantidade} ${plural(maisRecorrente.quantidade, "ocorrência", "ocorrências")} em ${maisRecorrente.nome} (${maisRecorrente.unidade_nome}). Abre a Recorrência.`
            : `${doPeriodo} Abre a Recorrência.`
        }
      />
    </div>
  );
}

/**
 * Tela Ocorrências: lista com filtros simultâneos e ordenação por coluna.
 * Unidade, status e a ocorrência aberta vêm da URL, para os atalhos de
 * outras telas (Unidades, card do Gestor de Demandas) abrirem já filtrados;
 * a Recorrência manda também o período, a sala e o equipamento.
 */
export function PainelOcorrencias() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // A Recorrência abre a lista com o período e a sala na URL; depois disso,
  // os campos são da tela.
  const [dataDe, setDataDe] = useState(() => dataDaUrl(searchParams.get("data_de")));
  const [dataAte, setDataAte] = useState(() => dataDaUrl(searchParams.get("data_ate")));
  const [sala, setSala] = useState<string>(() => {
    const daUrl = numeroDaUrl(searchParams.get("sala"));
    return daUrl === null ? TODOS : String(daUrl);
  });
  const [categoria, setCategoria] = useState<CategoriaEquipamento | typeof TODOS>(() => {
    const daUrl = searchParams.get("categoria");
    // Só as categorias de verdade: `in` aceitaria "toString" e "constructor".
    return daUrl && Object.hasOwn(ROTULO_CATEGORIA, daUrl) ? (daUrl as CategoriaEquipamento) : TODOS;
  });
  const [classificacao, setClassificacao] = useState<ClassificacaoOcorrencia | typeof TODOS>(
    TODOS,
  );
  const [responsavel, setResponsavel] = useState<string>(TODOS);
  const [ordenacao, setOrdenacao] = useState<Ordenacao<CampoOrdenavelOcorrencias> | null>(null);
  // Aqui e não na visão por ronda: no celular, o seletor de ordem fica ao
  // lado do botão "Filtros".
  const [ordenacaoDasRondas, setOrdenacaoDasRondas] =
    useState<Ordenacao<CampoOrdenavelGrupos> | null>(null);
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [cancelando, setCancelando] = useState<OcorrenciaDetalhe | null>(null);
  const [novaAberta, setNovaAberta] = useState(false);
  const { unidades } = useUnidadesManutencao();
  const unidadesDaNova = useMemo(
    () =>
      (unidades ?? [])
        .filter((opcao) => opcao.ativa)
        .map((opcao) => ({ id: opcao.id, nome: opcao.nome }))
        .toSorted((a, b) => a.nome.localeCompare(b.nome)),
    [unidades],
  );

  const ehMobile = useMediaQuery("(max-width: 639px)");
  const { refPai, refTabela, maxHeight } = useAlturaSemLinhaCortada(-ESPACO_ABAIXO_DA_TABELA);

  const unidade = numeroDaUrl(searchParams.get("unidade"));
  // A sala é da unidade: trocar a unidade por qualquer caminho (seletor,
  // botão voltar, atalho de Unidades com a tela aberta) volta a sala ao padrão.
  // A folha do celular aplica unidade e sala juntas: a sala escolhida fica
  // guardada até a unidade nova chegar pela URL.
  const [unidadeDaSala, setUnidadeDaSala] = useState(unidade);
  const [salaDaUnidadeNova, setSalaDaUnidadeNova] = useState<{
    unidade: number | null;
    sala: string;
  } | null>(null);
  if (unidadeDaSala !== unidade) {
    setUnidadeDaSala(unidade);
    setSala(salaDaUnidadeNova?.unidade === unidade ? salaDaUnidadeNova.sala : TODOS);
    setSalaDaUnidadeNova(null);
  }
  // A ronda vem do card no Gestor de Demandas (STC-1146): a lista traz todas
  // as dela, em qualquer status e data, e por isso abre em "Todos os status".
  const ronda = numeroDaUrl(searchParams.get("ronda"));
  const { ronda: daRonda, recarregar: recarregarRonda } = useRonda(ronda);
  const statusPadrao: FiltroStatus = ronda !== null ? TODOS : EM_ABERTO;
  const status = searchParams.has("status")
    ? statusDaUrl(searchParams.get("status"))
    : statusPadrao;
  // Equipamento: só pelo atalho da Recorrência, sem seletor próprio.
  const equipamento = numeroDaUrl(searchParams.get("equipamento"));
  const ocorrenciaNaUrl = numeroDaUrl(searchParams.get("ocorrencia"));
  // Por ronda (STC-1161) é o padrão; o atalho do equipamento (Recorrência)
  // é sobre o equipamento e abre por ocorrência.
  const visaoPadrao: Visao = equipamento !== null ? "ocorrencia" : "ronda";
  const visao: Visao =
    searchParams.get("visao") === "ocorrencia"
      ? "ocorrencia"
      : searchParams.get("visao") === "ronda"
        ? "ronda"
        : visaoPadrao;
  // A URL muda depois de um instante (router.replace): o detalhe fecha na
  // hora do clique, sem ficar aberto atrás do cancelamento até a URL mudar.
  const [detalheFechado, setDetalheFechado] = useState<number | null>(null);
  if (detalheFechado !== null && ocorrenciaNaUrl !== detalheFechado) setDetalheFechado(null);
  const ocorrenciaAberta = ocorrenciaNaUrl === detalheFechado ? null : ocorrenciaNaUrl;

  // Sem período, o backend devolve as abertas e as encerradas dos últimos 90
  // dias. Período incompleto ou inválido não vai para a busca.
  const erroPeriodo = erroDoPeriodo(dataDe, dataAte);
  const [periodo, setPeriodo] = useState<{ data_de?: string; data_ate?: string }>({});
  const periodoValido = erroPeriodo ? null : { data_de: dataDe || undefined, data_ate: dataAte || undefined };
  if (
    periodoValido &&
    (periodo.data_de !== periodoValido.data_de || periodo.data_ate !== periodoValido.data_ate)
  ) {
    setPeriodo(periodoValido);
  }

  const { ocorrencias, carregandoPrimeiraVez, atualizando, mensagemErro, recarregar } =
    useOcorrencias(ronda !== null ? { ronda } : periodo);
  // Os cartões são de quem gere alguma unidade, como as abas e a
  // Recorrência (EFP, Etapa 7). O profissional e a Arquitetura chegam pelos
  // links da sala e do e-mail e ficam só com a lista: para a Arquitetura, que
  // lê todas as unidades, os cartões das unidades visíveis viriam zerados.
  // Com a ronda, a lista é só dela, e os cartões (do período) contariam
  // outra coisa: ficam escondidos, com a Recorrência.
  const veOsCartoes = !veSoOsProprios(useAlcanceNoModulo("gestao-manutencao")) && ronda === null;
  const {
    indicadores,
    carregando: carregandoIndicadores,
    mensagemErro: erroIndicadores,
    recarregar: recarregarIndicadores,
  } = useIndicadoresManutencao(
    { ...periodo, unidade: unidade ?? undefined },
    veOsCartoes,
  );
  const todas = useMemo(() => ocorrencias ?? [], [ocorrencias]);

  const opcoesDeUnidade = useMemo(() => opcoesUnicas(todas, (o) => o.unidade), [todas]);
  const daUnidade = useMemo(
    () => todas.filter((o) => unidade === null || o.unidade.id === unidade),
    [todas, unidade],
  );
  const opcoesDeSala = useMemo(() => opcoesUnicas(daUnidade, (o) => o.sala), [daUnidade]);
  const opcoesDeResponsavel = useMemo(
    () => opcoesUnicas(todas, (o) => o.responsavel),
    [todas],
  );

  const semStatus = useMemo(
    () =>
      daUnidade.filter(
        (o) =>
          (sala === TODOS || String(o.sala?.id) === sala) &&
          (equipamento === null || o.equipamento?.id === equipamento) &&
          (categoria === TODOS || o.equipamento?.categoria === categoria) &&
          (classificacao === TODOS || o.classificacao_tratativa === classificacao) &&
          (responsavel === TODOS || String(o.responsavel?.id) === responsavel),
      ),
    [daUnidade, sala, equipamento, categoria, classificacao, responsavel],
  );

  // No celular, quem vê os cartões vê os botões de contagem no lugar deles.
  // Sem o resumo (erro ao buscar), o Status volta para a folha.
  const resumoEmBotoes = ehMobile && veOsCartoes && !(erroIndicadores && !indicadores);
  const periodoDoResumo = indicadores?.periodo ?? null;
  const recorte =
    (Object.keys(STATUS_DO_RECORTE) as Recorte[]).find(
      (opcao) => STATUS_DO_RECORTE[opcao] === status,
    ) ?? null;
  const periodoDoRecorte =
    resumoEmBotoes && (recorte === "registradas" || recorte === "concluidas")
      ? periodoDoResumo
      : null;

  const linhas = useMemo(() => {
    const filtradas = semStatus.filter(
      (o) =>
        (status === TODOS ||
          (status === EM_ABERTO ? !STATUS_FINAIS_OCORRENCIA.includes(o.status) : o.status === status)) &&
        (periodoDoRecorte === null || abertaNoPeriodo(o, periodoDoRecorte)),
    );
    return ordenarOcorrencias(filtradas, ordenacao);
  }, [semStatus, status, periodoDoRecorte, ordenacao]);

  // Contadas sobre a lista com os outros filtros: o número de cada botão é o
  // que a lista mostra ao tocar nele.
  const contagensDoResumo = useMemo(() => {
    if (!periodoDoResumo) return null;
    const abertas = semStatus.filter((o) => !STATUS_FINAIS_OCORRENCIA.includes(o.status));
    const registradas = semStatus.filter((o) => abertaNoPeriodo(o, periodoDoResumo));
    return {
      abertas,
      registradas,
      concluidas: registradas.filter((o) => o.status === "concluida"),
    };
  }, [semStatus, periodoDoResumo]);
  const nomeDoEquipamento = useMemo(
    () =>
      equipamento === null
        ? null
        : (todas.find((o) => o.equipamento?.id === equipamento)?.equipamento?.nome ??
          "equipamento escolhido"),
    [todas, equipamento],
  );

  function mudarVariosNaUrl(mudancas: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [nome, valor] of Object.entries(mudancas)) {
      if (valor === null) params.delete(nome);
      else params.set(nome, valor);
    }
    const busca = params.toString();
    router.replace(busca ? `${pathname}?${busca}` : pathname, { scroll: false });
  }

  function mudarNaUrl(nome: string, valor: string | null) {
    mudarVariosNaUrl({ [nome]: valor });
  }

  /**
   * Os filtros que a Recorrência manda na URL só abrem a tela: mudados aqui,
   * saem da URL, senão voltariam ao recarregar ou ao voltar à página.
   */
  function tirarDaUrl(...nomes: string[]) {
    if (!nomes.some((nome) => searchParams.has(nome))) return;
    mudarVariosNaUrl(Object.fromEntries(nomes.map((nome) => [nome, null])));
  }

  function fecharDetalhe() {
    setDetalheFechado(ocorrenciaNaUrl);
    mudarNaUrl("ocorrencia", null);
  }

  function filtrarUnidade(valor: string) {
    setSala(TODOS);
    // A sala e o equipamento são da unidade: com outra unidade, não valem.
    mudarVariosNaUrl({
      unidade: valor === TODOS ? null : valor,
      sala: null,
      equipamento: null,
    });
  }

  function filtrarSala(valor: string) {
    setSala(valor);
    tirarDaUrl("sala", "equipamento");
  }

  // Chegando pela Recorrência, a lista abre em todos os status e mostra as
  // canceladas, que a Recorrência não conta: o aviso explica a diferença.
  const veioDaRecorrencia = searchParams.get("recorrencia") === "1" && status === TODOS;
  // Enquanto a ronda carrega, "Ronda escolhida".
  const rotuloDaRonda = daRonda
    ? `Ronda de ${formatarDataISO(daRonda.data_prevista)} em ${daRonda.unidade_nome}`
    : "Ronda escolhida";

  const temFiltrosAtivos =
    unidade !== null ||
    ronda !== null ||
    status !== statusPadrao ||
    sala !== TODOS ||
    equipamento !== null ||
    categoria !== TODOS ||
    classificacao !== TODOS ||
    responsavel !== TODOS ||
    Boolean(dataDe) ||
    Boolean(dataAte);

  // Lista vazia: com filtro escolhido, sugere mudar os filtros; sem filtro
  // ("Em aberto" é o padrão da tela, e "Todos os status" não filtra), não há
  // ocorrência e o aviso diz isso.
  const filtrando =
    unidade !== null ||
    ronda !== null ||
    sala !== TODOS ||
    equipamento !== null ||
    categoria !== TODOS ||
    classificacao !== TODOS ||
    responsavel !== TODOS ||
    Boolean(dataDe) ||
    Boolean(dataAte) ||
    (status !== statusPadrao && status !== TODOS);
  const vazio = filtrando
    ? { titulo: "Nenhuma ocorrência encontrada", detalhe: "Mude o período ou os filtros." }
    : {
        titulo:
          // Sem período, o backend traz as encerradas só dos últimos 90 dias.
          status === EM_ABERTO
            ? "Nenhuma ocorrência em aberto"
            : "Nenhuma ocorrência nos últimos 90 dias",
        detalhe: "Os problemas registrados nas rondas e fora de rota aparecem aqui.",
      };

  function limparFiltros() {
    setDataDe("");
    setDataAte("");
    setSala(TODOS);
    setCategoria(TODOS);
    setClassificacao(TODOS);
    setResponsavel(TODOS);
    const params = new URLSearchParams(searchParams.toString());
    for (const nome of [
      "unidade",
      "status",
      "data_de",
      "data_ate",
      "sala",
      "categoria",
      "equipamento",
      "recorrencia",
      "ronda",
    ]) {
      params.delete(nome);
    }
    const busca = params.toString();
    router.replace(busca ? `${pathname}?${busca}` : pathname, { scroll: false });
  }

  // No celular, a contagem do botão "Filtros": os filtros aplicados que estão
  // na folha. O período conta como um.
  const filtrosAtivosNoCelular = [
    ronda === null && Boolean(dataDe || dataAte),
    unidade !== null,
    sala !== TODOS,
    categoria !== TODOS,
    // Com os botões do resumo, o status fica neles, fora da folha.
    !resumoEmBotoes && status !== statusPadrao,
    classificacao !== TODOS,
    responsavel !== TODOS,
  ].filter(Boolean).length;

  function abrirFolha() {
    setRascunho({
      dataDe,
      dataAte,
      unidade: unidade === null ? TODOS : String(unidade),
      sala,
      categoria,
      status,
      classificacao,
      responsavel,
      visao,
    });
  }

  function limparRascunho() {
    setRascunho((atual) => ({
      dataDe: "",
      dataAte: "",
      unidade: TODOS,
      sala: TODOS,
      categoria: TODOS,
      status: resumoEmBotoes ? status : statusPadrao,
      classificacao: TODOS,
      responsavel: TODOS,
      visao: atual?.visao ?? visao,
    }));
  }

  function mudarRascunho(mudancas: Partial<Rascunho>) {
    setRascunho((atual) => (atual ? { ...atual, ...mudancas } : atual));
  }

  /** Faz o mesmo que os campos do computador fariam, um por um. */
  function aplicarRascunho() {
    if (!rascunho) return;
    const unidadeNova = rascunho.unidade === TODOS ? null : Number(rascunho.unidade);
    const mudouUnidade = unidadeNova !== unidade;
    setDataDe(rascunho.dataDe);
    setDataAte(rascunho.dataAte);
    setCategoria(rascunho.categoria);
    setClassificacao(rascunho.classificacao);
    setResponsavel(rascunho.responsavel);
    if (mudouUnidade) setSalaDaUnidadeNova({ unidade: unidadeNova, sala: rascunho.sala });
    else setSala(rascunho.sala);

    const mudancas: Record<string, string | null> = {};
    if (rascunho.dataDe !== dataDe) mudancas.data_de = null;
    if (rascunho.dataAte !== dataAte) mudancas.data_ate = null;
    if (rascunho.categoria !== categoria) mudancas.categoria = null;
    if (mudouUnidade || rascunho.sala !== sala) {
      mudancas.sala = null;
      mudancas.equipamento = null;
    }
    if (mudouUnidade) mudancas.unidade = unidadeNova === null ? null : String(unidadeNova);
    if (rascunho.status !== status) {
      mudancas.status = rascunho.status === statusPadrao ? null : rascunho.status;
      mudancas.recorrencia = null;
    }
    // A visão escolhida na folha vale depois de aplicar, mesmo que o padrão
    // mude junto: sem o equipamento (trocou a sala ou a unidade), o padrão
    // volta a ser por ronda, e a escolha "Por ocorrência" precisa ir para a URL.
    const equipamentoDepois = "equipamento" in mudancas ? null : equipamento;
    const padraoDepois: Visao = equipamentoDepois !== null ? "ocorrencia" : "ronda";
    mudancas.visao = rascunho.visao === padraoDepois ? null : rascunho.visao;
    const naUrl = Object.entries(mudancas).filter(([nome, valor]) =>
      valor === null ? searchParams.has(nome) : searchParams.get(nome) !== valor,
    );
    if (naUrl.length > 0) mudarVariosNaUrl(Object.fromEntries(naUrl));
  }

  const erroDoRascunho = rascunho ? erroDoPeriodo(rascunho.dataDe, rascunho.dataAte) : null;
  const unidadeDoRascunho = rascunho?.unidade ?? TODOS;
  const opcoesDeSalaDoRascunho = useMemo(
    () =>
      opcoesUnicas(
        todas.filter(
          (o) => unidadeDoRascunho === TODOS || String(o.unidade.id) === unidadeDoRascunho,
        ),
        (o) => o.sala,
      ),
    [todas, unidadeDoRascunho],
  );

  const opcoesDeUnidadeNoFiltro: [string, string][] =
    unidade !== null && !opcoesDeUnidade.some(([id]) => id === String(unidade))
      ? [[String(unidade), "Unidade escolhida"], ...opcoesDeUnidade]
      : opcoesDeUnidade;
  const opcoesDeStatus: [string, string][] = [
    [EM_ABERTO, "Em aberto"],
    ...ORDEM_STATUS_OCORRENCIA.map((valor): [string, string] => [
      valor,
      ROTULO_STATUS_OCORRENCIA[valor],
    ]),
  ];
  const opcoesDeClassificacao: [string, string][] = ORDEM_CLASSIFICACAO_OCORRENCIA.map(
    (valor) => [valor, ROTULO_CLASSIFICACAO_OCORRENCIA[valor]],
  );

  function camposDaFolha(atual: Rascunho) {
    return (
      <>
        {/* A visão fica no topo, separada dos filtros: não filtra, só muda a
            forma da lista. */}
        <div className="flex w-full flex-col gap-1.5 border-b border-border pb-3">
          <span id="mostrar-ocorrencias" className="text-[12.5px] font-medium text-muted-foreground">
            Mostrar
          </span>
          <div
            role="group"
            aria-labelledby="mostrar-ocorrencias"
            className="grid grid-cols-2 rounded-md bg-muted p-0.5"
          >
            {OPCOES_DE_VISAO.map(([valor, rotulo]) => (
              <button
                key={valor}
                type="button"
                aria-pressed={atual.visao === valor}
                onClick={() => mudarRascunho({ visao: valor })}
                className={cn(
                  "rounded-md px-3 py-1.5 text-[13px] font-medium text-muted-foreground outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  atual.visao === valor && "bg-card font-semibold text-foreground shadow-xs",
                )}
              >
                {rotulo}
              </button>
            ))}
          </div>
        </div>
        {ronda === null && (
          <>
            <CampoDeData
              id="ocorrencias-de-folha"
              rotulo="De"
              valor={atual.dataDe}
              onChange={(valor) => mudarRascunho({ dataDe: valor })}
              invalido={Boolean(erroDoRascunho)}
            />
            <CampoDeData
              id="ocorrencias-ate-folha"
              rotulo="Até"
              valor={atual.dataAte}
              onChange={(valor) => mudarRascunho({ dataAte: valor })}
              invalido={Boolean(erroDoRascunho)}
            />
            {erroDoRascunho && (
              <p role="alert" className="w-full text-[12.5px] text-destructive">
                {erroDoRascunho}
              </p>
            )}
          </>
        )}
        <Filtro
          rotulo="Unidade"
          valor={atual.unidade}
          onChange={(valor) => mudarRascunho({ unidade: valor, sala: TODOS })}
          opcoes={opcoesDeUnidadeNoFiltro}
          todos="Todas as unidades"
          largura="w-full"
          rotuloVisivel
        />
        <Filtro
          rotulo="Sala"
          valor={atual.sala}
          onChange={(valor) => mudarRascunho({ sala: valor })}
          opcoes={opcoesDeSalaDoRascunho}
          todos="Todas as salas"
          largura="w-full"
          rotuloVisivel
        />
        <Filtro
          rotulo="Categoria"
          valor={atual.categoria}
          onChange={(valor) => mudarRascunho({ categoria: valor })}
          opcoes={Object.entries(ROTULO_CATEGORIA)}
          todos="Todas as categorias"
          largura="w-full"
          rotuloVisivel
        />
        {!resumoEmBotoes && (
          <Filtro
            rotulo="Status"
            valor={atual.status}
            onChange={(valor) => mudarRascunho({ status: valor })}
            opcoes={opcoesDeStatus}
            todos="Todos os status"
            largura="w-full"
            rotuloVisivel
          />
        )}
        <Filtro
          rotulo="Classificação"
          valor={atual.classificacao}
          onChange={(valor) => mudarRascunho({ classificacao: valor })}
          opcoes={opcoesDeClassificacao}
          todos="Todas"
          largura="w-full"
          rotuloVisivel
        />
        <Filtro
          rotulo="Responsável"
          valor={atual.responsavel}
          onChange={(valor) => mudarRascunho({ responsavel: valor })}
          opcoes={opcoesDeResponsavel}
          todos="Todos"
          largura="w-full"
          rotuloVisivel
        />
      </>
    );
  }

  function escolherRecorte(opcao: Recorte) {
    const valor = STATUS_DO_RECORTE[opcao];
    mudarVariosNaUrl({ status: valor === statusPadrao ? null : valor, recorrencia: null });
  }

  /**
   * A linha embaixo dos botões: começa pelo nome do botão escolhido, para se
   * ligar a ele, e traz a métrica antes do período.
   */
  function contextoDoRecorte(): ReactNode {
    if (!indicadores || !contagensDoResumo) return null;
    const { data_de: de, data_ate: ate } = indicadores.periodo;
    // Sem período escolhido, o resumo é o padrão do backend: os últimos dias
    // até hoje, contados pelas datas que ele devolve.
    const escolheuPeriodo = Boolean(dataDe || dataAte);
    const doPeriodo = escolheuPeriodo
      ? `de ${formatarDataISO(de)} a ${formatarDataISO(ate)}`
      : `nos últimos ${diasEntre(de, ate) + 1} dias`;
    const nome = (texto: string) => (
      <strong className="font-semibold text-foreground">{texto}</strong>
    );
    if (recorte === "em_aberto") {
      const { abertas } = contagensDoResumo;
      // Sem período, a lista traz as em aberto de qualquer data; com ele, só
      // as abertas no período.
      const onde = escolheuPeriodo ? ` ${doPeriodo}` : "";
      if (abertas.length === 0) return <>{nome("Em aberto")}{onde} · nenhuma</>;
      const agora = Date.now();
      const media =
        abertas.reduce((soma, o) => soma + (agora - new Date(o.aberta_em).getTime()), 0) /
        abertas.length /
        1000;
      return (
        <>
          {nome("Em aberto")}
          {onde} · há {tempoLegivel(Math.max(media, 0))}, em média
        </>
      );
    }
    if (recorte === "registradas") {
      const foraDeRota = contagensDoResumo.registradas.filter((o) => o.origem === "avulsa").length;
      return (
        <>
          {nome("Registradas")} {doPeriodo} · {foraDeRota} fora de rota
        </>
      );
    }
    if (recorte === "concluidas") {
      const { tempo_medio_ate_conclusao_segundos: tempo } = indicadores.ocorrencias;
      const detalhe =
        contagensDoResumo.concluidas.length === 0
          ? " · nenhuma"
          : tempo !== null
            ? ` · em ${tempoLegivel(tempo)}, em média`
            : "";
      return (
        <>
          {/* Das registradas no período, as já concluídas: a mesma conta do
              cartão do computador, não as concluídas no período. O número é
              o do botão Registradas, que diz o período. */}
          {nome("Concluídas")}, das {contagensDoResumo.registradas.length} registradas
          {detalhe}
        </>
      );
    }
    return status === TODOS || status === EM_ABERTO
      ? null
      : `Só as com status ${ROTULO_STATUS_OCORRENCIA[status]}`;
  }

  const topoDaRecorrencia = indicadores?.ocorrencias.equipamentos_mais_recorrentes[0];
  const maisRecorrente =
    topoDaRecorrencia && topoDaRecorrencia.quantidade >= 2 ? topoDaRecorrencia : undefined;

  const resumoNoCelular = indicadores && contagensDoResumo && !carregandoPrimeiraVez && (
    <div className="flex flex-col gap-2 px-4 pt-4">
      <ResumoEmBotoes
        rotulo="Resumo das ocorrências"
        opcoes={[
          {
            valor: "em_aberto" as const,
            rotulo: "Em aberto",
            quantidade: contagensDoResumo.abertas.length,
            cor: contagensDoResumo.abertas.length > 0 ? "atencao" : "neutro",
          },
          {
            valor: "registradas" as const,
            rotulo: "Registradas",
            quantidade: contagensDoResumo.registradas.length,
            cor: contagensDoResumo.registradas.length > 0 ? "andamento" : "neutro",
          },
          {
            valor: "concluidas" as const,
            rotulo: "Concluídas",
            quantidade: contagensDoResumo.concluidas.length,
            cor: "neutro",
          },
        ]}
        selecionado={recorte}
        onSelecionar={escolherRecorte}
        contexto={contextoDoRecorte()}
      />
      {maisRecorrente && (
        <AtalhoDoResumo
          destaque={`${maisRecorrente.quantidade} vezes:`}
          texto={`${maisRecorrente.nome} · ${maisRecorrente.sala_nome}`}
          acao="Ver"
          descricao={`Mais recorrente: ${maisRecorrente.nome}, ${maisRecorrente.quantidade} ocorrências, ${maisRecorrente.sala_nome}. Ver recorrência`}
          onClick={() => router.push(rotaDaRecorrencia(indicadores.periodo, unidade))}
        />
      )}
    </div>
  );

  const filtroDaRonda = (
    <>
      <button
        type="button"
        onClick={() => mudarVariosNaUrl({ ronda: null, status: null })}
        aria-label={`Tirar o filtro: ${rotuloDaRonda}`}
        className="flex h-8 max-w-full items-center gap-1.5 rounded-md border border-input bg-muted px-3 text-xs font-medium shadow-xs"
      >
        <span className="truncate">{rotuloDaRonda}</span>
        <X aria-hidden className="size-3.5 shrink-0" />
      </button>
      {/* O prazo do card da ronda no Gestor de Demandas (STC-1159): o card
          leva a esta lista, e o prazo é alterado aqui. */}
      {daRonda?.card?.prazo && (
        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
          <span className="text-muted-foreground">
            Prazo do card:{" "}
            <span className="font-semibold text-foreground">
              {formatarDataISO(daRonda.card.prazo)}
            </span>
          </span>
          {daRonda.card.pode_alterar_prazo && (
            <AlterarPrazoSection
              demandaId={daRonda.card.demanda}
              prazo={daRonda.card.prazo}
              onAlterado={recarregarRonda}
              flutuante
            />
          )}
        </div>
      )}
    </>
  );

  // Fica à mostra também no celular: diz por que a lista encolheu.
  const chipDoEquipamento = equipamento !== null && (
    <button
      type="button"
      onClick={() => mudarNaUrl("equipamento", null)}
      aria-label={`Tirar o filtro do equipamento ${nomeDoEquipamento}`}
      className="flex h-8 max-w-full items-center gap-1.5 self-start rounded-md border border-input bg-muted px-3 text-xs font-medium shadow-xs sm:self-auto"
    >
      <span className="truncate">Equipamento: {nomeDoEquipamento}</span>
      <X aria-hidden className="size-3.5 shrink-0" />
    </button>
  );

  // A visão e o Nova ocorrência juntos, à direita: quebram de linha juntos.
  const visaoENova = (
    <div className="flex w-full flex-wrap items-center gap-3 sm:ml-auto sm:w-auto">
      <div role="group" aria-label="Ver as ocorrências" className="flex rounded-md bg-muted p-0.5">
        {OPCOES_DE_VISAO.map(([valor, rotulo]) => (
          <button
            key={valor}
            type="button"
            aria-pressed={visao === valor}
            onClick={() => mudarNaUrl("visao", valor === visaoPadrao ? null : valor)}
            className={cn(
              "rounded-md px-3 py-1 text-[12.5px] font-medium text-muted-foreground outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
              visao === valor && "bg-card font-semibold text-foreground shadow-xs",
            )}
          >
            {rotulo}
          </button>
        ))}
      </div>
      {unidadesDaNova.length > 0 && (
        <Button
          type="button"
          size="sm"
          className="h-8 w-full sm:w-auto"
          onClick={() => setNovaAberta(true)}
        >
          <Plus aria-hidden className="size-4" />
          Nova ocorrência
        </Button>
      )}
    </div>
  );

  const avisos = (
    <>
      {erroPeriodo && ronda === null && (
        <p role="alert" className="w-full text-[12.5px] text-destructive">
          {erroPeriodo}
        </p>
      )}
      {veioDaRecorrencia && (
        <p className="w-full text-[12px] text-muted-foreground">
          Inclui as canceladas, que a Recorrência não conta.
        </p>
      )}
    </>
  );

  return (
    <div ref={refPai} className={cn("flex h-full min-h-0 flex-col", ehMobile && "overflow-y-auto")}>
      {mensagemErro && !ocorrencias ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-sm text-destructive">
          Não foi possível carregar as ocorrências: {mensagemErro}
          <Button type="button" variant="outline" size="sm" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          {erroIndicadores && (
            <div
              role="alert"
              className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive sm:mx-7"
            >
              Não foi possível carregar o resumo das ocorrências: {erroIndicadores}
              <Button type="button" variant="outline" size="sm" onClick={recarregarIndicadores}>
                Tentar novamente
              </Button>
            </div>
          )}
          {/* O espaço dos cartões fica reservado enquanto carregam, para os
              filtros e a lista não pularem quando eles chegam. */}
          {resumoEmBotoes && (carregandoIndicadores || carregandoPrimeiraVez) && (
            <div role="status" aria-busy className="flex flex-col gap-2 px-4 pt-4">
              <span className="sr-only">Carregando o resumo das ocorrências</span>
              <Skeleton className="h-9 w-full rounded-full" />
              <Skeleton className="h-4 w-48" />
            </div>
          )}
          {resumoEmBotoes && resumoNoCelular}
          {veOsCartoes && !resumoEmBotoes && carregandoIndicadores && (
            <div
              role="status"
              aria-busy
              className="grid grid-cols-2 gap-3 px-4 pt-4 sm:grid-cols-4 sm:px-7"
            >
              <span className="sr-only">Carregando o resumo das ocorrências</span>
              <Skeleton className="col-span-2 h-4 w-64 sm:col-span-4" />
              {Array.from({ length: 4 }, (_, indice) => (
                <Skeleton key={indice} className="h-[104px] rounded-xl" />
              ))}
            </div>
          )}
          {indicadores && !resumoEmBotoes && (
            <CartoesOcorrencias
              indicadores={indicadores.ocorrencias}
              periodo={indicadores.periodo}
              nomeDaUnidade={
                unidade === null
                  ? null
                  : (unidades?.find((opcao) => opcao.id === unidade)?.nome ?? "unidade escolhida")
              }
              onRecorrencia={() => router.push(rotaDaRecorrencia(indicadores.periodo, unidade))}
            />
          )}

          {ehMobile ? (
            // No celular, os filtros vão para a folha (STC-1212); a ordem fica
            // ao lado do botão, a um toque.
            <div className="flex flex-col gap-3 px-4 pt-4 pb-4">
              {ronda !== null && (
                <div className="flex flex-wrap items-center gap-3">{filtroDaRonda}</div>
              )}
              <FiltrosNoCelular
                ativos={filtrosAtivosNoCelular}
                onAbrir={abrirFolha}
                onLimpar={limparRascunho}
                onAplicar={aplicarRascunho}
                podeAplicar={erroDoRascunho === null}
                aoLado={
                  // [ Filtros ] [ Ordenar ] [ + Nova ] (STC-1215).
                  <div className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">
                      {visao === "ronda" ? (
                        <OrdenarNoCelular
                          opcoes={ORDENS_DAS_RONDAS_NO_CELULAR}
                          ordenacao={ordenacaoDasRondas}
                          onOrdenar={setOrdenacaoDasRondas}
                        />
                      ) : (
                        <OrdenarNoCelular
                          opcoes={ORDENS_DAS_OCORRENCIAS_NO_CELULAR}
                          ordenacao={ordenacao}
                          onOrdenar={setOrdenacao}
                        />
                      )}
                    </div>
                    {unidadesDaNova.length > 0 && (
                      <Button
                        type="button"
                        className="h-9 shrink-0 gap-1 px-3 text-[13px]"
                        aria-label="Nova ocorrência"
                        onClick={() => setNovaAberta(true)}
                      >
                        <Plus aria-hidden className="size-4" />
                        Nova
                      </Button>
                    )}
                  </div>
                }
              >
                {rascunho && camposDaFolha(rascunho)}
              </FiltrosNoCelular>
              {chipDoEquipamento}
              {avisos}
            </div>
          ) : (
            // Sala e Categoria, de texto curto, mais estreitas: numa tela larga
            // os oito filtros cabem na primeira linha e o botão fica embaixo, à
            // direita.
            <div className="flex flex-wrap items-center gap-3 px-4 pt-4 pb-4 sm:px-7">
              {ronda !== null ? (
                // Com a ronda, o período não vale: ela já diz o dia.
                filtroDaRonda
              ) : (
                <>
                  <CampoDeData
                    id="ocorrencias-de"
                    rotulo="De"
                    valor={dataDe}
                    onChange={(valor) => {
                      setDataDe(valor);
                      tirarDaUrl("data_de");
                    }}
                    invalido={Boolean(erroPeriodo)}
                  />
                  <CampoDeData
                    id="ocorrencias-ate"
                    rotulo="Até"
                    valor={dataAte}
                    onChange={(valor) => {
                      setDataAte(valor);
                      tirarDaUrl("data_ate");
                    }}
                    invalido={Boolean(erroPeriodo)}
                  />
                </>
              )}
              <Filtro
                rotulo="Unidade"
                valor={unidade === null ? TODOS : String(unidade)}
                onChange={filtrarUnidade}
                opcoes={opcoesDeUnidadeNoFiltro}
                todos="Todas as unidades"
                largura="w-full sm:w-56"
              />
              <Filtro
                rotulo="Sala"
                valor={sala}
                onChange={filtrarSala}
                opcoes={opcoesDeSala}
                todos="Todas as salas"
                largura="sm:w-44"
              />
              <Filtro
                rotulo="Categoria"
                valor={categoria}
                onChange={(valor) => {
                  setCategoria(valor);
                  tirarDaUrl("categoria");
                }}
                opcoes={Object.entries(ROTULO_CATEGORIA)}
                todos="Todas as categorias"
                largura="sm:w-44"
              />
              <Filtro
                rotulo="Status"
                valor={status}
                onChange={(valor) =>
                  mudarVariosNaUrl({ status: valor === statusPadrao ? null : valor, recorrencia: null })
                }
                opcoes={opcoesDeStatus}
                todos="Todos os status"
              />
              <Filtro
                rotulo="Classificação"
                valor={classificacao}
                onChange={setClassificacao}
                opcoes={opcoesDeClassificacao}
                todos="Todas as classificações"
              />
              <Filtro
                rotulo="Responsável"
                valor={responsavel}
                onChange={setResponsavel}
                opcoes={opcoesDeResponsavel}
                todos="Todos os responsáveis"
              />
              {chipDoEquipamento}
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
              {visaoENova}
              {avisos}
            </div>
          )}

          {mensagemErro && (
            <div
              role="alert"
              className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive sm:mx-7"
            >
              Não foi possível atualizar as ocorrências: {mensagemErro}
              <Button type="button" variant="outline" size="sm" onClick={recarregar}>
                Tentar novamente
              </Button>
            </div>
          )}

          {visao === "ronda" ? (
            <VisaoPorRonda
              key={ronda ?? "todas"}
              ocorrencias={linhas}
              carregandoPrimeiraVez={carregandoPrimeiraVez}
              atualizando={atualizando}
              onAbrir={(ocorrencia) => mudarNaUrl("ocorrencia", String(ocorrencia.id))}
              abertaDeInicio={ronda !== null ? chaveDaRonda(ronda) : null}
              ehMobile={ehMobile}
              vazio={vazio}
              ordenacao={ordenacaoDasRondas}
              onOrdenacao={setOrdenacaoDasRondas}
            />
          ) : ehMobile ? (
            <OcorrenciasEmCartoes
              ocorrencias={linhas}
              carregandoPrimeiraVez={carregandoPrimeiraVez}
              atualizando={atualizando}
              onAbrir={(ocorrencia) => mudarNaUrl("ocorrencia", String(ocorrencia.id))}
              vazio={vazio}
            />
          ) : (
          <TabelaOcorrencias
            ocorrencias={linhas}
            carregandoPrimeiraVez={carregandoPrimeiraVez}
            atualizando={atualizando}
            ordenacao={ordenacao}
            onOrdenar={(campo) => setOrdenacao((atual) => proximaOrdenacao(atual, campo))}
            onAbrir={(ocorrencia) => mudarNaUrl("ocorrencia", String(ocorrencia.id))}
            rolagemNaPagina={ehMobile}
            refTabela={refTabela}
            maxHeight={maxHeight}
            vazio={vazio}
          />
          )}
        </>
      )}

      <DetalheOcorrencia
        ocorrenciaId={ocorrenciaAberta}
        onFechar={fecharDetalhe}
        onCancelar={(ocorrencia) => {
          // Um diálogo por vez: o detalhe fecha e o cancelamento abre.
          fecharDetalhe();
          setCancelando(ocorrencia);
        }}
      />
      <ModalNovaOcorrencia
        origem={novaAberta ? { tipo: "avulsa", unidades: unidadesDaNova } : null}
        onFechar={() => setNovaAberta(false)}
      />
      <ModalCancelarOcorrencia ocorrencia={cancelando} onFechar={() => setCancelando(null)} />
    </div>
  );
}
