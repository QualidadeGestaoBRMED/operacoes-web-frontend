"use client";

import { Building2, Check, Minus, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { LABEL_CATEGORIA, ORDEM_CATEGORIA } from "@/lib/legalizacaoMatriz";
import {
  COR_BUCKET_CELULA,
  LABEL_BUCKET_CELULA,
  LEGENDA_BUCKET_CELULA,
  ORDEM_LEGENDA_BUCKET,
  celulaDaGrade,
  percentualCadastrado,
  situacaoNaUrl,
  textoDeCadastrados,
  type BucketCelula,
  type ChecklistDaCelula,
  type GradeMapa,
  type SituacaoNoChecklist,
} from "@/lib/legalizacaoMapa";
import { cn } from "@/lib/utils";
import { CabecalhoClasseDocumental } from "./CabecalhoClasseDocumental";
import type { CategoriaDocumento } from "@/types/legalizacao";

// Mesma largura em ambos os grids (cabeçalho e corpo) -- são dois elementos
// DOM separados (não um <table> com thead/tbody), então precisam da MESMA
// definição de colunas pra ficar alinhados. Um objeto só, reaproveitado nos
// dois lugares, evita divergência entre eles (achado que motivou trocar de
// <table> pra dois grids irmãos, ver comentário no arquivo do mockup:
// th{position:sticky} vazava conteúdo por trás ao rolar).
const COLUNAS_GRID = "grid-cols-[176px_repeat(7,minmax(0,1fr))]";

// Achado no review visual: sem isso, "Atenção" sozinho numa célula não
// deixava óbvio que é a mesma coisa que o card "A vencer / Protocolado" lá
// em cima -- rótulos diferentes pro mesmo conceito, sem nada na tela
// conectando os dois.
function LegendaMapa() {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-3.5 pt-3 pb-1 text-[11.5px] text-muted-foreground">
      <strong className="font-semibold text-foreground">Legenda:</strong>
      {ORDEM_LEGENDA_BUCKET.map((bucket) => (
        <span
          key={bucket}
          className="flex items-center gap-1.5 whitespace-nowrap"
        >
          <span
            className={cn(
              "size-2.5 rounded-sm",
              bucket === "pendente"
                ? "border border-border bg-muted"
                : COR_BUCKET_CELULA[bucket],
            )}
          />
          {LEGENDA_BUCKET_CELULA[bucket]}
        </span>
      ))}
    </div>
  );
}

const ICONE_DO_CHECKLIST: Record<
  SituacaoNoChecklist,
  { Icone: LucideIcon; rotulo: string; cor: string }
> = {
  falta: { Icone: X, rotulo: "falta cadastrar", cor: "text-red-400" },
  cadastrado: { Icone: Check, rotulo: "cadastrado", cor: "text-emerald-400" },
  nao_aplica: { Icone: Minus, rotulo: "não se aplica", cor: "opacity-60" },
};

// Dica da célula (STC-866): os tipos do catálogo da categoria, com o que a
// unidade cadastrou e o que falta. Só o ícone marca a situação, para a dica
// ficar estreita; o rótulo vai para o leitor de tela. O título fica fixo e
// só a lista rola: uma categoria com muitos tipos (os certificados de
// calibração) não cabe na altura da janela.
function DicaDoChecklist({
  unidade,
  categoria,
  checklist,
}: {
  unidade: string;
  categoria: CategoriaDocumento;
  checklist: ChecklistDaCelula;
}) {
  const percentual = percentualCadastrado(checklist);
  return (
    <div className="flex min-h-0 w-64 flex-col gap-1.5 py-1 text-left text-[11.5px] leading-snug">
      <div className="shrink-0">
        <p className="font-semibold">
          {unidade} · {LABEL_CATEGORIA[categoria]}
        </p>
        <p className="flex justify-between gap-2 opacity-80">
          <span>{textoDeCadastrados(checklist)}</span>
          {percentual !== null && <span className="font-semibold tabular-nums">{percentual}%</span>}
        </p>
      </div>
      {checklist.itens.length === 0 ? (
        <p className="shrink-0 opacity-80">Nenhum tipo desta categoria no catálogo.</p>
      ) : (
        <ul className="scrollbar-discreta min-h-0 space-y-0.5 overflow-y-auto overscroll-contain border-t border-background/20 pt-1.5 pr-1">
          {checklist.itens.map((item) => {
            const { Icone, rotulo, cor } = ICONE_DO_CHECKLIST[item.situacao];
            return (
              <li key={item.tipoId} className="flex items-start gap-1.5">
                <Icone
                  role="img"
                  aria-label={rotulo}
                  strokeWidth={3}
                  className={cn("mt-px size-3 shrink-0", cor)}
                />
                <span className={cn(item.situacao === "nao_aplica" && "opacity-60")}>
                  {item.nome}
                  {item.quantidade > 1 && ` · ${item.quantidade}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// A dica só abre com o mouse parado na célula: sem isso, atravessar a grade
// abre uma dica atrás da outra, e o caminho da célula até a dica (para rolar
// a lista) passa por cima das células vizinhas. Provider próprio para tirar
// a janela de pulo do Radix: com ela, nos 300 ms depois de uma dica fechar a
// próxima abria sem atraso, e levar o mouse para fora da grade depois de ler
// uma dica abria as das células do caminho. Os outros tooltips do Atlas
// seguem o provider do layout.
const ATRASO_DA_DICA_MS = 500;

interface MatrizMapaGridProps {
  grade: GradeMapa | undefined;
  carregando: boolean;
  /** Checklist do catálogo por célula, para a dica (STC-866). Sem ele, sem dica. */
  checklist?: (unidadeId: number, categoria: CategoriaDocumento) => ChecklistDaCelula;
}

export function MatrizMapaGrid({ grade, carregando, checklist }: MatrizMapaGridProps) {
  // Achado no code review: era <button onClick={() => router.push(...)}>,
  // navegação de página de verdade (mesma rota da Lista, só com querystring
  // diferente) tratada como ação local -- sem href real, não dava pra abrir
  // em nova aba (Ctrl/Cmd+clique), nem aparecia "Abrir link em nova guia" no
  // menu de contexto. O próprio ToggleMapaLista.tsx já segue o princípio
  // certo ("navegação entre página é papel de link"), só não tinha sido
  // aplicado aqui.
  function hrefListaFiltrada(
    unidadeId: number,
    categoria: CategoriaDocumento,
    bucket: BucketCelula,
  ): string {
    const situacao = situacaoNaUrl(bucket);
    return (
      `/modulos/legalizacao?unidade=${unidadeId}&categoria=${categoria}` +
      (situacao ? `&situacao=${situacao}` : "")
    );
  }

  return (
    // px-7 pb-7 no wrapper de fora (não mx-7 no card + pb-1 solto na
    // legenda) -- mesmo padrão de MatrizTable.tsx/LegendaStatus: acabava
    // grudando a legenda no rodapé da viewport, sem respiro embaixo, porque
    // só a própria legenda tinha padding, não o espaço da página como um
    // todo.
    <TooltipProvider delayDuration={ATRASO_DA_DICA_MS} skipDelayDuration={0}>
    <div className="flex min-h-0 flex-1 flex-col px-7 pb-7">
      <div className="mt-4 flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card">
        {/* overflow-y-hidden + scrollbar-gutter:stable -- achado no code
            review: cabeçalho (sem scroll) e corpo (overflow-auto, linha
            abaixo) são dois elementos DOM separados com a MESMA definição
            de colunas (COLUNAS_GRID), mas só o corpo reservava espaço pra
            barra de rolagem vertical quando a lista de unidades excedia a
            altura visível -- as 7 colunas do corpo ficavam alguns pixels
            mais estreitas que as do cabeçalho, desalinhando aos poucos da
            esquerda pra direita. scrollbar-gutter:stable nos dois lados
            (mesmo sem scroll de verdade no cabeçalho) reserva a MESMA
            largura de gutter sempre, garantindo que as colunas casem
            independente de a barra aparecer ou não. */}
        <div
          className={cn(
            "grid shrink-0 gap-1.5 overflow-y-hidden border-b border-border bg-muted px-4 py-2.5 [scrollbar-gutter:stable]",
            COLUNAS_GRID,
          )}
        >
          <div className="flex items-center text-left text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            Unidade
          </div>
          {ORDEM_CATEGORIA.map((categoria) => (
            <div key={categoria} className="flex items-center justify-center">
              <CabecalhoClasseDocumental categoria={categoria} />
            </div>
          ))}
        </div>

        <div className="scrollbar-discreta flex-1 overflow-auto px-4 py-3 [scrollbar-gutter:stable]">
          {carregando || !grade ? (
            // Achado no code review: Skeleton (bg-muted, sem display:grid
            // próprio) não vira 8 blocos alinhados só por ganhar a classe
            // COLUNAS_GRID -- sem filhos, um grid-template-columns num
            // elemento vazio não tem o que distribuir, então cada linha
            // virava uma barra cheia. Cada linha agora É o container grid
            // (mesma estrutura da linha real logo abaixo), com um
            // Skeleton por coluna dentro dela.
            <div className="flex flex-col gap-1.5">
              {Array.from({ length: 6 }, (_, linha) => (
                <div
                  key={linha}
                  className={cn("grid items-center gap-1.5", COLUNAS_GRID)}
                >
                  <Skeleton className="h-5 w-24" />
                  {ORDEM_CATEGORIA.map((categoria) => (
                    <Skeleton key={categoria} className="h-16" />
                  ))}
                </div>
              ))}
            </div>
          ) : grade.unidades.length === 0 ? (
            // Mesmo padrão de MatrizTable.tsx (documentos.length === 0) --
            // achado no code review: sem isso, useUnidades() devolvendo []
            // (ambiente novo antes do seed, ou falha silenciosa) renderizava
            // cabeçalho normal com o corpo inteiro em branco, sem indicação
            // se era "sem dados" ou um bug de carregamento.
            <div className="flex h-full flex-col items-center justify-center gap-2 py-16 text-center text-muted-foreground">
              <Building2 className="size-8" />
              <span className="text-sm font-medium">
                Nenhuma unidade encontrada
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {grade.unidades.map((unidade) => (
                <div
                  key={unidade.id}
                  className={cn("grid items-center gap-1.5", COLUNAS_GRID)}
                >
                  <div className="truncate pr-2 text-[13px] font-semibold text-foreground">
                    {unidade.nome}
                  </div>
                  {ORDEM_CATEGORIA.map((categoria) => {
                    const celula = celulaDaGrade(grade, unidade.id, categoria);
                    const clicavel = celula.bucket !== "pendente";
                    const doCatalogo = checklist?.(unidade.id, categoria);
                    const aria = `${unidade.nome}, ${LABEL_CATEGORIA[categoria]}: ${LABEL_BUCKET_CELULA[celula.bucket]}${celula.contagem > 0 ? `, ${celula.contagem}` : ""}${doCatalogo ? `, ${textoDeCadastrados(doCatalogo)}` : ""}`;
                    const comDica = (elemento: React.ReactElement) =>
                      doCatalogo ? (
                        <Tooltip key={categoria}>
                          <TooltipTrigger asChild>{elemento}</TooltipTrigger>
                          <TooltipContent
                            side="bottom"
                            collisionPadding={8}
                            className="flex max-h-(--radix-tooltip-content-available-height) max-w-none flex-col"
                          >
                            <DicaDoChecklist
                              unidade={unidade.nome}
                              categoria={categoria}
                              checklist={doCatalogo}
                            />
                          </TooltipContent>
                        </Tooltip>
                      ) : (
                        elemento
                      );
                    const conteudo = (
                      <>
                        <span className="text-base font-extrabold leading-none">
                          {celula.bucket === "pendente"
                            ? ""
                            : celula.bucket === "regular"
                              ? "✓"
                              : celula.contagem}
                        </span>
                        <span className="text-[9.5px] font-bold tracking-wide uppercase opacity-90">
                          {LABEL_BUCKET_CELULA[celula.bucket]}
                        </span>
                      </>
                    );

                    if (!clicavel) {
                      // Célula "pendente" não tem link de verdade -- não
                      // existe nenhum documento aplicável nessa combinação
                      // unidade×categoria, então não é só "desabilitado
                      // temporariamente", é uma ausência real. Uma <a>
                      // "desabilitada" via aria-disabled continua focável e
                      // clicável por padrão -- <div> não-interativa evita
                      // esse anti-padrão de acessibilidade de vez.
                      return comDica(
                        <div
                          key={categoria}
                          aria-label={aria}
                          // Focável só com a dica, para ela abrir também pelo teclado.
                          tabIndex={doCatalogo ? 0 : undefined}
                          className={cn(
                            "flex h-16 flex-col items-center justify-center gap-0.5 rounded-md border border-border bg-[repeating-linear-gradient(45deg,var(--muted),var(--muted)_6px,var(--card)_6px,var(--card)_12px)] text-muted-foreground outline-none",
                            // Mesmo anel com offset da célula com documentos: o fundo hachurado
                            // também tira o contraste do anel nativo.
                            "focus-visible:ring-ring/50 focus-visible:ring-offset-card focus-visible:ring-[3px] focus-visible:ring-offset-2",
                          )}
                        >
                          {conteudo}
                        </div>
                      );
                    }

                    return comDica(
                      <Link
                        key={categoria}
                        href={hrefListaFiltrada(unidade.id, categoria, celula.bucket)}
                        aria-label={aria}
                        className={cn(
                          "flex h-16 flex-col items-center justify-center gap-0.5 rounded-md text-white outline-none transition-transform",
                          "cursor-pointer hover:scale-[1.04] hover:shadow-sm",
                          // ring-offset (não só o ring puro do design system,
                          // button.tsx) -- achado no code review: sem
                          // afastar o anel do próprio preenchimento, o teal
                          // do ring/50 podia ter pouco contraste sobre o
                          // fundo colorido da célula (ex. bg-cyan-700, tom
                          // parecido). O offset garante uma faixa da cor do
                          // card entre a célula e o anel, sempre visível
                          // não importa a cor de fundo.
                          "focus-visible:ring-ring/50 focus-visible:ring-offset-card focus-visible:ring-[3px] focus-visible:ring-offset-2",
                          COR_BUCKET_CELULA[celula.bucket],
                        )}
                      >
                        {conteudo}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <LegendaMapa />
    </div>
    </TooltipProvider>
  );
}
