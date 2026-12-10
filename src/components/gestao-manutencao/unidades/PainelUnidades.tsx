"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, CalendarOff, Search, Settings2, Timer } from "lucide-react";
import { CardIndicador } from "@/components/CardIndicador";
import { FiltrosNoCelular } from "@/components/FiltrosNoCelular";
import { OrdenarNoCelular } from "@/components/OrdenarNoCelular";
import { ResumoEmBotoes } from "@/components/ResumoEmBotoes";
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
  rotaDaUnidade,
  rotaDoPerfilDaUnidade,
  semRondas,
  type CampoOrdenavelUnidades,
} from "@/lib/gestaoManutencao";
import { proximaOrdenacao, type Ordenacao } from "@/lib/ordenacao";
import { cn } from "@/lib/utils";
import type { UnidadeManutencao } from "@/types/gestaoManutencao";
import { TabelaUnidades } from "./TabelaUnidades";
import { ToggleListaPlanta } from "./ToggleListaPlanta";
import { ORDENS_DAS_UNIDADES_NO_CELULAR, UnidadesEmCartoes } from "./UnidadesEmCartoes";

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

// No celular, estas têm botão no resumo; as outras só ficam na folha de filtros.
const COM_BOTAO = new Set<Situacao>([
  "sem_perfil",
  "sem_rondas",
  "com_ocorrencias",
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
 * resumo das rondas e ocorrências. A linha abre a página da unidade
 * (STC-1098); quem vê uma unidade só vai direto para ela.
 */
export function PainelUnidades() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { unidades, carregandoPrimeiraVez, mensagemErro, recarregar } = useUnidadesManutencao();
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState<Situacao>("todas");
  const [situacaoNaFolha, setSituacaoNaFolha] = useState<Situacao>("todas");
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
  const unidadeDaUrl = numeroDaUrl(searchParams.get("unidade"));
  const unicaUnidade = unidades?.length === 1 ? unidades[0].id : null;

  // Link antigo (?unidade=<id>, do modal Detalhe da Unidade) e quem vê uma
  // unidade só: a página da unidade é a entrada.
  useEffect(() => {
    const destino = unidadeDaUrl ?? unicaUnidade;
    if (destino !== null) router.replace(rotaDaUnidade(destino));
  }, [unidadeDaUrl, unicaUnidade, router]);

  // Clicar no cartão já selecionado volta para todas.
  function filtrarPeloCartao(alvo: Situacao) {
    setSituacao((atual) => (atual === alvo ? "todas" : alvo));
  }

  function abrir(unidade: UnidadeManutencao) {
    router.push(rotaDaUnidade(unidade.id));
  }

  const opcoesDeSituacao = OPCOES_SITUACAO.filter(
    (opcao) => gereAlguma || !SO_PARA_QUEM_GERE.has(opcao.valor),
  );

  // Celular (STC-1274): os indicadores viram botões de contagem, e a busca,
  // os filtros e a ordem ficam abaixo de uma linha divisória.
  const controlesNoCelular = (
    <div className="flex flex-col gap-3 px-4 pt-4 pb-4">
      {unidades && (
        <ResumoEmBotoes
          rotulo="Resumo das unidades"
          colunas="repeat(2, minmax(0, 1fr))"
          opcoes={[
            {
              valor: "sem_perfil" as Situacao,
              rotulo: "sem perfil",
              quantidade: semPerfil,
              cor: semPerfil > 0 ? "atencao" : "neutro",
            },
            ...(gereAlguma
              ? [
                  {
                    valor: "sem_rondas" as Situacao,
                    rotulo: "sem rondas",
                    quantidade: unidadesSemRondas,
                    cor: unidadesSemRondas > 0 ? ("atencao" as const) : ("neutro" as const),
                  },
                ]
              : []),
            {
              valor: "com_ocorrencias" as Situacao,
              rotulo: ocorrencias === 1 ? "ocorrência aberta" : "ocorrências abertas",
              quantidade: ocorrencias,
              cor: ocorrencias > 0 ? "vencido" : "neutro",
            },
            ...(gereAlguma
              ? [
                  {
                    valor: "com_duracao_suspeita" as Situacao,
                    rotulo: "duração suspeita",
                    quantidade: salasSuspeitas,
                    cor: salasSuspeitas > 0 ? ("atencao" as const) : ("neutro" as const),
                  },
                ]
              : []),
          ]}
          selecionado={COM_BOTAO.has(situacao) ? situacao : null}
          onSelecionar={filtrarPeloCartao}
        />
      )}
      {/* Daqui para baixo, a lista e os controles dela. */}
      <div aria-hidden className="border-t border-border" />
      <FiltrosNoCelular
        // Situação de botão já aparece marcada no resumo.
        ativos={situacao !== "todas" && !COM_BOTAO.has(situacao) ? 1 : 0}
        onAbrir={() => setSituacaoNaFolha(situacao)}
        onLimpar={() => setSituacaoNaFolha("todas")}
        onAplicar={() => setSituacao(situacaoNaFolha)}
        aoLado={
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <Label htmlFor="busca-unidades-manutencao" className="sr-only">
                Buscar unidade
              </Label>
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="busca-unidades-manutencao"
                value={busca}
                onChange={(evento) => setBusca(evento.target.value)}
                placeholder="Buscar"
                className="h-9 pl-8 text-[13px]"
              />
            </div>
            <div className="w-[118px] shrink-0">
              <OrdenarNoCelular
                opcoes={ORDENS_DAS_UNIDADES_NO_CELULAR}
                ordenacao={ordenacao}
                onOrdenar={setOrdenacao}
              />
            </div>
          </div>
        }
      >
        <div className="flex w-full flex-col gap-1.5">
          <span className="text-[12.5px] font-medium text-muted-foreground">Situação</span>
          <Select
            value={situacaoNaFolha}
            onValueChange={(valor) => setSituacaoNaFolha(valor as Situacao)}
          >
            <SelectTrigger aria-label="Situação" className="h-9 w-full text-[13px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {opcoesDeSituacao.map((opcao) => (
                <SelectItem key={opcao.valor} value={opcao.valor}>
                  {opcao.rotulo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </FiltrosNoCelular>
    </div>
  );

  return (
    <div ref={refPai} className={cn("flex h-full min-h-0 flex-col", ehMobile && "overflow-y-auto")}>
      {/* No celular não há a Planta: Unidades é só a lista. */}
      {!ehMobile && <ToggleListaPlanta ativo="lista" />}
      {mensagemErro && !unidades ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-sm text-destructive">
          Não foi possível carregar as unidades: {mensagemErro}
          <Button type="button" variant="outline" size="sm" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          {ehMobile && controlesNoCelular}
          {!ehMobile && unidades && (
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

          {!ehMobile && (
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
                  {opcoesDeSituacao.map((opcao) => (
                    <SelectItem key={opcao.valor} value={opcao.valor}>
                      {opcao.rotulo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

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

          {ehMobile ? (
            <UnidadesEmCartoes
              unidades={linhas}
              carregandoPrimeiraVez={carregandoPrimeiraVez}
              onAbrir={abrir}
              onCadastrarPerfil={(unidade) => router.push(rotaDoPerfilDaUnidade(unidade.id))}
            />
          ) : (
            <TabelaUnidades
              unidades={linhas}
              carregandoPrimeiraVez={carregandoPrimeiraVez}
              comDuracaoSuspeita={gereAlguma}
              ordenacao={ordenacao}
              onOrdenar={(campo) => setOrdenacao((atual) => proximaOrdenacao(atual, campo))}
              onAbrir={abrir}
              refTabela={refTabela}
              maxHeight={maxHeight}
            />
          )}
        </>
      )}

    </div>
  );
}
