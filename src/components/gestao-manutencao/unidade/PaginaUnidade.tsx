"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  DoorOpen,
  HardHat,
  MapPinned,
  MoreHorizontal,
  Settings2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  usePlantas,
  useUnidadeManutencao,
  useUnidadesManutencao,
} from "@/hooks/useGestaoManutencao";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { formatarDataISO } from "@/lib/gestaoRH";
import {
  motivosSemRondas,
  rotaDasRondasDaUnidade,
  ROTA_UNIDADES,
  ROTULO_MODELO,
  textoDaFrequencia,
} from "@/lib/gestaoManutencao";
import { ROTA_OCORRENCIAS } from "@/lib/ocorrenciasManutencao";
import type { Sala, UnidadeManutencaoDetalhe } from "@/types/gestaoManutencao";
import { VisaoPlanta } from "../planta/VisaoPlanta";
import { AbaPerfilManutencao } from "../unidades/AbaPerfilManutencao";
import { AbaPrestadores } from "../unidades/AbaPrestadores";
import { AbaSalasEquipamentos } from "../unidades/AbaSalasEquipamentos";
import { SalasNoCelular } from "../unidades/SalasNoCelular";
import { textoDasRondas, textoDoPerfil } from "../unidades/UnidadesEmCartoes";

type Aba = "planta" | "salas" | "prestadores";

const CLASSE_ABA = "flex-none gap-1.5 rounded-none px-1 text-[13px] data-[state=active]:shadow-none";

function CampoMeta({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
        {rotulo}
      </span>
      <div className="truncate text-[13px] font-medium text-foreground">{children}</div>
    </div>
  );
}

function ResumoDaUnidade({ unidade }: { unidade: UnidadeManutencaoDetalhe }) {
  const perfil = unidade.perfil;
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:flex-wrap">
      <CampoMeta rotulo="Modelo">
        {perfil ? ROTULO_MODELO[perfil.modelo_atendimento] : "Não cadastrado"}
        {perfil && !perfil.ativo && (
          <span className="font-normal text-muted-foreground"> · desativado</span>
        )}
      </CampoMeta>
      <CampoMeta rotulo="Responsável">{unidade.responsavel?.nome ?? "—"}</CampoMeta>
      <CampoMeta rotulo="Frequência">{perfil ? textoDaFrequencia(perfil) : "—"}</CampoMeta>
      <CampoMeta rotulo="Última ronda">
        {unidade.ultima_ronda ? formatarDataISO(unidade.ultima_ronda) : "—"}
      </CampoMeta>
      <CampoMeta rotulo="Próxima ronda">
        {unidade.proxima_ronda ? formatarDataISO(unidade.proxima_ronda) : "—"}
      </CampoMeta>
      <CampoMeta rotulo="Ocorrências abertas">
        {unidade.ocorrencias_abertas > 0 ? (
          <Link
            href={`${ROTA_OCORRENCIAS}?unidade=${unidade.id}&status=abertas`}
            className="font-semibold text-secondary hover:underline"
          >
            {unidade.ocorrencias_abertas}
          </Link>
        ) : (
          0
        )}
      </CampoMeta>
      {unidade.salas_duracao_suspeita !== null && (
        <CampoMeta rotulo="Duração suspeita (30 dias)">
          {unidade.salas_duracao_suspeita}{" "}
          {unidade.salas_duracao_suspeita === 1 ? "sala" : "salas"}
        </CampoMeta>
      )}
    </div>
  );
}

/** Por que quem gere a unidade precisa abrir o perfil agora (sem ele, ou
 * com o responsável que não vale mais, a unidade não recebe rondas). */
function avisoDoPerfil(unidade: UnidadeManutencaoDetalhe): string | null {
  if (!unidade.pode_gerir || !unidade.ativa) return null;
  if (!unidade.perfil) return "A unidade ainda não tem perfil de manutenção: sem ele, não há rondas.";
  if (motivosSemRondas(unidade).semResponsavel) {
    return "O responsável pelas rondas não vale mais: troque-o no perfil de manutenção.";
  }
  return null;
}

function ModalPerfil({
  unidade,
  aberto,
  onFechar,
}: {
  unidade: UnidadeManutencaoDetalhe;
  aberto: boolean;
  onFechar: () => void;
}) {
  const { salvarPerfil } = useUnidadeManutencao(unidade.id);
  return (
    <Dialog open={aberto} onOpenChange={(valor) => !valor && onFechar()}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle>Perfil de manutenção</DialogTitle>
          <DialogDescription>{unidade.nome}</DialogDescription>
        </DialogHeader>
        <div className="scrollbar-discreta flex-1 overflow-y-auto p-5">
          {aberto && <AbaPerfilManutencao unidade={unidade} onSalvar={salvarPerfil} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const QUERY_CELULAR = "(max-width: 639px)";

function Abas({
  unidade,
  onAbrirPerfil,
  ehCelular,
}: {
  unidade: UnidadeManutencaoDetalhe;
  onAbrirPerfil: () => void;
  /** Sem a planta (STC-1276): Salas e equipamentos em lista, e Prestadores. */
  ehCelular: boolean;
}) {
  // No celular a planta nem é buscada (a imagem pode passar de 6 MB).
  // `useMediaQuery` nasce false: com a unidade já em cache, as abas montam
  // antes de ele corrigir. A media query lida aqui evita buscar as plantas
  // nesse primeiro render no celular.
  // O componente só monta no cliente (depois da unidade chegar pelo SWR); a
  // guarda cobre um render no servidor, se um dia houver.
  const celular =
    ehCelular || (typeof window !== "undefined" && window.matchMedia(QUERY_CELULAR).matches);
  const { plantas } = usePlantas(celular ? null : unidade.id);
  // ?aba=salas (vindo do painel da sala na Planta das unidades) abre em
  // Salas. Sem ela, sem planta, também; decidido uma vez, quando as plantas
  // chegam, para não trocar a aba de quem já escolheu.
  const pedida = useSearchParams().get("aba") === "salas" ? "salas" : null;
  const [aba, setAba] = useState<Aba | null>(pedida);
  useEffect(() => {
    if (aba === null && plantas) setAba(plantas.length > 0 ? "planta" : "salas");
  }, [aba, plantas]);
  const ativa = celular ? (aba === "prestadores" ? "prestadores" : "salas") : (aba ?? "planta");
  // "Marcar na planta" do aviso de sala cadastrada (STC-1113).
  const [marcarNaPlanta, setMarcarNaPlanta] = useState<Sala | null>(null);

  return (
    <Tabs
      value={ativa}
      onValueChange={(valor) => setAba(valor as Aba)}
      className="min-w-0 flex-1 gap-0"
    >
      <TabsList
        variant="line"
        className="h-11 w-full justify-start gap-4 rounded-none border-b border-border bg-transparent px-4 sm:px-7"
      >
        {!celular && (
          <TabsTrigger value="planta" className={CLASSE_ABA}>
            <MapPinned aria-hidden className="size-3.5" />
            Planta
          </TabsTrigger>
        )}
        <TabsTrigger value="salas" className={CLASSE_ABA}>
          <DoorOpen aria-hidden className="size-3.5" />
          Salas e equipamentos
        </TabsTrigger>
        {unidade.pode_gerir && (
          <TabsTrigger value="prestadores" className={CLASSE_ABA}>
            <HardHat aria-hidden className="size-3.5" />
            Prestadores
          </TabsTrigger>
        )}
      </TabsList>
      {/* As duas abas ficam montadas (escondida a inativa): trocar de aba não
          descarta a sala nova em cadastro nem o andar e o zoom da planta. */}
      {/* Ativa em coluna flexível, para a planta vazia ocupar a altura que
          sobra; a inativa fica escondida pelo atributo `hidden`. */}
      {!celular && (
        <TabsContent
          value="planta"
          forceMount
          hidden={ativa !== "planta"}
          className="flex-1 flex-col px-4 py-4 data-[state=active]:flex sm:px-7"
        >
          <VisaoPlanta
            unidade={unidade}
            onVerNaLista={() => setAba("salas")}
            salaParaMarcar={marcarNaPlanta}
          />
        </TabsContent>
      )}
      <TabsContent
        value="salas"
        forceMount
        hidden={ativa !== "salas"}
        className="px-4 py-4 sm:px-7"
      >
        {celular ? (
          <SalasNoCelular unidade={unidade} />
        ) : (
          // Sem `onIrParaPerfil`: o aviso de perfil fica só no cabeçalho.
          <AbaSalasEquipamentos
            unidade={unidade}
            onMarcarNaPlanta={(sala) => {
              setMarcarNaPlanta(sala);
              setAba("planta");
            }}
          />
        )}
      </TabsContent>
      {/* Só montada quando aberta: a lista de prestadores (com contato e
          código de acesso) é buscada só por quem a abre. */}
      {unidade.pode_gerir && ativa === "prestadores" && (
        <TabsContent value="prestadores" className="px-4 py-4 sm:px-7">
          <AbaPrestadores unidade={unidade} onAbrirPerfil={onAbrirPerfil} />
        </TabsContent>
      )}
    </Tabs>
  );
}

/**
 * Página da unidade (STC-1098): o resumo, a planta e as salas. Substitui o
 * modal Detalhe da Unidade; o perfil de manutenção abre no botão do
 * cabeçalho. Também é o corpo da visão Planta de Unidades, abaixo do
 * seletor de unidade (`noSeletor`), sem o "← Unidades".
 */
export function PaginaUnidade({
  unidadeId,
  noSeletor = false,
}: {
  unidadeId: number;
  noSeletor?: boolean;
}) {
  const { unidade, isLoading, mensagemErro, recarregar } = useUnidadeManutencao(unidadeId);
  const { unidades } = useUnidadesManutencao();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [perfilAberto, setPerfilAberto] = useState(false);
  // ?perfil=abrir ("Cadastrar perfil" da lista no celular) já abre o perfil,
  // uma vez, e só para quem gere a unidade ativa: o mesmo de quem vê o aviso.
  const [pedidoDaUrlAtendido, setPedidoDaUrlAtendido] = useState(false);
  const ehCelular = useMediaQuery(QUERY_CELULAR);
  // Quem tem uma unidade só chega direto aqui: voltar para a lista o traria
  // de volta.
  const comVolta = !noSeletor && (unidades?.length ?? 0) > 1;

  if (mensagemErro && !unidade) {
    return (
      <div className="flex flex-col items-center gap-3 p-10 text-sm text-destructive">
        Não foi possível carregar a unidade: {mensagemErro}
        <Button type="button" variant="outline" size="sm" onClick={recarregar}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (isLoading || !unidade) {
    return (
      <div className="flex flex-col gap-4 px-4 py-5 sm:px-7">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-80 w-full rounded-lg" />
      </div>
    );
  }

  const aviso = avisoDoPerfil(unidade);

  // Fechar tira o ?perfil=abrir, para recarregar a página não reabrir.
  const abertoPelaUrl =
    searchParams.get("perfil") === "abrir" &&
    !pedidoDaUrlAtendido &&
    unidade.pode_gerir &&
    unidade.ativa;

  function fecharPerfil() {
    setPerfilAberto(false);
    setPedidoDaUrlAtendido(true);
    if (searchParams.get("perfil") === null) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete("perfil");
    const busca = params.toString();
    router.replace(busca ? `${pathname}?${busca}` : pathname, { scroll: false });
  }

  return (
    <div className="scrollbar-discreta flex h-full min-h-0 flex-col overflow-y-auto">
      {ehCelular ? (
        <header className="flex flex-col gap-1.5 px-4 pt-3">
          {comVolta && (
            <Link
              href={ROTA_UNIDADES}
              className="inline-flex w-fit items-center gap-1 text-[13px] font-semibold text-secondary focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
            >
              <ArrowLeft aria-hidden className="size-3.5" />
              Unidades
            </Link>
          )}
          <div className="flex items-start justify-between gap-2">
            <h1 className="min-w-0 text-xl font-semibold break-words">{unidade.nome}</h1>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-9 shrink-0"
                  aria-label={`Mais opções de ${unidade.nome}`}
                >
                  <MoreHorizontal aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => setPerfilAberto(true)}>
                  <Settings2 aria-hidden />
                  Perfil de manutenção
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={rotaDasRondasDaUnidade(unidade.id)}>
                    <CalendarCheck aria-hidden />
                    Ver as rondas
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={`${ROTA_OCORRENCIAS}?unidade=${unidade.id}`}>
                    <AlertTriangle aria-hidden />
                    Ver as ocorrências
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {!unidade.ativa && <p className="text-[12.5px] text-muted-foreground">Unidade desativada</p>}
          <p className="text-[12.5px] break-words text-muted-foreground">{textoDoPerfil(unidade)}</p>
          <p className="text-[12.5px] text-muted-foreground tabular-nums">{textoDasRondas(unidade)}</p>
          {unidade.perfil && !unidade.perfil.ativo && (
            <p className="mt-1 rounded-md bg-amber-600/10 px-3 py-2 text-[12.5px] text-amber-900">
              <strong>Perfil desativado:</strong> sem rondas programadas
            </p>
          )}
          {aviso && (
            <div
              role="status"
              className="mt-1 flex flex-col gap-2 rounded-md border border-amber-600/25 bg-amber-600/5 px-3 py-2 text-[12.5px]"
            >
              {aviso}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="w-fit"
                onClick={() => setPerfilAberto(true)}
              >
                Abrir o perfil
              </Button>
            </div>
          )}
        </header>
      ) : (
        <header className="flex flex-col gap-4 px-4 pt-4 sm:px-7">
          {comVolta && (
            <Link
              href={ROTA_UNIDADES}
              className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
            >
              <ArrowLeft aria-hidden className="size-3.5" />
              Unidades
            </Link>
          )}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold">{unidade.nome}</h1>
              {!unidade.ativa && (
                <p className="text-[12.5px] text-muted-foreground">Unidade desativada</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setPerfilAberto(true)}>
                <Settings2 aria-hidden />
                Perfil de manutenção
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href={rotaDasRondasDaUnidade(unidade.id)}>
                  <CalendarCheck aria-hidden />
                  Ver as rondas
                </Link>
              </Button>
            </div>
          </div>
          <ResumoDaUnidade unidade={unidade} />
          {aviso && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-600/25 bg-amber-600/5 px-3 py-2 text-[12.5px]"
            >
              {aviso}
              <Button type="button" size="sm" variant="outline" onClick={() => setPerfilAberto(true)}>
                Abrir o perfil
              </Button>
            </div>
          )}
        </header>
      )}
      <div className="flex flex-1 flex-col pt-3">
        <Abas
          unidade={unidade}
          onAbrirPerfil={() => setPerfilAberto(true)}
          ehCelular={ehCelular}
        />
      </div>
      <ModalPerfil unidade={unidade} aberto={perfilAberto || abertoPelaUrl} onFechar={fecharPerfil} />
    </div>
  );
}
