"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight, Ellipsis, KeyRound, Play } from "lucide-react";
import { toast } from "sonner";
import { AlterarPrazoSection } from "@/components/demanda/AlterarPrazoSection";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { QUERY_MOBILE, useMediaQuery } from "@/hooks/useMediaQuery";
import { useHojeDasRondas, useRonda } from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { formatarDataISO } from "@/lib/gestaoRH";
import {
  duracaoLegivel,
  horaCurta,
  horarioDaRonda,
  iniciarInspecao,
  podeEncerrar,
  ROTA_RONDAS,
  rotaDaInspecao,
  rotaDaValidacao,
  ROTULO_ORIGEM_RONDA,
  rotuloCurtoDaData,
  textoDasDivergencias,
} from "@/lib/gestaoManutencao";
import { rotaDasOcorrenciasDaRonda } from "@/lib/ocorrenciasManutencao";
import { cn, formatarDataHora } from "@/lib/utils";
import type { RondaDetalhe, SalaDaRonda } from "@/types/gestaoManutencao";
import { LerQrCode } from "../LerQrCode";
import { SeloSituacaoSalaDaRonda } from "../inspecao/SeloSituacaoSalaDaRonda";
import { ModalEncerrarRonda } from "./ModalEncerrarRonda";
import { ModalLiberarSemQr } from "./ModalLiberarSemQr";
import { NaoConformidadesDaRonda } from "./NaoConformidadesDaRonda";
import { CaixaDoRoteiro, CLASSE_DA_PROXIMA, ProgressoDaRonda, SalaDoRoteiro } from "./RoteiroDaRonda";
import { SeloSituacaoRonda } from "./SeloSituacaoRonda";

// A ronda em curso muda enquanto a tela está aberta (outra pessoa inicia ou
// finaliza salas): busca de novo a cada 20 s com a aba visível.
const ATUALIZAR_RONDA_MS = 20_000;

const RONDA_EM_CURSO = new Set(["prevista", "em_andamento"]);

// Colunas da lista de salas no computador (no celular, só nome e situação).
const COLUNA = {
  posicao: "w-6 shrink-0 text-center text-[12px] font-semibold text-muted-foreground tabular-nums",
  horario: "hidden w-36 shrink-0 lg:block",
  duracao: "hidden w-40 shrink-0 lg:flex",
  situacao: "flex shrink-0 justify-end lg:w-32 lg:justify-start",
};

function duracaoDaSala(sala: SalaDaRonda): string | null {
  if (!sala.inicio || !sala.fim) return null;
  return duracaoLegivel((new Date(sala.fim).getTime() - new Date(sala.inicio).getTime()) / 1000);
}

function horarioDaSala(sala: SalaDaRonda): string | null {
  if (!sala.inicio) return null;
  return sala.fim ? `${horaCurta(sala.inicio)} às ${horaCurta(sala.fim)}` : `desde ${horaCurta(sala.inicio)}`;
}

function LinhaDaSala({
  sala,
  posicao,
  podeIniciarLiberada,
  podeLiberar,
  proxima,
  iniciando,
  onIniciar,
  onLiberar,
}: {
  sala: SalaDaRonda;
  posicao: number;
  podeIniciarLiberada: boolean;
  podeLiberar: boolean;
  /** A primeira sala pendente no roteiro, para quem faz a ronda (STC-1111). */
  proxima: boolean;
  iniciando: boolean;
  onIniciar: () => void;
  onLiberar: () => void;
}) {
  const liberada = sala.origem === "liberada_sem_qr";
  const duracao = duracaoDaSala(sala);
  const conteudo = (
    <>
      <span className={COLUNA.posicao}>{posicao}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[14px] font-medium text-foreground">{sala.nome}</span>
          {proxima && (
            <span className="shrink-0 rounded-full bg-secondary px-2 py-px text-[11px] font-semibold text-secondary-foreground">
              Próxima sala
            </span>
          )}
        </span>
        {/* No celular, horário e marcas embaixo do nome; no computador, em colunas. */}
        <span className="flex flex-wrap items-center gap-x-1.5 text-[12px] text-muted-foreground lg:hidden">
          {horarioDaSala(sala)}
          {liberada && <span className="font-medium text-foreground">Liberada sem QR Code</span>}
          {sala.duracao_suspeita && (
            <span className="font-medium text-amber-800">Duração suspeita</span>
          )}
        </span>
        {liberada && (
          <span className="hidden text-[12px] text-muted-foreground lg:block">Liberada sem QR Code</span>
        )}
      </span>
      <span className={cn(COLUNA.horario, "text-[13px] tabular-nums")}>
        {horarioDaSala(sala) ?? "—"}
      </span>
      <span className={cn(COLUNA.duracao, "flex-col text-[13px]")}>
        {duracao ?? "—"}
        {sala.duracao_suspeita && (
          <span className="text-[12px] font-medium text-amber-800">Duração suspeita</span>
        )}
      </span>
      <span className={COLUNA.situacao}>
        <SeloSituacaoSalaDaRonda situacao={sala.situacao} />
      </span>
    </>
  );

  return (
    <li className="flex flex-col gap-2 py-2.5">
      <div className="flex items-center gap-1">
        {sala.inspecao !== null && sala.situacao !== "pendente" ? (
          <Link
            href={rotaDaInspecao(sala.inspecao)}
            className="-mx-2 flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-2 py-1 hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
          >
            {conteudo}
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2.5 py-1">
            {conteudo}
            {/* O lugar da seta, para as colunas não andarem. */}
            <span aria-hidden className="size-4 shrink-0" />
          </div>
        )}
        {/* Liberar sem QR Code é exceção: no menu da sala, e não um botão em
            cada linha (com muitas salas, a lista virava uma fila de botões). */}
        <span className="flex w-9 shrink-0 justify-end">
          {podeLiberar && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="size-9 shrink-0"
                  aria-label={`Ações de ${sala.nome}`}
                >
                  <Ellipsis aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={onLiberar}>
                  <KeyRound aria-hidden className="size-3.5" />
                  Liberar sem QR Code
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </span>
      </div>
      {podeIniciarLiberada && (
        <div className="pl-8.5">
          <Button type="button" size="sm" className="h-9" disabled={iniciando} onClick={onIniciar}>
            <Play aria-hidden />
            Iniciar inspeção
          </Button>
        </div>
      )}
    </li>
  );
}

/**
 * A sala no roteiro do celular (STC-1216): o mesmo que a linha do
 * computador faz (abrir a inspeção, liberar sem QR Code, iniciar a liberada),
 * no visual de lista de conferência. A sala pendente não reage ao toque.
 */
function LinhaDaSalaNoCelular({
  sala,
  posicao,
  podeIniciarLiberada,
  podeLiberar,
  proxima,
  alvo,
  iniciando,
  onIniciar,
  onLiberar,
}: {
  sala: SalaDaRonda;
  posicao: number;
  podeIniciarLiberada: boolean;
  podeLiberar: boolean;
  proxima: boolean;
  /** Onde a caixa do roteiro abre rolada. */
  alvo: boolean;
  iniciando: boolean;
  onIniciar: () => void;
  onLiberar: () => void;
}) {
  const liberada = sala.origem === "liberada_sem_qr";
  const horario = horarioDaSala(sala);
  const detalhe =
    horario || liberada || sala.duracao_suspeita ? (
      <span className="flex flex-wrap items-center gap-x-1.5 text-[12px] text-muted-foreground">
        {horario}
        {liberada && <span className="font-medium text-foreground">Liberada sem QR Code</span>}
        {sala.duracao_suspeita && <span className="font-medium text-amber-800">Duração suspeita</span>}
      </span>
    ) : undefined;
  const conteudo = (
    <SalaDoRoteiro
      posicao={posicao}
      nome={sala.nome}
      situacao={sala.situacao}
      proxima={proxima}
      detalhe={detalhe}
    />
  );
  return (
    <li data-alvo={alvo || undefined} className={cn("flex flex-col gap-2 px-3 py-2", proxima && CLASSE_DA_PROXIMA)}>
      <div className="flex items-center gap-1">
        {sala.inspecao !== null && sala.situacao !== "pendente" ? (
          <Link
            href={rotaDaInspecao(sala.inspecao)}
            className="flex min-w-0 flex-1 items-center gap-1 rounded-md focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
          >
            {conteudo}
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </Link>
        ) : (
          <div className="flex min-w-0 flex-1 items-center">{conteudo}</div>
        )}
        {podeLiberar && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="size-9 shrink-0"
                aria-label={`Ações de ${sala.nome}`}
              >
                <Ellipsis aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onLiberar}>
                <KeyRound aria-hidden className="size-3.5" />
                Liberar sem QR Code
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
      {podeIniciarLiberada && (
        <div className="pl-15">
          <Button type="button" size="sm" className="h-9" disabled={iniciando} onClick={onIniciar}>
            <Play aria-hidden />
            Iniciar inspeção
          </Button>
        </div>
      )}
    </li>
  );
}

/**
 * Tela Ronda (STC-1038): as salas da ronda na ordem do roteiro, com a
 * situação de cada uma; abre a inspeção da sala já iniciada. A sala
 * liberada sem QR Code (por quem gere a unidade, na ronda de hoje) é
 * iniciada por aqui e finalizada na própria inspeção.
 */
export function PaginaRonda({ id }: { id: number }) {
  const router = useRouter();
  const { user } = useAuth();
  const ehMobile = useMediaQuery(QUERY_MOBILE);
  const hoje = useHojeDasRondas();
  const { ronda, isLoading, mensagemErro, recarregar } = useRonda(id, {
    atualizarACada: ATUALIZAR_RONDA_MS,
  });
  const [encerrando, setEncerrando] = useState(false);
  const [liberando, setLiberando] = useState<SalaDaRonda | null>(null);
  const [iniciando, setIniciando] = useState<number | null>(null);

  if (mensagemErro && !ronda) {
    return (
      <div className="flex flex-col items-center gap-3 p-10 text-center text-sm text-destructive">
        Não foi possível carregar a ronda: {mensagemErro}
        <Button type="button" variant="outline" size="sm" onClick={recarregar}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (isLoading || !ronda) {
    return (
      <div className="flex w-full flex-col gap-4 px-4 py-5 sm:px-7">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }

  const ehResponsavel = ronda.responsavel.tipo === "usuario" && ronda.responsavel.id === user?.usuarioId;
  const deHojeEmCurso = ronda.data_prevista === hoje && RONDA_EM_CURSO.has(ronda.situacao);
  const finalizadas = ronda.salas.filter((sala) => sala.situacao === "finalizada").length;
  // O roteiro é sugestão: a próxima é a primeira pendente na ordem, para quem
  // faz a ronda de hoje.
  const proxima =
    ehResponsavel && deHojeEmCurso
      ? (ronda.salas.find((sala) => sala.situacao === "pendente")?.sala ?? null)
      : null;
  // No celular, a caixa do roteiro abre na primeira que falta, para todos.
  const primeiraPendente = ronda.salas.find((sala) => sala.situacao === "pendente")?.sala ?? null;
  const emInspecao = ronda.salas.find((sala) => sala.situacao === "em_inspecao") ?? null;
  const avisoDeComeco =
    ronda.situacao === "prevista" && ehResponsavel && ronda.data_prevista === hoje;
  // Ronda de hoje em andamento, com sala por fazer: o botão de ler a próxima.
  const leProximaSala =
    ehResponsavel && ronda.data_prevista === hoje && ronda.situacao === "em_andamento" && primeiraPendente !== null;

  function podeIniciarLiberada(sala: SalaDaRonda) {
    return ehResponsavel && deHojeEmCurso && sala.origem === "liberada_sem_qr" && sala.situacao === "pendente";
  }
  function podeLiberar(sala: SalaDaRonda) {
    return ronda!.pode_gerir && deHojeEmCurso && sala.situacao === "pendente" && sala.origem !== "liberada_sem_qr";
  }

  // O último encerramento (o histórico vem do mais novo para o mais antigo):
  // com sala faltando, traz o motivo de quem gere e a contagem das salas que
  // ficaram para trás. A ronda remarcada depois de encerrada não o mostra.
  const ultimoEncerramento = ronda.historico.find(
    (registro) =>
      registro.acao === "ronda_encerrada" || registro.acao === "ronda_encerrada_automaticamente",
  );
  const encerrada = ronda.situacao !== "prevista" && ronda.situacao !== "em_andamento";
  const encerramentoComFalta =
    encerrada && ultimoEncerramento?.justificativa ? ultimoEncerramento : null;

  const botaoEncerrar = podeEncerrar(ronda) && (
    <Button
      type="button"
      variant="outline"
      className="h-10 w-full shrink-0 sm:w-fit"
      onClick={() => setEncerrando(true)}
    >
      Encerrar ronda
    </Button>
  );

  // Ronda encerrada esperando quem gere a unidade conferir (STC-1227).
  const botaoValidar = ronda.pode_validar && (
    <Button asChild className="h-10 w-full shrink-0 sm:w-fit">
      <Link href={rotaDaValidacao(ronda.id)}>Validar ronda</Link>
    </Button>
  );

  // Deu certo: o botão segue desativado até a inspeção abrir, para um
  // segundo toque não iniciar de novo.
  async function iniciarLiberada(sala: SalaDaRonda) {
    setIniciando(sala.sala);
    try {
      const inspecao = await iniciarInspecao({ ronda: ronda!.id, sala: sala.sala });
      router.push(rotaDaInspecao(inspecao.id));
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
      recarregar();
      setIniciando(null);
    }
  }

  return (
    <div className="scrollbar-discreta flex h-full min-h-0 flex-col overflow-y-auto">
      {/* No padrão das outras telas no computador: alinhada à esquerda, na
          largura toda, com as ações à direita do título. */}
      <div className="flex w-full flex-col gap-5 px-4 py-5 sm:px-7">
        <header className="flex flex-col gap-3">
          <Link
            href={ROTA_RONDAS}
            className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
          >
            <ArrowLeft aria-hidden className="size-3.5" />
            Rondas
          </Link>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold break-words">{ronda.unidade_nome}</h1>
                <SeloSituacaoRonda situacao={ronda.situacao} />
              </div>
              <p className="text-[13px] text-muted-foreground">
                {ronda.data_prevista === hoje ? "Hoje" : rotuloCurtoDaData(ronda.data_prevista)}
                {ronda.origem !== "programada" && ` · ${ROTULO_ORIGEM_RONDA[ronda.origem]}`}
                {` · ${ronda.responsavel.nome}`}
                {horarioDaRonda(ronda) && ` · ${horarioDaRonda(ronda)}`}
              </p>
              {!ehMobile && ronda.salas_total !== null && (
                <p className="mt-1 text-[13px] text-foreground">
                  {finalizadas} de {ronda.salas.length}{" "}
                  {ronda.salas.length === 1 ? "sala finalizada" : "salas finalizadas"}
                </p>
              )}
            </div>
            {/* No celular, o Encerrar fica logo abaixo do roteiro. */}
            {!ehMobile && (botaoEncerrar || botaoValidar)}
          </div>
          {encerramentoComFalta && (
            // O motivo das salas que faltaram (STC-1259), onde o coordenador
            // olha ao validar.
            <p className="text-[13px] text-amber-900">
              {encerramentoComFalta.autor
                ? `Encerrada por ${encerramentoComFalta.autor}`
                : "Encerrada automaticamente no fim do dia"}{" "}
              em {formatarDataHora(encerramentoComFalta.created_at)}
              {` · ${encerramentoComFalta.justificativa}`}
            </p>
          )}
          {ronda.validada_por && ronda.validada_em && (
            <p className="text-[13px] text-emerald-800">
              Validada por {ronda.validada_por} em {formatarDataHora(ronda.validada_em)}
              {` · ${textoDasDivergencias(ronda.itens_divergentes)}`}
            </p>
          )}
          {/* O card da ronda no Gestão de Demandas leva a esta tela: o prazo
              dele é alterado aqui, e as ocorrências, se houver, ficam a um
              clique. */}
          {ronda.card && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
              {ronda.card.prazo && (
                <span className="text-muted-foreground">
                  Prazo do card:{" "}
                  <span className="font-semibold text-foreground">
                    {formatarDataISO(ronda.card.prazo)}
                  </span>
                </span>
              )}
              {ronda.card.prazo && ronda.card.pode_alterar_prazo && (
                <AlterarPrazoSection
                  demandaId={ronda.card.demanda}
                  prazo={ronda.card.prazo}
                  onAlterado={recarregar}
                  flutuante
                />
              )}
              {ronda.card.ocorrencias > 0 && (
                <Link
                  href={rotaDasOcorrenciasDaRonda(ronda.id)}
                  className="inline-flex items-center gap-0.5 font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                >
                  Ver ocorrências da ronda
                  <ChevronRight aria-hidden className="size-3.5" />
                </Link>
              )}
            </div>
          )}
          {/* A ronda já na tela e a atualização falhou: a lista pode estar
              desatualizada, e quem está na sala precisa saber. */}
          {mensagemErro && (
            <p role="status" className="inline-flex flex-wrap items-center gap-x-2 text-[12.5px] text-amber-800">
              Não foi possível atualizar a ronda. A lista pode estar desatualizada.
              <button
                type="button"
                onClick={recarregar}
                className="font-medium underline underline-offset-2 hover:text-amber-900 focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
              >
                Tentar de novo
              </button>
            </p>
          )}
          {!ehMobile && avisoDeComeco && (
            <p className="rounded-md border border-secondary/30 bg-secondary/5 px-3 py-2 text-[13px]">
              Para começar, leia o QR Code de qualquer sala. A ordem abaixo é o roteiro sugerido.
            </p>
          )}
        </header>

        {ehMobile ? (
          <>
            {ronda.salas.length > 0 && <ProgressoDaRonda feitas={finalizadas} total={ronda.salas.length} />}
            {emInspecao ? (
              <section
                aria-label="Agora"
                className="flex items-center gap-3 rounded-lg border border-secondary/40 bg-secondary/5 px-3 py-3"
              >
                <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-secondary" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[11px] font-bold tracking-wide text-secondary uppercase">Agora</span>
                  <span className="truncate text-[15px] font-semibold">
                    {ronda.salas.indexOf(emInspecao) + 1}. {emInspecao.nome}
                  </span>
                  {emInspecao.inicio && (
                    <span className="text-[12.5px] text-muted-foreground">
                      Em inspeção desde {horaCurta(emInspecao.inicio)}
                    </span>
                  )}
                </span>
                {emInspecao.inspecao !== null && (
                  <Button asChild size="sm" className="h-9 shrink-0">
                    <Link href={rotaDaInspecao(emInspecao.inspecao)}>
                      Abrir
                      <ChevronRight aria-hidden />
                    </Link>
                  </Button>
                )}
              </section>
            ) : (
              (avisoDeComeco || leProximaSala) && (
                // A leitura pelo Atlas (STC-1217), sem sair do app instalado;
                // a câmera do celular continua valendo.
                <div className="flex flex-col gap-2 rounded-lg border border-secondary/30 bg-secondary/5 p-3">
                  <p className="text-[13px]">
                    {avisoDeComeco
                      ? "Para começar, leia o QR Code de qualquer sala."
                      : "Para a próxima sala, leia o QR Code da porta."}{" "}
                    A ordem abaixo é o roteiro sugerido.
                  </p>
                  <LerQrCode />
                </div>
              )
            )}
            {emInspecao && leProximaSala && <LerQrCode variante="secundario" />}
            {ronda.salas.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-muted-foreground">A unidade não tem sala ativa.</p>
            ) : (
              <CaixaDoRoteiro total={ronda.salas.length}>
                {ronda.salas.map((sala, indice) => (
                  <LinhaDaSalaNoCelular
                    key={sala.sala}
                    sala={sala}
                    posicao={indice + 1}
                    podeIniciarLiberada={podeIniciarLiberada(sala)}
                    podeLiberar={podeLiberar(sala)}
                    proxima={proxima === sala.sala}
                    alvo={primeiraPendente === sala.sala}
                    iniciando={iniciando === sala.sala}
                    onIniciar={() => void iniciarLiberada(sala)}
                    onLiberar={() => setLiberando(sala)}
                  />
                ))}
              </CaixaDoRoteiro>
            )}
            {botaoEncerrar}
            {botaoValidar}
          </>
        ) : (
        <section className="flex flex-col">
          <h2 className="text-[12px] font-bold tracking-wide text-muted-foreground uppercase">
            Salas ({ronda.salas.length})
          </h2>
          {ronda.salas.length === 0 ? (
            <p className="py-6 text-center text-[13px] text-muted-foreground">
              A unidade não tem sala ativa.
            </p>
          ) : (
            <>
              {/* Cabeçalho das colunas, só no computador. */}
              <div
                aria-hidden
                className="mt-2 hidden items-center gap-1 border-b border-border pb-2 text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase lg:flex"
              >
                <span className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className={COLUNA.posicao}>Nº</span>
                  <span className="flex-1">Sala</span>
                  <span className={COLUNA.horario}>Horário</span>
                  <span className={COLUNA.duracao}>Duração</span>
                  <span className={COLUNA.situacao}>Situação</span>
                  <span className="size-4 shrink-0" />
                </span>
                <span className="w-9 shrink-0" />
              </div>
              <ol className="divide-y divide-border">
                {ronda.salas.map((sala, indice) => (
                  <LinhaDaSala
                    key={sala.sala}
                    sala={sala}
                    posicao={indice + 1}
                    podeIniciarLiberada={podeIniciarLiberada(sala)}
                    podeLiberar={podeLiberar(sala)}
                    proxima={proxima === sala.sala}
                    iniciando={iniciando === sala.sala}
                    onIniciar={() => void iniciarLiberada(sala)}
                    onLiberar={() => setLiberando(sala)}
                  />
                ))}
              </ol>
            </>
          )}
        </section>
        )}

        {/* Só depois de começar: antes, a ronda não tem não conformidade. */}
        {ronda.salas_total !== null && (
          <NaoConformidadesDaRonda rondaId={ronda.id} podeGerir={ronda.pode_gerir} />
        )}
      </div>

      <ModalEncerrarRonda
        ronda={encerrando ? ronda : null}
        onFechar={() => {
          setEncerrando(false);
          recarregar();
        }}
      />
      <ModalLiberarSemQr
        ronda={ronda as RondaDetalhe}
        sala={liberando}
        onFechar={() => setLiberando(null)}
        onLiberada={() => recarregar()}
      />
    </div>
  );
}
