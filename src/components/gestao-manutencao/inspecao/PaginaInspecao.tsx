"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CirclePlay,
  CloudOff,
  Plus,
  QrCode,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useInspecao } from "@/hooks/useGestaoManutencao";
import { useRespostasDaInspecao } from "@/hooks/useRespostasDaInspecao";
import { extrairMensagemErro } from "@/lib/erros";
import {
  duracaoLegivel,
  finalizarInspecao,
  horaCurta,
  nomesDosEquipamentos,
  ORDEM_CATEGORIA,
  rotaDaRonda,
  rotuloCurtoDaData,
} from "@/lib/gestaoManutencao";
import type { InspecaoSala, RespostaGravada } from "@/types/gestaoManutencao";
import { TituloDaCategoria } from "../TituloDaCategoria";
import {
  ModalNovaOcorrencia,
  type OrigemDaNovaOcorrencia,
} from "@/components/gestao-manutencao/ocorrencias/ModalNovaOcorrencia";
import { BarraDosItens } from "./BarraDosItens";
import { ConsultaDaInspecao } from "./ConsultaDaInspecao";
import { DemonstracaoDaInspecao, useDemonstracaoDaInspecao } from "./DemonstracaoDaInspecao";
import { FotoDeInicio } from "./FotoDeInicio";
import { ModalConforme, type AlvoDoConforme } from "./ModalConforme";
import { useModoPrestador } from "./ModoPrestador";
import { RespostaDoItem } from "./RespostaDoItem";
import { SalaFinalizada } from "./SalaFinalizada";
import { SeloSituacaoSalaDaRonda } from "./SeloSituacaoSalaDaRonda";

/** A resposta gravada no cache da inspeção: o item e a contagem. */
function comResposta(inspecao: InspecaoSala, gravada: RespostaGravada): InspecaoSala {
  return {
    ...inspecao,
    itens_sem_resposta: gravada.itens_sem_resposta,
    equipamentos: inspecao.equipamentos.map((equipamento) =>
      equipamento.id !== gravada.equipamento
        ? equipamento
        : {
            ...equipamento,
            itens: equipamento.itens.map((item) =>
              item.id === gravada.item_verificacao
                ? {
                    ...item,
                    resultado: gravada.resultado,
                    observacao: gravada.observacao,
                    fotos: gravada.fotos,
                  }
                : item,
            ),
          },
    ),
  };
}

/** O relógio da tela, de minuto em minuto (o "há quanto tempo" anda sozinho). */
function useAgora() {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const relogio = setInterval(() => setAgora(Date.now()), 60_000);
    return () => clearInterval(relogio);
  }, []);
  return agora;
}

function Cabecalho({ inspecao }: { inspecao: InspecaoSala }) {
  const { sala, ronda } = inspecao;
  const prestador = useModoPrestador();
  const agora = useAgora();
  const emAndamento = inspecao.situacao === "em_inspecao";
  const consulta = inspecao.modo === "consulta";
  const totalDeItens = inspecao.equipamentos.reduce((soma, equipamento) => soma + equipamento.itens.length, 0);
  const respondidos = totalDeItens - inspecao.itens_sem_resposta;
  // Há quanto tempo a sala está em inspeção: uma inspeção esquecida (o
  // técnico saiu sem finalizar) aparece para quem gere.
  const emInspecaoHa =
    emAndamento && inspecao.inicio
      ? duracaoLegivel(Math.max(0, (agora - new Date(inspecao.inicio).getTime()) / 1000))
      : null;
  return (
    <header className="flex flex-col gap-3">
      {prestador ? (
        <span className="text-[13px] text-muted-foreground">
          Ronda de {rotuloCurtoDaData(ronda.data_prevista)}
        </span>
      ) : (
        <Link
          href={rotaDaRonda(ronda.id)}
          className="inline-flex w-fit items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
        >
          <ArrowLeft aria-hidden className="size-3.5" />
          Ronda de {rotuloCurtoDaData(ronda.data_prevista)}
        </Link>
      )}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold break-words">{sala.nome}</h1>
          <SeloSituacaoSalaDaRonda situacao={inspecao.situacao} />
        </div>
        <p className="text-[13px] text-muted-foreground">
          {sala.tipo_sala_nome} · {sala.unidade_nome}
        </p>
      </div>
      <p className="text-[13px] text-muted-foreground">
        {inspecao.inicio && `Iniciada às ${horaCurta(inspecao.inicio)}`}
        {/* Quem faz a ronda: a primeira pergunta de quem acompanha. */}
        {inspecao.inicio && ` por ${ronda.responsavel.nome}`}
        {emInspecaoHa && ` · em inspeção há ${emInspecaoHa}`}
        {inspecao.fim && ` · finalizada às ${horaCurta(inspecao.fim)}`}
        {inspecao.duracao_segundos !== null && ` · ${duracaoLegivel(inspecao.duracao_segundos)}`}
        {inspecao.duracao_suspeita && (
          <span className="font-medium text-amber-800"> · duração suspeita</span>
        )}
      </p>
      {/* Quem consulta uma sala em andamento vê quanto já foi feito e que a
          resposta é do responsável, no celular (aqui não há o que responder). */}
      {consulta && emAndamento && (
        <div className="flex flex-col gap-0.5 rounded-md border border-border bg-muted/40 px-3 py-2">
          <p className="text-[13px] font-medium text-foreground">
            {respondidos} de {totalDeItens} {totalDeItens === 1 ? "item respondido" : "itens respondidos"}
          </p>
          <p className="text-[12.5px] text-muted-foreground">
            Consulta: a inspeção é respondida pelo responsável, no celular.
          </p>
        </div>
      )}
      {/* A foto de início fica guardada na inspeção e quem gere pode abri-la
          (SRS §3.1); a miniatura abre a foto inteira numa aba nova. */}
      {inspecao.foto_inicio && (
        <a
          href={inspecao.foto_inicio}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-fit items-center gap-3 rounded-md focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- foto no R2, endereço temporário */}
          <img
            src={inspecao.foto_inicio}
            alt=""
            className="size-16 rounded-md border border-border object-cover"
          />
          <span className="flex flex-col">
            <span className="text-[13px] font-medium text-foreground">Foto de início</span>
            <span className="text-[12.5px] text-muted-foreground">Como a sala estava ao começar</span>
            <span className="text-[13px] font-medium text-secondary underline-offset-2 hover:underline">
              Ver a foto inteira
            </span>
          </span>
        </a>
      )}
      {inspecao.origem === "liberada_sem_qr" && (
        <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-[12.5px]">
          Liberada sem QR Code
          {inspecao.liberada_por && ` por ${inspecao.liberada_por}`}
          {inspecao.justificativa_liberacao && `: ${inspecao.justificativa_liberacao}`}
        </p>
      )}
    </header>
  );
}

/**
 * Inspeção da Sala (STC-1038). Em execução (o responsável, com a sala Em
 * inspeção): equipamentos por categoria, cada item com as três respostas,
 * salvas a cada toque; com tudo respondido, o botão Finalizar fecha a sala
 * sem ler o QR Code de novo (STC-1154) e mostra as salas que faltam na
 * ronda. Em consulta: o resultado de cada item e as ocorrências abertas.
 */
export function PaginaInspecao({ id }: { id: number }) {
  const { inspecao, isLoading, mensagemErro, recarregar, mutate } = useInspecao(id);
  const execucao = inspecao?.modo === "execucao";
  const respostas = useRespostasDaInspecao(inspecao?.id ?? null, execucao, (gravada) => {
    void mutate((atual) => (atual ? comResposta(atual, gravada) : atual), { revalidate: false });
  });
  const [finalizando, setFinalizando] = useState(false);
  // Acabou de finalizar aqui: as salas que faltam, antes das respostas.
  const [acabouDeFinalizar, setAcabouDeFinalizar] = useState(false);
  const [naoConforme, setNaoConforme] = useState<OrigemDaNovaOcorrencia | null>(null);
  const [conforme, setConforme] = useState<AlvoDoConforme | null>(null);
  const prestador = useModoPrestador();
  // Itens Não conforme já registrados ou vinculados nesta tela: o vínculo a
  // uma ocorrência de outro item não aparece em ocorrencias_abertas.
  const [registrados, setRegistrados] = useState<Set<string>>(() => new Set());
  // Na primeira inspeção do aparelho, quando já dá para responder.
  const demonstracao = useDemonstracaoDaInspecao(execucao && !inspecao?.falta_foto_inicio);

  if (mensagemErro && !inspecao) {
    return (
      <div className="flex flex-col items-center gap-3 p-10 text-center text-sm text-destructive">
        Não foi possível carregar a inspeção: {mensagemErro}
        <Button type="button" variant="outline" size="sm" onClick={recarregar}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (isLoading || !inspecao) {
    return (
      <div className="flex w-full flex-col gap-4 px-4 py-5 sm:px-7">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }

  const faltaFoto = execucao && inspecao.falta_foto_inicio;
  const ocorrenciasDaSala = inspecao.ocorrencias_abertas.filter(
    (ocorrencia) => ocorrencia.equipamento === null,
  );
  const grupos = ORDEM_CATEGORIA.map((categoria) => ({
    categoria,
    equipamentos: inspecao.equipamentos.filter((equipamento) => equipamento.categoria === categoria),
  })).filter((grupo) => grupo.equipamentos.length > 0);
  // O mesmo nome da aba Salas: iguais sem identificação, numerados na ordem da sala.
  const nomes = nomesDosEquipamentos(inspecao.equipamentos);
  const tudoRespondido = inspecao.itens_sem_resposta === 0 && respostas.pendentes === 0;
  // A resposta de cada item, na ordem da página, para a barra do rodapé.
  const resultadosDosItens = grupos.flatMap((grupo) =>
    grupo.equipamentos.flatMap((equipamento) =>
      equipamento.itens.map((item) => {
        const local = respostas.local(equipamento.id, item.id);
        return local?.estado === "erro" ? item.resultado : (local?.resultado ?? item.resultado);
      }),
    ),
  );
  // Os que faltam neste aparelho: a resposta guardada sem conexão já conta
  // como dada (o servidor só fica sabendo quando ela chegar), para o "Ir para
  // o próximo" nunca apontar para um item que já não está pendente na tela.
  const faltamNaTela = resultadosDosItens.filter((resultado) => !resultado).length;

  async function finalizar() {
    setFinalizando(true);
    try {
      const finalizada = await finalizarInspecao(inspecao!.id);
      await mutate(finalizada, { revalidate: false });
      setAcabouDeFinalizar(true);
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
    } finally {
      setFinalizando(false);
    }
  }

  if (acabouDeFinalizar) {
    return (
      <div className="scrollbar-discreta flex h-full min-h-0 flex-col overflow-y-auto">
        <div className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 py-6">
          <Cabecalho inspecao={inspecao} />
          <SalaFinalizada rondaId={inspecao.ronda.id} salaId={inspecao.sala.id} finalizacao={inspecao} />
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => setAcabouDeFinalizar(false)}
          >
            Rever as respostas
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="scrollbar-discreta flex h-full min-h-0 flex-col overflow-y-auto">
      {/* No celular, uma coluna; no computador, alinhada à esquerda como as
          outras telas, com os equipamentos em duas colunas. */}
      <div className="flex w-full flex-1 flex-col gap-5 px-4 py-5 sm:px-7">
        <Cabecalho inspecao={inspecao} />

        {faltaFoto && (
          <FotoDeInicio
            inspecao={inspecao}
            onEnviada={(atualizada) => void mutate(atualizada, { revalidate: false })}
          />
        )}

        {execucao && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-my-2 w-fit px-1 text-primary"
            onClick={demonstracao.abrir}
          >
            <CirclePlay aria-hidden className="size-4" />
            Como responder
          </Button>
        )}

        {!execucao && !prestador && (
          // Em consulta: problema visto fora da ronda, já com a unidade e a sala.
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={() =>
              setNaoConforme({
                tipo: "avulsa",
                unidades: [{ id: inspecao.sala.unidade, nome: inspecao.sala.unidade_nome }],
                sala: inspecao.sala.id,
              })
            }
          >
            <Plus aria-hidden className="size-4" />
            Nova ocorrência
          </Button>
        )}

        {ocorrenciasDaSala.length > 0 && (
          <section className="flex flex-col gap-1.5 rounded-lg border border-red-600/25 bg-red-600/5 p-3">
            <h2 className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-red-700">
              <AlertTriangle aria-hidden className="size-4" />
              Ocorrência aberta na sala
            </h2>
            <ul className="flex flex-col gap-1 text-[13px]">
              {ocorrenciasDaSala.map((ocorrencia) => (
                <li key={ocorrencia.id}>{ocorrencia.descricao}</li>
              ))}
            </ul>
          </section>
        )}

        {grupos.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-[13px] text-muted-foreground">
            A sala não tem equipamento com itens de verificação.
          </p>
        ) : !execucao ? (
          <ConsultaDaInspecao
            grupos={grupos}
            nomes={nomes}
            abertas={inspecao.ocorrencias_abertas}
            finalizada={inspecao.situacao === "finalizada" || inspecao.situacao === "interrompida"}
          />
        ) : (
          grupos.map((grupo) => (
            <section key={grupo.categoria} className="flex flex-col gap-2">
              <TituloDaCategoria categoria={grupo.categoria} quantidade={grupo.equipamentos.length} />
              <div className="grid gap-2 lg:grid-cols-2 lg:items-start">
                {grupo.equipamentos.map((equipamento) => {
                  const ocorrencias = inspecao.ocorrencias_abertas.filter(
                    (ocorrencia) => ocorrencia.equipamento === equipamento.id,
                  );
                  return (
                    <article
                      key={equipamento.id}
                      className="rounded-lg border border-border bg-card px-4 py-1"
                      aria-label={nomes.get(equipamento.id) ?? equipamento.tipo_equipamento_nome}
                    >
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-3">
                        <h3 className="text-[15px] font-semibold">
                          {nomes.get(equipamento.id) ?? equipamento.tipo_equipamento_nome}
                        </h3>
                        {equipamento.identificacao && (
                          <span className="rounded border border-border px-1.5 py-px font-mono text-[11px] text-muted-foreground">
                            {equipamento.identificacao}
                          </span>
                        )}
                      </div>
                      {ocorrencias.length > 0 && (
                        <div
                          role="note"
                          className="mt-2 flex gap-1.5 rounded-md bg-red-600/8 px-2.5 py-2 text-[12.5px] text-red-800"
                        >
                          <AlertTriangle aria-hidden className="mt-px size-3.5 shrink-0" />
                          <span>
                            {ocorrencias.length === 1
                              ? `Ocorrência aberta: ${ocorrencias[0].descricao}`
                              : `${ocorrencias.length} ocorrências abertas neste equipamento.`}
                          </span>
                        </div>
                      )}
                      <ul className="divide-y divide-border">
                        {equipamento.itens.map((item) => {
                          const local = respostas.local(equipamento.id, item.id);
                          const resultado =
                            local?.estado === "erro"
                              ? item.resultado
                              : (local?.resultado ?? item.resultado);
                          const chave = `${equipamento.id}-${item.id}`;
                          // Não conforme sem ocorrência (o modal foi fechado
                          // ou faltou conexão): o registro fica disponível.
                          const semOcorrencia =
                            execucao &&
                            resultado === "nao_conforme" &&
                            !registrados.has(chave) &&
                            !ocorrencias.some(
                              (ocorrencia) => ocorrencia.item_verificacao === item.id,
                            );
                          const abrirRegistro = () =>
                            setNaoConforme({
                              tipo: "ronda",
                              inspecaoSala: inspecao.id,
                              equipamento: {
                                id: equipamento.id,
                                nome:
                                  nomes.get(equipamento.id) ?? equipamento.tipo_equipamento_nome,
                              },
                              item: { id: item.id, nome: item.descricao },
                              abertas: ocorrencias,
                            });
                          return (
                            <RespostaDoItem
                              key={item.id}
                              ancora={`item-${chave}`}
                              item={item}
                              local={local}
                              editavel={execucao}
                              bloqueado={faltaFoto}
                              onResponder={(novo) => {
                                // O Conforme pede a foto antes de gravar: vai
                                // pelo modal, direto ao servidor (a foto não
                                // fica guardada no aparelho). Tocar de novo
                                // num Conforme reabre o modal com o que já
                                // foi enviado.
                                if (novo === "conforme") {
                                  const jaConforme = item.resultado === "conforme";
                                  setConforme({
                                    inspecaoSala: inspecao.id,
                                    equipamento: {
                                      id: equipamento.id,
                                      nome:
                                        nomes.get(equipamento.id) ??
                                        equipamento.tipo_equipamento_nome,
                                    },
                                    item: { id: item.id, nome: item.descricao },
                                    fotosAtuais: jaConforme ? (item.fotos ?? []) : [],
                                    observacaoAtual: jaConforme ? (item.observacao ?? "") : "",
                                  });
                                  return;
                                }
                                // O Não conforme grava como sempre (guardado
                                // no aparelho sem conexão) e pede, em
                                // seguida, o registro do problema ou o
                                // vínculo a uma ocorrência aberta.
                                respostas.responder(equipamento.id, item.id, novo);
                                if (novo === "nao_conforme" && resultado !== "nao_conforme") {
                                  abrirRegistro();
                                }
                              }}
                              acao={
                                semOcorrencia && (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="w-fit border-red-600/40 text-red-700"
                                    onClick={abrirRegistro}
                                  >
                                    <AlertTriangle aria-hidden className="size-3.5" />
                                    Registrar o problema
                                  </Button>
                                )
                              }
                            />
                          );
                        })}
                      </ul>
                    </article>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>

      {execucao && (
        // Fixo embaixo, com o que falta para fechar a sala.
        <footer className="sticky bottom-0 border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
          <div className="flex w-full flex-col gap-2 sm:px-3">
            {respostas.semConexao && (
              <p className="inline-flex items-center gap-1.5 text-[12.5px] text-amber-800">
                <CloudOff aria-hidden className="size-3.5" />
                {respostas.pendentes === 1
                  ? "1 resposta aguardando a conexão."
                  : `${respostas.pendentes} respostas aguardando a conexão.`}
              </p>
            )}
            {!tudoRespondido && faltamNaTela > 0 ? (
              <BarraDosItens
                resultados={resultadosDosItens}
                texto={faltamNaTela === 1 ? "Falta 1 item." : `Faltam ${faltamNaTela} itens.`}
              />
            ) : !tudoRespondido ? (
              <>
                <BarraDosItens resultados={resultadosDosItens} />
                {/* Tudo respondido na tela, com resposta a caminho do
                    servidor; sem conexão, o aviso acima já diz quantas. */}
                {!respostas.semConexao && (
                  <p className="text-[13px] text-muted-foreground" aria-live="polite">
                    Salvando as respostas…
                  </p>
                )}
              </>
            ) : (
              <>
                <BarraDosItens resultados={resultadosDosItens} />
                {/* "QR Code também para finalizar": a leitura da porta abre a
                    página da sala, que finaliza com o código. A sala liberada
                    sem QR Code segue pelo botão. */}
                {inspecao.controles.qr_para_finalizar && inspecao.origem !== "liberada_sem_qr" ? (
                  <p className="inline-flex items-start gap-2 text-[14px] font-medium">
                    <QrCode aria-hidden className="mt-0.5 size-4 shrink-0 text-secondary" />
                    Tudo respondido. Leia o QR Code da porta para finalizar a sala.
                  </p>
                ) : (
                  <Button
                    type="button"
                    className="h-12 w-full text-[15px]"
                    disabled={finalizando}
                    onClick={() => void finalizar()}
                  >
                    <CheckCircle2 aria-hidden />
                    Finalizar inspeção da sala
                  </Button>
                )}
              </>
            )}
          </div>
        </footer>
      )}
      {demonstracao.aberta && !naoConforme && !conforme && (
        <DemonstracaoDaInspecao onFechar={demonstracao.fechar} />
      )}
      <ModalConforme
        alvo={conforme}
        soCamera={Boolean(inspecao.controles.fotos_so_camera)}
        onFechar={() => setConforme(null)}
        onGravada={(gravada) => {
          // Um Não conforme guardado no aparelho não pode chegar depois e
          // desfazer este Conforme.
          respostas.descartar(gravada.equipamento, gravada.item_verificacao);
          void mutate((atual) => (atual ? comResposta(atual, gravada) : atual), {
            revalidate: false,
          });
        }}
      />
      <ModalNovaOcorrencia
        origem={naoConforme}
        soCamera={Boolean(inspecao.controles.fotos_so_camera)}
        onFechar={() => setNaoConforme(null)}
        onRegistrada={() => {
          if (naoConforme?.tipo === "ronda") {
            const chave = `${naoConforme.equipamento.id}-${naoConforme.item.id}`;
            setRegistrados((atuais) => new Set(atuais).add(chave));
          }
          void mutate();
        }}
      />
    </div>
  );
}
