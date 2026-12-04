"use client";

import { useRef, useState } from "react";
import { Ban, CheckCheck, ClipboardCheck, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlterarPrazoSection } from "@/components/demanda/AlterarPrazoSection";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useHistoricoDaOcorrencia, useOcorrencia } from "@/hooks/useOcorrenciasManutencao";
import { ROTULO_CATEGORIA } from "@/lib/gestaoManutencao";
import { formatarDataISO } from "@/lib/gestaoRH";
import {
  localDaOcorrencia,
  ROTULO_CLASSIFICACAO_OCORRENCIA,
  ROTULO_EVENTO_OCORRENCIA,
  ROTULO_ORIGEM_OCORRENCIA,
} from "@/lib/ocorrenciasManutencao";
import { cn, formatarDataHora } from "@/lib/utils";
import type { EvidenciaOcorrencia, OcorrenciaDetalhe } from "@/types/gestaoManutencao";
import { FormConclusao, FormTratativa, FormValidacao } from "./FormulariosDaOcorrencia";
import { SeloStatusOcorrencia } from "./SeloStatusOcorrencia";

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
        {rotulo}
      </span>
      <div className="text-sm font-medium break-words text-foreground">{children}</div>
    </div>
  );
}

const SEM_VALOR = <span className="text-muted-foreground/70">Não informado</span>;

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-foreground">{titulo}</h3>
      {children}
    </section>
  );
}

function Fotos({ titulo, fotos }: { titulo: string; fotos: EvidenciaOcorrencia[] }) {
  if (fotos.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12px] font-medium text-muted-foreground">{titulo}</span>
      <div className="flex flex-wrap gap-2">
        {fotos.map((foto) => (
          <a
            key={foto.id}
            href={foto.url}
            target="_blank"
            rel="noreferrer"
            title={`${foto.enviada_por}, ${formatarDataHora(foto.created_at)}`}
            className="block size-20 overflow-hidden rounded-md border border-border"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- URL assinada do storage */}
            <img src={foto.url} alt={titulo} className="size-full object-cover" />
          </a>
        ))}
      </div>
    </div>
  );
}

function Dados({
  ocorrencia,
  onPrazoAlterado,
}: {
  ocorrencia: OcorrenciaDetalhe;
  onPrazoAlterado: () => void;
}) {
  const abertura = ocorrencia.evidencias.filter((foto) => foto.tipo === "abertura");
  const conclusao = ocorrencia.evidencias.filter((foto) => foto.tipo === "conclusao");
  const temTerceiro =
    ocorrencia.prestador || ocorrencia.data_acionamento || ocorrencia.pedido_f2w;
  return (
    <div className="flex flex-col gap-5">
      <Secao titulo="Problema">
        <p className="rounded-md bg-muted/40 p-2.5 text-sm leading-relaxed whitespace-pre-line">
          {ocorrencia.descricao}
        </p>
        <div className="grid grid-cols-2 gap-3">
          {ocorrencia.item_verificacao && (
            <Campo rotulo="Item verificado">{ocorrencia.item_verificacao.descricao}</Campo>
          )}
          {ocorrencia.equipamento && (
            <Campo rotulo="Categoria">
              {ROTULO_CATEGORIA[ocorrencia.equipamento.categoria]}
            </Campo>
          )}
          <Campo rotulo="Origem">{ROTULO_ORIGEM_OCORRENCIA[ocorrencia.origem]}</Campo>
          <Campo rotulo="Aberta por">
            {ocorrencia.aberta_por}, {formatarDataHora(ocorrencia.aberta_em)}
          </Campo>
        </div>
        <Fotos titulo="Fotos da abertura" fotos={abertura} />
      </Secao>

      <Secao titulo="Tratativa">
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Classificação">
            {ROTULO_CLASSIFICACAO_OCORRENCIA[ocorrencia.classificacao_tratativa]}
          </Campo>
          <Campo rotulo="Prioridade">{ocorrencia.prioridade?.nome ?? SEM_VALOR}</Campo>
          <Campo rotulo="Responsável">{ocorrencia.responsavel?.nome ?? SEM_VALOR}</Campo>
          {/* O conserto, não o prazo do card no Gestor de Demandas (este
              cobra a coordenação e segue o próprio prazo). */}
          <Campo rotulo="Previsão de conclusão">
            {ocorrencia.prazo_previsto ? formatarDataISO(ocorrencia.prazo_previsto) : SEM_VALOR}
          </Campo>
          {/* O prazo do card no Gestor de Demandas, que cobra a coordenação
              (STC-1159): alterado aqui, já que o card leva para esta tela. */}
          {ocorrencia.card && (
            <Campo rotulo={ocorrencia.origem === "ronda" ? "Prazo do card da ronda" : "Prazo do card"}>
              <div className="flex flex-col gap-1">
                {ocorrencia.card.prazo ? formatarDataISO(ocorrencia.card.prazo) : SEM_VALOR}
                {ocorrencia.card.pode_alterar_prazo && ocorrencia.card.prazo && (
                  <AlterarPrazoSection
                    demandaId={ocorrencia.card.demanda}
                    prazo={ocorrencia.card.prazo}
                    onAlterado={onPrazoAlterado}
                  />
                )}
              </div>
            </Campo>
          )}
        </div>
      </Secao>

      {temTerceiro && (
        <Secao titulo="Terceiro">
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Prestador">{ocorrencia.prestador?.nome ?? SEM_VALOR}</Campo>
            <Campo rotulo="Acionado em">
              {ocorrencia.data_acionamento
                ? formatarDataISO(ocorrencia.data_acionamento)
                : SEM_VALOR}
            </Campo>
            <Campo rotulo="Nº do pedido">{ocorrencia.pedido_f2w || SEM_VALOR}</Campo>
          </div>
        </Secao>
      )}

      {(ocorrencia.concluida_em || conclusao.length > 0) && (
        <Secao titulo="Conclusão">
          {ocorrencia.descricao_servico && (
            <p className="rounded-md bg-muted/40 p-2.5 text-sm leading-relaxed whitespace-pre-line">
              {ocorrencia.descricao_servico}
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            {ocorrencia.concluida_em && (
              <Campo rotulo="Concluída por">
                {ocorrencia.concluida_por}, {formatarDataHora(ocorrencia.concluida_em)}
              </Campo>
            )}
            {ocorrencia.validada_em && (
              <Campo rotulo="Validada por">
                {ocorrencia.validada_por}, {formatarDataHora(ocorrencia.validada_em)}
              </Campo>
            )}
          </div>
          <Fotos titulo="Fotos da conclusão" fotos={conclusao} />
        </Secao>
      )}

      {ocorrencia.status === "cancelada" && ocorrencia.justificativa_cancelamento && (
        <Secao titulo="Cancelamento">
          <p className="text-sm whitespace-pre-line">{ocorrencia.justificativa_cancelamento}</p>
        </Secao>
      )}
    </div>
  );
}

function Historico({ ocorrenciaId }: { ocorrenciaId: number }) {
  const { historico, mensagemErro } = useHistoricoDaOcorrencia(ocorrenciaId);
  if (mensagemErro) {
    return <p className="text-[12.5px] text-destructive">Não foi possível carregar: {mensagemErro}</p>;
  }
  if (!historico) return <Skeleton className="h-24 w-full" />;
  return (
    <div className="flex flex-col gap-5">
      <ol className="flex flex-col gap-3">
        {historico.eventos.map((evento, indice) => (
          <li key={indice} className="flex flex-col gap-0.5 border-l-2 border-border pl-3">
            <span className="text-[13px] font-medium text-foreground">
              {ROTULO_EVENTO_OCORRENCIA[evento.acao] ?? evento.acao}
              {evento.valor_novo && (
                <span className="font-normal text-muted-foreground">
                  {": "}
                  {evento.valor_anterior && `${evento.valor_anterior} → `}
                  {evento.valor_novo}
                </span>
              )}
            </span>
            {evento.justificativa && (
              <span className="text-[12.5px] text-muted-foreground">{evento.justificativa}</span>
            )}
            <span className="text-[11.5px] text-muted-foreground">
              {evento.autor || "Atlas"}, {formatarDataHora(evento.created_at)}
            </span>
          </li>
        ))}
      </ol>
      {historico.constatacoes.length > 0 && (
        <Secao titulo="Constatada de novo em outras rondas">
          <ul className="flex flex-col gap-1.5 text-[13px]">
            {historico.constatacoes.map((constatacao) => (
              <li key={constatacao.inspecao_sala}>
                {formatarDataISO(constatacao.data_da_ronda)}, {constatacao.sala} ·{" "}
                {constatacao.item_verificacao}
                <span className="text-muted-foreground"> ({constatacao.responsavel})</span>
              </li>
            ))}
          </ul>
        </Secao>
      )}
    </div>
  );
}

/** Detalhe da ocorrência: dados, fotos, tratativa, terceiro, conclusão e histórico. */
export function DetalheOcorrencia({
  ocorrenciaId,
  onFechar,
  onCancelar,
}: {
  ocorrenciaId: number | null;
  onFechar: () => void;
  onCancelar: (ocorrencia: OcorrenciaDetalhe) => void;
}) {
  const { ocorrencia, carregando, mensagemErro, recarregar } = useOcorrencia(ocorrenciaId);
  // Um formulário por vez no lugar das abas; volta para a leitura ao salvar.
  const [modo, setModo] = useState<"ver" | "tratativa" | "concluir" | "validar">("ver");
  // A aba fica guardada: quem salva uma ação a partir do Histórico volta a ele.
  const [aba, setAba] = useState("dados");
  // A altura das abas é a de Dados: no Histórico ela fica travada, para o
  // modal não encolher nem esticar e as abas não pularem de lugar. Histórico
  // maior rola dentro desse espaço (STC-1210).
  const corpoDasAbas = useRef<HTMLDivElement>(null);
  const [alturaDosDados, setAlturaDosDados] = useState<number | null>(null);
  function trocarDeAba(nova: string) {
    const altura = corpoDasAbas.current?.offsetHeight ?? 0;
    if (nova === "historico" && aba === "dados" && altura > 0) setAlturaDosDados(altura);
    if (nova === "dados") setAlturaDosDados(null);
    setAba(nova);
  }
  const [modoDaOcorrencia, setModoDaOcorrencia] = useState(ocorrenciaId);
  // Sem fechar durante o envio de um formulário (STC-1180).
  const [enviandoNoModal, setEnviandoNoModal] = useState(false);
  if (modoDaOcorrencia !== ocorrenciaId) {
    setModoDaOcorrencia(ocorrenciaId);
    setModo("ver");
    setAba("dados");
    setAlturaDosDados(null);
  }
  const TITULO_DO_MODO = {
    tratativa: "Tratativa",
    concluir: "Concluir ocorrência",
    validar: "Validar a conclusão",
  } as const;
  return (
    <Dialog
      open={ocorrenciaId !== null}
      onOpenChange={(proximo) => !proximo && !enviandoNoModal && onFechar()}
    >
      <DialogContent className="flex max-h-[85vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        {carregando || (!ocorrencia && !mensagemErro) ? (
          <div className="flex flex-col gap-3 p-6">
            <DialogTitle className="sr-only">Carregando ocorrência</DialogTitle>
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : !ocorrencia ? (
          <div className="flex flex-col items-start gap-3 p-6 text-sm text-destructive">
            <DialogTitle className="sr-only">Ocorrência</DialogTitle>
            Não foi possível carregar a ocorrência: {mensagemErro}
            <Button type="button" variant="outline" size="sm" onClick={recarregar}>
              Tentar novamente
            </Button>
          </div>
        ) : (
          <>
            <DialogHeader className="gap-2 border-b border-border px-6 py-4">
              <DialogTitle className="pr-6 text-[17px] leading-snug">
                {localDaOcorrencia(ocorrencia)}
              </DialogTitle>
              <DialogDescription className="flex flex-wrap items-center gap-2">
                <span>{ocorrencia.unidade.nome}</span>
                <SeloStatusOcorrencia status={ocorrencia.status} />
              </DialogDescription>
            </DialogHeader>
            {modo === "ver" ? (
              <Tabs value={aba} onValueChange={trocarDeAba} className="min-h-0 flex-1 gap-0">
                <TabsList variant="line" className="h-10 w-full justify-start gap-4 rounded-none border-b border-border bg-transparent px-6">
                  <TabsTrigger value="dados" className="rounded-none px-1 text-[13px]">
                    Dados
                  </TabsTrigger>
                  <TabsTrigger value="historico" className="rounded-none px-1 text-[13px]">
                    Histórico
                  </TabsTrigger>
                </TabsList>
                <div
                  ref={corpoDasAbas}
                  data-testid="corpo-das-abas"
                  className={cn("flex min-h-0 flex-col", alturaDosDados === null ? "flex-1" : "flex-initial")}
                  style={alturaDosDados === null ? undefined : { height: alturaDosDados }}
                >
                  <TabsContent value="dados" className="scrollbar-discreta min-h-0 overflow-y-auto px-6 py-4">
                    <Dados ocorrencia={ocorrencia} onPrazoAlterado={recarregar} />
                  </TabsContent>
                  <TabsContent value="historico" className="scrollbar-discreta min-h-0 overflow-y-auto px-6 py-4">
                    <Historico ocorrenciaId={ocorrencia.id} />
                  </TabsContent>
                </div>
              </Tabs>
            ) : (
              <div className="scrollbar-discreta min-h-0 overflow-y-auto px-6 py-4">
                <h3 className="mb-3 text-[14px] font-semibold">{TITULO_DO_MODO[modo]}</h3>
                {modo === "tratativa" && (
                  <FormTratativa
                    ocorrencia={ocorrencia}
                    onVoltar={() => setModo("ver")}
                    onEnviando={setEnviandoNoModal}
                  />
                )}
                {modo === "concluir" && (
                  <FormConclusao
                    ocorrencia={ocorrencia}
                    onVoltar={() => setModo("ver")}
                    onEnviando={setEnviandoNoModal}
                  />
                )}
                {modo === "validar" && (
                  <FormValidacao
                    ocorrencia={ocorrencia}
                    onVoltar={() => setModo("ver")}
                    onEnviando={setEnviandoNoModal}
                  />
                )}
              </div>
            )}
            {modo === "ver" &&
              (ocorrencia.pode_atualizar ||
                ocorrencia.pode_concluir ||
                ocorrencia.pode_validar ||
                ocorrencia.pode_cancelar) && (
              <div className="flex flex-wrap justify-end gap-2 border-t border-border px-6 py-3">
                {ocorrencia.pode_cancelar && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-destructive"
                  onClick={() => onCancelar(ocorrencia)}
                >
                  <Ban aria-hidden className="size-3.5" />
                  Cancelar ocorrência
                </Button>
                )}
                {ocorrencia.pode_atualizar && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setModo("tratativa")}>
                    <Pencil aria-hidden className="size-3.5" />
                    Tratativa
                  </Button>
                )}
                {ocorrencia.pode_concluir && (
                  <Button type="button" size="sm" onClick={() => setModo("concluir")}>
                    <CheckCheck aria-hidden className="size-3.5" />
                    Concluir
                  </Button>
                )}
                {ocorrencia.pode_validar && (
                  <Button type="button" size="sm" onClick={() => setModo("validar")}>
                    <ClipboardCheck aria-hidden className="size-3.5" />
                    Validar
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
