"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, CalendarOff, Search, Settings2, Timer } from "lucide-react";
import { CardIndicador } from "@/components/gestao-rh/CardIndicador";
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
import { useUnidadesManutencao } from "@/hooks/useGestaoManutencao";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import {
  motivosSemRondas,
  normalizarBusca,
  ordenarUnidades,
  semRondas,
  type CampoOrdenavelUnidades,
} from "@/lib/gestaoManutencao";
import { proximaOrdenacao, type Ordenacao } from "@/lib/ordenacao";
import { cn } from "@/lib/utils";
import type { UnidadeManutencao } from "@/types/gestaoManutencao";
import { DetalheUnidadeModal } from "./DetalheUnidadeModal";
import { TabelaUnidades } from "./TabelaUnidades";

function numeroDaUrl(valor: string | null): number | null {
  if (!valor || !/^\d+$/.test(valor)) return null;
  return Number(valor);
}

type Situacao =
  | "todas"
  | "sem_perfil"
  | "sem_rondas"
  | "sem_responsavel"
  | "sem_sala_ativa"
  | "com_ocorrencias"
  | "com_duracao_suspeita";

const OPCOES_SITUACAO: { valor: Situacao; rotulo: string }[] = [
  { valor: "todas", rotulo: "Todas as unidades" },
  { valor: "sem_perfil", rotulo: "Sem perfil" },
  { valor: "sem_rondas", rotulo: "Sem rondas (responsável ou sala)" },
  { valor: "sem_responsavel", rotulo: "Sem responsável" },
  { valor: "sem_sala_ativa", rotulo: "Sem sala ativa" },
  { valor: "com_ocorrencias", rotulo: "Com ocorrências abertas" },
  { valor: "com_duracao_suspeita", rotulo: "Com duração suspeita" },
];

// Situações que só aparecem para quem gere alguma unidade.
const SO_PARA_QUEM_GERE = new Set<Situacao>([
  "sem_rondas",
  "sem_responsavel",
  "sem_sala_ativa",
  "com_duracao_suspeita",
]);

// Cada filtro conta o mesmo que o cartão dele: "sem perfil" é o que falta
// configurar, então só as unidades ativas.
function naSituacao(unidade: UnidadeManutencao, situacao: Situacao): boolean {
  if (situacao === "sem_perfil") return unidade.ativa && !unidade.perfil;
  if (situacao === "sem_rondas") return semRondas(unidade);
  if (situacao === "sem_responsavel") return motivosSemRondas(unidade).semResponsavel;
  if (situacao === "sem_sala_ativa") return motivosSemRondas(unidade).semSalaAtiva;
  if (situacao === "com_ocorrencias") return unidade.ocorrencias_abertas > 0;
  if (situacao === "com_duracao_suspeita") return (unidade.salas_duracao_suspeita ?? 0) > 0;
  return true;
}

function somar(unidades: UnidadeManutencao[], valor: (unidade: UnidadeManutencao) => number) {
  return unidades.reduce((total, unidade) => total + valor(unidade), 0);
}

const ESPACO_ABAIXO_DA_TABELA = 12 + 18 + 28;

/**
 * Tela Unidades: o perfil de manutenção de cada unidade que a pessoa vê e o
 * resumo das rondas e ocorrências. A linha abre o Detalhe da Unidade pela
 * URL (?unidade=<id>), como o colaborador no Gestão RH.
 */
export function PainelUnidades() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { unidades, carregandoPrimeiraVez, mensagemErro, recarregar } = useUnidadesManutencao();
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState<Situacao>("todas");
  const [ordenacao, setOrdenacao] = useState<Ordenacao<CampoOrdenavelUnidades> | null>(null);
  const ehMobile = useMediaQuery("(max-width: 639px)");
  // O hook mede até o fim do painel; abaixo da tabela ainda vêm o contador
  // (pt-3 e uma linha de 12 px) e o pb-7: sem descontar, a moldura passa do
  // espaço, encolhe e volta a cortar a última linha.
  const { refPai, refTabela, maxHeight } = useAlturaSemLinhaCortada(-ESPACO_ABAIXO_DA_TABELA);

  const linhas = useMemo(() => {
    const termo = normalizarBusca(busca.trim());
    const filtradas = (unidades ?? []).filter(
      (unidade) =>
        naSituacao(unidade, situacao) &&
        (!termo ||
          normalizarBusca(unidade.nome).includes(termo) ||
          normalizarBusca(unidade.responsavel?.nome ?? "").includes(termo)),
    );
    // Unidade desativada fica no fim, em qualquer ordenação: é só consulta.
    return ordenarUnidades(filtradas, ordenacao).toSorted(
      (a, b) => Number(b.ativa) - Number(a.ativa),
    );
  }, [unidades, busca, situacao, ordenacao]);
  const lista = unidades ?? [];
  const ativas = lista.filter((unidade) => unidade.ativa);
  const semPerfil = ativas.filter((unidade) => !unidade.perfil).length;
  const ocorrencias = somar(lista, (unidade) => unidade.ocorrencias_abertas);
  const unidadesComOcorrencias = lista.filter((unidade) => unidade.ocorrencias_abertas > 0).length;
  const salasSuspeitas = somar(lista, (unidade) => unidade.salas_duracao_suspeita ?? 0);
  const unidadesSemRondas = lista.filter(semRondas).length;
  const semResponsavel = lista.filter((unidade) => motivosSemRondas(unidade).semResponsavel).length;
  const semSalaAtiva = lista.filter((unidade) => motivosSemRondas(unidade).semSalaAtiva).length;

  // Duração suspeita e o cartão Sem rondas são para quem gere alguma unidade.
  const gereAlguma = (unidades ?? []).some((unidade) => unidade.pode_gerir);
  const unidadeAberta = numeroDaUrl(searchParams.get("unidade"));

  // Clicar no cartão já selecionado volta para todas.
  function filtrarPeloCartao(alvo: Situacao) {
    setSituacao((atual) => (atual === alvo ? "todas" : alvo));
  }

  function abrir(unidade: UnidadeManutencao) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("unidade", String(unidade.id));
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function fechar() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("unidade");
    router.replace(params.toString() ? `${pathname}?${params.toString()}` : pathname, {
      scroll: false,
    });
  }

  return (
    <div ref={refPai} className={cn("flex h-full min-h-0 flex-col", ehMobile && "overflow-y-auto")}>
      {mensagemErro && !unidades ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-sm text-destructive">
          Não foi possível carregar as unidades: {mensagemErro}
          <Button type="button" variant="outline" size="sm" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          {unidades && (
            <div
              className={cn(
                "grid grid-cols-2 gap-3 px-4 pt-4 sm:px-7",
                gereAlguma ? "sm:grid-cols-4" : "sm:grid-cols-2",
              )}
            >
              <CardIndicador
                rotulo="Sem perfil de manutenção"
                valor={semPerfil}
                legenda={`de ${ativas.length} ${ativas.length === 1 ? "unidade ativa" : "unidades ativas"}`}
                cor={semPerfil > 0 ? "atencao" : "neutro"}
                Icone={Settings2}
                onClick={() => filtrarPeloCartao("sem_perfil")}
                selecionado={situacao === "sem_perfil"}
                dica="Sem perfil, a unidade não tem rondas"
              />
              {gereAlguma && (
                <CardIndicador
                  rotulo="Sem rondas"
                  valor={unidadesSemRondas}
                  legenda={
                    unidadesSemRondas > 0
                      ? [
                          semResponsavel > 0 && `${semResponsavel} sem responsável`,
                          semSalaAtiva > 0 && `${semSalaAtiva} sem sala ativa`,
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : "nenhuma por responsável ou sala"
                  }
                  cor={unidadesSemRondas > 0 ? "atencao" : "neutro"}
                  Icone={CalendarOff}
                  onClick={() => filtrarPeloCartao("sem_rondas")}
                  selecionado={situacao === "sem_rondas"}
                  dica="Unidades com perfil que pararam de receber rondas por falta de responsável ou de sala ativa"
                />
              )}
              <CardIndicador
                rotulo="Ocorrências abertas"
                valor={ocorrencias}
                legenda={
                  ocorrencias > 0
                    ? `em ${unidadesComOcorrencias} ${unidadesComOcorrencias === 1 ? "unidade" : "unidades"}`
                    : "nenhuma em aberto"
                }
                cor={ocorrencias > 0 ? "vencido" : "neutro"}
                Icone={AlertTriangle}
                onClick={() => filtrarPeloCartao("com_ocorrencias")}
                selecionado={situacao === "com_ocorrencias"}
              />
              {gereAlguma && (
                <CardIndicador
                  rotulo="Duração suspeita"
                  valor={salasSuspeitas}
                  legenda={`${salasSuspeitas === 1 ? "sala" : "salas"} nos últimos 30 dias`}
                  cor={salasSuspeitas > 0 ? "atencao" : "neutro"}
                  Icone={Timer}
                  onClick={() => filtrarPeloCartao("com_duracao_suspeita")}
                  selecionado={situacao === "com_duracao_suspeita"}
                  dica="Inspeções mais curtas que o tempo mínimo por sala"
                />
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-7">
            <div className="relative min-w-[180px] flex-1 sm:max-w-sm">
              <Label htmlFor="busca-unidades-manutencao" className="sr-only">
                Buscar unidade
              </Label>
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="busca-unidades-manutencao"
                value={busca}
                onChange={(evento) => setBusca(evento.target.value)}
                placeholder="Buscar por unidade ou responsável..."
                className="h-9 pl-9"
              />
            </div>
            <Select value={situacao} onValueChange={(valor) => setSituacao(valor as Situacao)}>
              <SelectTrigger size="sm" className="h-8 w-full sm:w-auto" aria-label="Situação">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {OPCOES_SITUACAO.filter(
                  (opcao) => gereAlguma || !SO_PARA_QUEM_GERE.has(opcao.valor),
                ).map((opcao) => (
                  <SelectItem key={opcao.valor} value={opcao.valor}>
                    {opcao.rotulo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {mensagemErro && (
            <div
              role="alert"
              className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive sm:mx-7"
            >
              Não foi possível atualizar as unidades; os dados abaixo podem estar desatualizados.
              <Button type="button" variant="outline" size="sm" onClick={recarregar}>
                Tentar novamente
              </Button>
            </div>
          )}

          <TabelaUnidades
            unidades={linhas}
            carregandoPrimeiraVez={carregandoPrimeiraVez}
            comDuracaoSuspeita={gereAlguma}
            ordenacao={ordenacao}
            onOrdenar={(campo) => setOrdenacao((atual) => proximaOrdenacao(atual, campo))}
            rolagemNaPagina={ehMobile}
            onAbrir={abrir}
            refTabela={refTabela}
            maxHeight={maxHeight}
          />
        </>
      )}

      <DetalheUnidadeModal unidadeId={unidadeAberta} onFechar={fechar} />
    </div>
  );
}
