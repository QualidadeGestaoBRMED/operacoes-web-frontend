"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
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
import { useAlturaSemLinhaCortada } from "@/hooks/useAlturaSemLinhaCortada";
import { useAuth } from "@/hooks/useAuth";
import { useRondas, useUnidadesManutencao } from "@/hooks/useGestaoManutencao";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useAlcanceNoModulo } from "@/hooks/useModulosNavegacao";
import {
  hojeDasRondas,
  ORDEM_SITUACAO_RONDA,
  ordenarRondas,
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
export function PainelRondas() {
  const alcance = useAlcanceNoModulo("gestao-manutencao");
  return alcance === "completo" ? <RondasDeQuemGere /> : <CartoesRondasProfissional />;
}

function RondasDeQuemGere() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const hoje = hojeDasRondas();
  const [dataDe, setDataDe] = useState(() => somarDias(hoje, -DIAS_ANTES));
  const [dataAte, setDataAte] = useState(() => somarDias(hoje, DIAS_DEPOIS));
  const [situacao, setSituacao] = useState<SituacaoRonda | typeof TODAS>(TODAS);
  const [responsavel, setResponsavel] = useState<string>(TODOS);
  const [ordenacao, setOrdenacao] = useState<Ordenacao<CampoOrdenavelRondas> | null>(null);
  const [novaAberta, setNovaAberta] = useState(false);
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
  const { unidades } = useUnidadesManutencao();
  const unidadeFiltrada = numeroDaUrl(searchParams.get("unidade"));

  const opcoesDeUnidade = useMemo(
    () => (unidades ?? []).toSorted((a, b) => a.nome.localeCompare(b.nome)),
    [unidades],
  );
  // Nova ronda: só nas unidades ativas que a pessoa gere.
  const unidadesParaNovaRonda = useMemo(
    () => opcoesDeUnidade.filter((unidade) => unidade.pode_gerir && unidade.ativa),
    [opcoesDeUnidade],
  );
  const opcoesDeResponsavel = useMemo(() => {
    const vistos = new Map<string, string>();
    for (const ronda of rondas ?? []) vistos.set(chaveDoResponsavel(ronda), ronda.responsavel.nome);
    return [...vistos].toSorted((a, b) => a[1].localeCompare(b[1]));
  }, [rondas]);
  // Responsável que saiu do período: o filtro volta para todos, em vez de
  // ficar em branco com a lista vazia.
  if (
    rondas &&
    responsavel !== TODOS &&
    !opcoesDeResponsavel.some(([chave]) => chave === responsavel)
  ) {
    setResponsavel(TODOS);
  }

  const linhas = useMemo(() => {
    const filtradas = (rondas ?? []).filter(
      (ronda) =>
        (unidadeFiltrada === null || ronda.unidade === unidadeFiltrada) &&
        (situacao === TODAS || ronda.situacao === situacao) &&
        (responsavel === TODOS || chaveDoResponsavel(ronda) === responsavel),
    );
    return ordenarRondas(filtradas, ordenacao);
  }, [rondas, unidadeFiltrada, situacao, responsavel, ordenacao]);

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
            {unidadesParaNovaRonda.length > 0 && (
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

          <TabelaRondas
            rondas={linhas}
            hoje={hoje}
            usuarioId={user?.usuarioId}
            carregandoPrimeiraVez={carregandoPrimeiraVez}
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
          (responsavel === TODOS || responsavel === responsavelDaNova)
        }
      />
      <ModalRemarcarRonda ronda={remarcando} onFechar={() => setRemarcando(null)} />
      <ModalEncerrarRonda ronda={encerrando} onFechar={() => setEncerrando(null)} />
    </div>
  );
}
