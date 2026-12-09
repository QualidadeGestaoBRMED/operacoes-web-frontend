"use client";

import type { ReactNode } from "react";
import { Camera, Check, CloudOff, ExternalLink, Loader2, Minus, X, type LucideIcon } from "lucide-react";
import type { RespostaLocal } from "@/hooks/useRespostasDaInspecao";
import { naoApontadoAntes, ROTULO_RESULTADO } from "@/lib/gestaoManutencao";
import { formatarDataISO } from "@/lib/gestaoRH";
import { cn } from "@/lib/utils";
import type { ItemDaInspecao, ResultadoDoItem } from "@/types/gestaoManutencao";
import { useModoPrestador } from "./ModoPrestador";

// As duas respostas da inspeção, cada uma com a própria cor mesmo antes do
// toque (verde, vermelho): dá para responder pela cor e pelo ícone, sem ler o
// texto. O "Não se aplica" não é mais resposta; só aparece nas inspeções
// antigas, na consulta e na marca ao lado do item.
const OPCOES: { resultado: ResultadoDoItem; Icone: LucideIcon; marcado: string; livre: string }[] = [
  {
    resultado: "conforme",
    Icone: Check,
    marcado: "border-emerald-600 bg-emerald-600 text-white",
    livre: "border-emerald-600/35 bg-emerald-600/8 text-emerald-800 hover:bg-emerald-600/15",
  },
  {
    resultado: "nao_conforme",
    Icone: X,
    marcado: "border-red-600 bg-red-600 text-white",
    livre: "border-red-600/35 bg-red-600/7 text-red-700 hover:bg-red-600/14",
  },
];

/** A marca ao lado do item: pontilhada sem resposta, na cor da resposta com ela. */
const MARCA_DO_RESULTADO: Record<ResultadoDoItem, { Icone: LucideIcon; cor: string }> = {
  conforme: { Icone: Check, cor: "bg-emerald-600 text-white" },
  nao_conforme: { Icone: X, cor: "bg-red-600 text-white" },
  nao_se_aplica: { Icone: Minus, cor: "bg-slate-600 text-white" },
};

export const COR_DO_RESULTADO: Record<ResultadoDoItem, string> = {
  conforme: "bg-emerald-600/12 text-emerald-800",
  nao_conforme: "bg-red-600/10 text-red-700",
  nao_se_aplica: "bg-slate-500/12 text-slate-700",
};

/**
 * Como fotografar o item (STC-1223), cadastrada no catálogo: para quem
 * executa, ao responder, e para quem valida, ao conferir a foto. Sem
 * orientação, nada aparece.
 */
export function OrientacaoDaFoto({ orientacao }: { orientacao: string | undefined }) {
  if (!orientacao) return null;
  return (
    <p className="flex items-start gap-1.5 text-[12.5px] text-muted-foreground">
      <Camera aria-hidden className="mt-0.5 size-3.5 shrink-0" />
      <span className="min-w-0 break-words">
        <span className="sr-only">Orientação da foto: </span>
        {orientacao}
      </span>
    </p>
  );
}

/**
 * O que foi enviado com o Conforme: a miniatura da foto e a observação.
 * Tocar no Conforme de novo reabre o modal para trocar. Depois de 15 dias
 * a foto vai para o Google Drive (STC-1220): no lugar da miniatura, o link
 * para abrir lá, que o Drive não serve imagem para dentro do Atlas.
 */
export function FotoEObservacao({ item }: { item: ItemDaInspecao }) {
  // Sem os campos (servidor anterior à STC-1219 ou à STC-1220), o item abre sem eles.
  const fotos = item.fotos ?? [];
  // O prestador terceirizado não tem acesso ao Drive da empresa: o link só
  // levaria a "acesso negado".
  const prestador = useModoPrestador();
  const noDrive = prestador ? [] : (item.fotos_no_drive ?? []);
  const observacao = item.observacao ?? "";
  if (fotos.length === 0 && noDrive.length === 0 && !observacao) return null;
  return (
    <div className="flex flex-wrap items-start gap-x-2.5 gap-y-1.5">
      {fotos.length > 0 && (
        <a
          href={fotos[0]}
          target="_blank"
          rel="noopener noreferrer"
          className="relative shrink-0 rounded-md focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- foto no R2, endereço temporário */}
          <img
            src={fotos[0]}
            alt={`Foto do item Conforme: ${item.descricao}`}
            className="size-12 rounded-md border border-border object-cover"
          />
          {fotos.length > 1 && (
            <span className="absolute -right-1.5 -bottom-1.5 rounded-full bg-foreground px-1.5 text-[10.5px] font-semibold text-background">
              +{fotos.length - 1}
            </span>
          )}
        </a>
      )}
      {noDrive.length > 0 && (
        <ul className="flex shrink-0 flex-col gap-1">
          {noDrive.map((link, indice) => (
            <li key={link}>
              <a
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[12.5px] font-medium text-secondary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
              >
                <ExternalLink aria-hidden className="size-3.5 shrink-0" />
                {noDrive.length === 1
                  ? "Foto arquivada no Drive"
                  : `Foto ${indice + 1} arquivada no Drive`}
              </a>
            </li>
          ))}
        </ul>
      )}
      {observacao && (
        // Ao lado da foto; sem espaço (foto e link no celular), desce.
        <p className="min-w-40 flex-1 text-[12.5px] break-words text-muted-foreground">
          {observacao}
        </p>
      )}
    </div>
  );
}

/**
 * Ronda surpresa (STC-1228): o resultado do item na última ronda validada
 * da sala e, se agora está Não conforme e lá estava Conforme, o destaque
 * "Não apontado antes". Usa a resposta deste aparelho, para o destaque
 * aparecer no toque.
 */
function ComparacaoComAUltimaValidada({
  item,
  resultado,
}: {
  item: ItemDaInspecao;
  resultado: ResultadoDoItem | null;
}) {
  const anterior = item.ultima_validada;
  if (!anterior) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-muted-foreground">
      <span>
        Última ronda validada ({formatarDataISO(anterior.data)}):{" "}
        <span className="font-medium text-foreground">{ROTULO_RESULTADO[anterior.resultado]}</span>
        {anterior.divergente && ", por divergência na validação"}
      </span>
      {naoApontadoAntes(resultado, anterior) && (
        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11.5px] font-semibold text-amber-800">
          Não apontado antes
        </span>
      )}
    </div>
  );
}

/**
 * Um item de verificação na Inspeção da Sala. Em execução, as três
 * respostas em botões grandes (o dedo, no celular), com o estado do envio;
 * em consulta, só o resultado.
 */
export function RespostaDoItem({
  ancora,
  item,
  local,
  editavel,
  bloqueado = false,
  onResponder,
  acao,
}: {
  /** O id do item na página, para a barra do rodapé levar até ele. */
  ancora?: string;
  item: ItemDaInspecao;
  /** A resposta deste aparelho ainda não confirmada pelo servidor. */
  local: RespostaLocal | undefined;
  editavel: boolean;
  /** Em execução, mas sem poder responder ainda (falta a foto de início). */
  bloqueado?: boolean;
  onResponder: (resultado: ResultadoDoItem) => void;
  /** Ação abaixo da resposta, como registrar o problema do Não conforme. */
  acao?: ReactNode;
}) {
  const resultado = local?.estado === "erro" ? item.resultado : (local?.resultado ?? item.resultado);
  const marca = resultado ? MARCA_DO_RESULTADO[resultado] : null;
  const respondidoComBotao = OPCOES.some((opcao) => opcao.resultado === resultado);

  return (
    <li
      id={ancora}
      data-sem-resposta={editavel && !resultado ? "" : undefined}
      // Sem cantos arredondados: a linha entre os itens (divide-y da lista)
      // acompanharia a curva. Só o destaque do item sem resposta arredonda
      // (BarraDosItens).
      className="flex scroll-mt-24 scroll-mb-40 flex-col gap-2 py-3 transition-shadow"
    >
      <div className="flex items-start gap-2">
        {editavel &&
          (marca ? (
            <span
              aria-hidden
              className={cn("mt-px flex size-5 shrink-0 items-center justify-center rounded-full", marca.cor)}
            >
              <marca.Icone className="size-3.5" strokeWidth={3} />
            </span>
          ) : (
            <span
              aria-hidden
              data-testid="item-sem-resposta"
              className="mt-px size-5 shrink-0 rounded-full border-2 border-dashed border-muted-foreground/45"
            />
          ))}
        <div className="flex flex-col gap-0.5">
          <p className="text-[14px] font-medium text-foreground">{item.descricao}</p>
          {item.criterio_conformidade && (
            <p className="text-[12.5px] text-muted-foreground">{item.criterio_conformidade}</p>
          )}
          <OrientacaoDaFoto orientacao={item.orientacao_foto} />
          <ComparacaoComAUltimaValidada item={item} resultado={resultado} />
        </div>
      </div>

      {editavel ? (
        // Botões de alternar num grupo (e não radio): cada um entra no Tab e
        // responde ao toque, sem a navegação por setas que o radio promete.
        <div
          role="group"
          aria-label={item.descricao}
          data-respostas-do-item=""
          className="grid grid-cols-2 gap-2"
        >
          {OPCOES.map(({ resultado: opcao, Icone, marcado, livre }) => (
            <button
              key={opcao}
              type="button"
              data-resultado={opcao}
              aria-pressed={resultado === opcao}
              disabled={bloqueado}
              onClick={() => onResponder(opcao)}
              className={cn(
                // Ícone em cima e texto embaixo: "Não conforme" cabe inteiro
                // no celular, sem cortar.
                "flex min-h-16 flex-col items-center justify-center gap-1 rounded-md border px-1 py-1.5 text-[12.5px] leading-tight font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-1 disabled:opacity-50",
                resultado === opcao ? marcado : livre,
                // Respondido com a outra opção: esta fica mais apagada. Uma
                // resposta antiga sem botão ("Não se aplica") não apaga
                // nenhuma, para não parecer escolhida a que não está.
                respondidoComBotao && resultado !== opcao && "opacity-60",
              )}
            >
              <Icone aria-hidden className="size-6 shrink-0" strokeWidth={2.5} />
              <span className="text-center">{ROTULO_RESULTADO[opcao]}</span>
            </button>
          ))}
        </div>
      ) : resultado ? (
        <span
          className={cn(
            "inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[12px] font-semibold",
            COR_DO_RESULTADO[resultado],
          )}
        >
          {ROTULO_RESULTADO[resultado]}
        </span>
      ) : (
        <span className="text-[12.5px] text-muted-foreground">Sem resposta</span>
      )}

      {editavel && resultado === "conforme" && <FotoEObservacao item={item} />}

      {local?.estado === "salvando" && (
        <span className="inline-flex items-center gap-1 text-[12px] text-muted-foreground">
          <Loader2 aria-hidden className="size-3 animate-spin" />
          Salvando
        </span>
      )}
      {local?.estado === "pendente" && (
        <span className="inline-flex items-center gap-1 text-[12px] text-amber-800">
          <CloudOff aria-hidden className="size-3.5" />
          Sem conexão: guardada neste aparelho, será enviada quando a conexão voltar.
        </span>
      )}
      {local?.estado === "erro" && (
        <span role="alert" className="text-[12px] text-destructive">
          Não foi salva: {local.mensagem}
        </span>
      )}
      {acao}
    </li>
  );
}
