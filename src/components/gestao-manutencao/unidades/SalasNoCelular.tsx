"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, DoorOpen, Pencil, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useEquipamentosDaSala,
  useInspecao,
  useSalasManutencao,
} from "@/hooks/useGestaoManutencao";
import {
  dataCurta,
  hojeDasRondas,
  horaCurta,
  naOrdemDoRoteiro,
  normalizarBusca,
  rotaDaInspecao,
} from "@/lib/gestaoManutencao";
import { rotaDaOcorrencia } from "@/lib/ocorrenciasManutencao";
import { cn } from "@/lib/utils";
import type { Sala, UnidadeManutencaoDetalhe } from "@/types/gestaoManutencao";
import { diaDaDataHora } from "../ocorrencias/datasNoCartao";
import { EquipamentosDaSala } from "./EquipamentosDaSala";
import { ModalSala } from "./FormSala";

export type TipoDePendencia = "ocorrencia" | "nao_conforme" | "duracao_suspeita" | "sem_inspecao";

/**
 * `texto` é o resumo do cartão (o tipo e há quanto tempo); `detalhe`, quando
 * há, diz qual é o problema, para a folha.
 */
export type Pendencia = {
  tipo: TipoDePendencia;
  texto: string;
  quantidade: number;
  detalhe?: string;
};

// A ordem em que o cartão escolhe o que mostrar e a lista agrupa as salas.
const ORDEM: TipoDePendencia[] = ["ocorrencia", "nao_conforme", "duracao_suspeita", "sem_inspecao"];

const FICHAS: { tipo: TipoDePendencia; rotulo: string }[] = [
  { tipo: "ocorrencia", rotulo: "Ocorrência" },
  { tipo: "nao_conforme", rotulo: "Não conforme" },
  { tipo: "duracao_suspeita", rotulo: "Duração suspeita" },
  { tipo: "sem_inspecao", rotulo: "Sem inspeção 30d" },
];

// A cor fica só no ponto antes do texto do cartão.
const PONTO: Record<TipoDePendencia, string> = {
  ocorrencia: "bg-red-600",
  nao_conforme: "bg-amber-500",
  duracao_suspeita: "bg-amber-500",
  sem_inspecao: "bg-muted-foreground/50",
};

function diasDesde(dataHora: string): number {
  const dia = Date.parse(`${diaDaDataHora(dataHora)}T00:00:00Z`);
  const hoje = Date.parse(`${hojeDasRondas()}T00:00:00Z`);
  return Math.max(0, Math.round((hoje - dia) / 86_400_000));
}

function haQuantoTempo(dataHora: string): string {
  const dias = diasDesde(dataHora);
  if (dias === 0) return "hoje";
  if (dias === 1) return "ontem";
  return `há ${dias} dias`;
}

function plural(quantidade: number, singular: string, plural: string): string {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}

// "2 ocorrências abertas · a mais antiga há 6 dias".
function idadeDasOcorrencias(quantidade: number, abertaEm: string): string {
  if (quantidade === 1) return haQuantoTempo(abertaEm);
  const dias = diasDesde(abertaEm);
  if (dias === 0) return "todas de hoje";
  if (dias === 1) return "a mais antiga é de ontem";
  return `a mais antiga há ${dias} dias`;
}

// "Pia entupida." vira "Pia entupida", para o " · há 3 dias" vir logo depois.
function semPontoFinal(texto: string): string {
  return texto.trim().replace(/[.;]+$/, "");
}

/**
 * O que a sala ativa tem pendente, na ordem de prioridade (STC-1276). Sem
 * `pendencias` na resposta, só a situação da sala.
 */
export function pendenciasDaSala(sala: Sala): Pendencia[] {
  if (!sala.ativa) return [];
  const lista: Pendencia[] = [];
  const pendencias = sala.pendencias;
  const desde = sala.ultima_inspecao ? dataCurta(sala.ultima_inspecao.fim) : null;

  if (pendencias) {
    const { ocorrencias_abertas: abertas, ocorrencia_mais_antiga: antiga } = pendencias;
    if (abertas > 0) {
      const resumo = plural(abertas, "ocorrência aberta", "ocorrências abertas");
      lista.push({
        tipo: "ocorrencia",
        texto: antiga ? `${resumo} · ${idadeDasOcorrencias(abertas, antiga.aberta_em)}` : resumo,
        quantidade: abertas,
        detalhe: antiga
          ? `${semPontoFinal(antiga.descricao)} · ${haQuantoTempo(antiga.aberta_em)}`
          : undefined,
      });
    }
    if (pendencias.nao_conformes > 0) {
      lista.push({
        tipo: "nao_conforme",
        texto: [
          plural(pendencias.nao_conformes, "item não conforme", "itens não conformes"),
          desde,
        ]
          .filter(Boolean)
          .join(" · "),
        quantidade: pendencias.nao_conformes,
        detalhe: pendencias.primeiro_nao_conforme ?? undefined,
      });
    }
    if (pendencias.duracao_suspeita) {
      const { minutos, responsavel, fim } = pendencias.duracao_suspeita;
      lista.push({
        tipo: "duracao_suspeita",
        texto: [`Inspeção de ${Math.max(1, minutos)} min`, responsavel, dataCurta(fim)]
          .filter(Boolean)
          .join(" · "),
        quantidade: 1,
      });
    }
  } else if (sala.situacao === "ocorrencia_aberta") {
    lista.push({ tipo: "ocorrencia", texto: "1 ocorrência aberta", quantidade: 1 });
  } else if (sala.situacao === "nao_conforme") {
    lista.push({ tipo: "nao_conforme", texto: "Não conforme na última inspeção", quantidade: 1 });
  }
  if (sala.situacao === "sem_inspecao") {
    lista.push({
      tipo: "sem_inspecao",
      texto: desde ? `Sem inspeção desde ${desde}` : "Nunca inspecionada",
      quantidade: 1,
    });
  }
  return lista;
}

const RESTO: Record<TipoDePendencia, (quantidade: number) => string> = {
  ocorrencia: (n) => `+${plural(n, "ocorrência", "ocorrências")}`,
  nao_conforme: (n) => `+${plural(n, "não conforme", "não conformes")}`,
  duracao_suspeita: () => "+duração suspeita",
  sem_inspecao: () => "+sem inspeção",
};

/** O que a sala tem além da primeira pendência: "+1 não conforme · +duração suspeita". */
function textoDoResto(pendencias: Pendencia[]): string | null {
  const outras = pendencias.slice(1);
  if (outras.length === 0) return null;
  return outras.map((pendencia) => RESTO[pendencia.tipo](pendencia.quantidade)).join(" · ");
}

function textoEmDia(sala: Sala): string {
  if (!sala.ativa) return "Desativada";
  return sala.ultima_inspecao
    ? `Conforme · inspecionada ${dataCurta(sala.ultima_inspecao.fim)}`
    : "Conforme";
}

function CartaoDaSala({ sala, onAbrir }: { sala: Sala; onAbrir: () => void }) {
  const pendencias = pendenciasDaSala(sala);
  const primeira = pendencias[0];
  const resto = primeira ? textoDoResto(pendencias) : null;
  return (
    <li>
      <button
        type="button"
        onClick={onAbrir}
        className="flex w-full flex-col gap-0.5 rounded-lg border border-border bg-card px-3 py-2.5 text-left focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
      >
        <span
          className={cn("text-[14.5px] font-semibold break-words", !sala.ativa && "text-muted-foreground")}
        >
          {sala.nome}
        </span>
        {primeira ? (
          <span className="flex items-baseline gap-1.5 text-[12.5px] break-words text-foreground/80">
            <span
              aria-hidden
              className={cn("size-2 shrink-0 translate-y-[-1px] rounded-full", PONTO[primeira.tipo])}
            />
            <span>
              {primeira.texto}
              {resto && <span className="text-muted-foreground"> · {resto}</span>}
            </span>
          </span>
        ) : (
          <span className="text-[12.5px] break-words text-muted-foreground">{textoEmDia(sala)}</span>
        )}
      </button>
    </li>
  );
}

function GrupoRecolhido({
  titulo,
  salas,
  onAbrir,
}: {
  titulo: string;
  salas: Sala[];
  onAbrir: (sala: Sala) => void;
}) {
  const [aberto, setAberto] = useState(false);
  if (salas.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto((atual) => !atual)}
        className="flex w-fit items-center gap-1 rounded text-[12.5px] text-muted-foreground focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
      >
        <span className="font-semibold text-foreground">
          {titulo} · {salas.length}
        </span>
        <span className="font-semibold text-secondary">· {aberto ? "Esconder" : "Ver"}</span>
      </button>
      {aberto && (
        <ul className="flex flex-col gap-2">
          {salas.map((sala) => (
            <CartaoDaSala key={sala.id} sala={sala} onAbrir={() => onAbrir(sala)} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Um bloco da folha, com o título que diz o que ele é. */
function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-[12px] font-semibold text-muted-foreground">{titulo}</h3>
      {children}
    </section>
  );
}

/** Uma linha que abre outra tela: o texto, um detalhe embaixo e a seta. */
function LinhaQueAbre({
  href,
  texto,
  detalhe,
}: {
  href: string;
  texto: string;
  detalhe?: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-3 rounded focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
    >
      <span className="flex min-w-0 flex-col">
        <span className="text-[14px] break-words">{texto}</span>
        {detalhe && <span className="text-[12px] text-muted-foreground">{detalhe}</span>}
      </span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

const TITULO_DA_PENDENCIA: Record<TipoDePendencia, string> = {
  ocorrencia: "Ocorrência aberta",
  nao_conforme: "Não conforme",
  duracao_suspeita: "Duração suspeita",
  sem_inspecao: "Sem inspeção recente",
};

/**
 * A sala tocada (STC-1276), só leitura. Responde se a sala tem algum
 * problema agora: primeiro o que está pendente ("Nada pendente" quando não
 * há), depois a última inspeção e os equipamentos. Cada bloco tem um título
 * que diz o que é. Editar fica na outra folha.
 */
function FolhaDaSala({
  sala,
  podeEditar,
  onFechar,
  onEditar,
}: {
  sala: Sala | null;
  podeEditar: boolean;
  onFechar: () => void;
  onEditar: (sala: Sala) => void;
}) {
  return (
    <Sheet open={sala !== null} onOpenChange={(aberta) => !aberta && onFechar()}>
      <SheetContent>
        {sala && <ConteudoDaFolha sala={sala} podeEditar={podeEditar} onEditar={onEditar} />}
      </SheetContent>
    </Sheet>
  );
}

function ConteudoDaFolha({
  sala,
  podeEditar,
  onEditar,
}: {
  sala: Sala;
  podeEditar: boolean;
  onEditar: (sala: Sala) => void;
}) {
  const ultima = sala.ultima_inspecao;
  const {
    inspecao,
    mensagemErro: erroDaInspecao,
    recarregar: recarregarInspecao,
  } = useInspecao(ultima?.id ?? null);
  const {
    equipamentos,
    mensagemErro: erroDosEquipamentos,
    recarregar: recarregarEquipamentos,
  } = useEquipamentosDaSala(sala.id);
  const ativos = (equipamentos ?? []).filter((equipamento) => equipamento.ativo);
  const nomeDoEquipamento = new Map(
    ativos.map((equipamento) => [equipamento.id, equipamento.tipo_equipamento_nome]),
  );
  const comNaoConforme = new Set(
    (inspecao?.equipamentos ?? [])
      .filter((equipamento) => equipamento.itens.some((item) => item.resultado === "nao_conforme"))
      .map((equipamento) => equipamento.id),
  );
  const naoConformes = comNaoConforme.size;
  const pendencias = pendenciasDaSala(sala);
  // A inspeção traz todas as ocorrências abertas da sala; sem ela (ou antes
  // de ela chegar), o resumo da lista. O não conforme fica na linha da
  // última inspeção.
  const ocorrencias = inspecao?.ocorrencias_abertas ?? [];
  const outras = pendencias.filter(
    (pendencia) =>
      pendencia.tipo === "duracao_suspeita" ||
      pendencia.tipo === "sem_inspecao" ||
      (pendencia.tipo === "ocorrencia" && ocorrencias.length === 0),
  );

  return (
    <div className="scrollbar-discreta flex flex-col gap-5 overflow-y-auto px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
      <div className="flex flex-col gap-0.5 pr-8">
        <SheetTitle className="text-[17px] font-semibold">{sala.nome}</SheetTitle>
        <SheetDescription className="text-[12.5px]">
          {sala.tipo_sala_nome}
          {!sala.ativa && " · desativada"}
        </SheetDescription>
      </div>

      {sala.ativa && pendencias.length === 0 && (
        <p className="text-[14px] font-medium">Nada pendente</p>
      )}

      {ocorrencias.length > 0 && (
        <Bloco
          titulo={`${ocorrencias.length} ${ocorrencias.length === 1 ? "ocorrência aberta" : "ocorrências abertas"}`}
        >
          <div className="flex flex-col gap-3">
            {ocorrencias.map((ocorrencia) => (
              <LinhaQueAbre
                key={ocorrencia.id}
                href={rotaDaOcorrencia(ocorrencia.id)}
                texto={semPontoFinal(ocorrencia.descricao)}
                detalhe={[
                  ocorrencia.equipamento !== null
                    ? nomeDoEquipamento.get(ocorrencia.equipamento)
                    : null,
                  `registrada em ${dataCurta(ocorrencia.aberta_em)} (${haQuantoTempo(ocorrencia.aberta_em)})`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ))}
          </div>
        </Bloco>
      )}

      {outras.map((pendencia) => {
        const titulo =
          pendencia.tipo === "ocorrencia"
            ? plural(pendencia.quantidade, "ocorrência aberta", "ocorrências abertas")
            : TITULO_DA_PENDENCIA[pendencia.tipo];
        const corpo = pendencia.detalhe ?? pendencia.texto;
        return (
          <Bloco key={pendencia.tipo} titulo={titulo}>
            {corpo !== titulo && <p className="text-[14px] break-words">{corpo}</p>}
          </Bloco>
        );
      })}

      {ultima && erroDaInspecao && !inspecao && (
        <p className="text-[13px] text-muted-foreground">
          Não foi possível carregar a última inspeção.{" "}
          <button
            type="button"
            onClick={recarregarInspecao}
            className="font-medium text-secondary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
          >
            Tentar novamente
          </button>
        </p>
      )}

      {ultima && (
        <Bloco titulo="Última inspeção">
          <LinhaQueAbre
            href={rotaDaInspecao(ultima.id)}
            texto={[
              `${dataCurta(ultima.fim)} às ${horaCurta(ultima.fim)}`,
              inspecao &&
                (naoConformes === 0
                  ? "tudo conforme"
                  : `${naoConformes} ${naoConformes === 1 ? "equipamento não conforme" : "equipamentos não conformes"}`),
            ]
              .filter(Boolean)
              .join(" · ")}
          />
        </Bloco>
      )}

      {!equipamentos && erroDosEquipamentos && (
        <Bloco titulo="Equipamentos">
          <p className="text-[14px]">
            Não foi possível carregar os equipamentos.{" "}
            <button
              type="button"
              onClick={recarregarEquipamentos}
              className="font-medium text-secondary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
            >
              Tentar novamente
            </button>
          </p>
        </Bloco>
      )}

      {!equipamentos && !erroDosEquipamentos && (
        <Bloco titulo="Equipamentos">
          <Skeleton aria-label="Carregando os equipamentos" className="h-5 w-48" />
        </Bloco>
      )}

      {equipamentos && (
        <Bloco titulo={`Equipamentos (${ativos.length})`}>
          <p className="text-[14px] break-words">
            {ativos.length === 0
              ? "Nenhum cadastrado"
              : ativos.map((equipamento, indice) => (
                  <span key={equipamento.id}>
                    {indice > 0 && ", "}
                    {equipamento.tipo_equipamento_nome}
                    {comNaoConforme.has(equipamento.id) && (
                      <span className="text-muted-foreground"> (não conforme)</span>
                    )}
                  </span>
                ))}
          </p>
        </Bloco>
      )}

      {podeEditar && sala.ativa && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={() => onEditar(sala)}
        >
          <Pencil aria-hidden className="size-3.5" />
          Editar sala
        </Button>
      )}
    </div>
  );
}

/**
 * Editar a sala no celular: nome e tipo (a janela de hoje) e os equipamentos
 * (incluir, tirar, ordem), o que no computador fica na sala aberta.
 */
function FolhaDeEdicao({
  sala,
  podeGerir,
  onFechar,
  onNomeETipo,
}: {
  sala: Sala | null;
  podeGerir: boolean;
  onFechar: () => void;
  onNomeETipo: (sala: Sala) => void;
}) {
  return (
    <Sheet open={sala !== null} onOpenChange={(aberta) => !aberta && onFechar()}>
      <SheetContent>
        {sala && (
          <div className="scrollbar-discreta flex flex-col gap-4 overflow-y-auto px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
            <div className="flex flex-col gap-0.5 pr-8">
              <SheetTitle className="text-[17px] font-semibold">Editar {sala.nome}</SheetTitle>
              <SheetDescription className="text-[12.5px]">{sala.tipo_sala_nome}</SheetDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-fit"
              onClick={() => onNomeETipo(sala)}
            >
              <Pencil aria-hidden className="size-3.5" />
              Nome e tipo
            </Button>
            <EquipamentosDaSala sala={sala} podeGerir={podeGerir} />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/**
 * A aba Salas e equipamentos no celular (STC-1276): sem a planta, uma lista
 * com as salas que pedem algo primeiro e, em cada uma, o que está pendente.
 * Fichas filtram por pendência; "Em dia" e as desativadas ficam recolhidas.
 * Tocar abre a folha da sala. Arrastar a ordem e as etiquetas ficam no
 * computador.
 */
export function SalasNoCelular({ unidade }: { unidade: UnidadeManutencaoDetalhe }) {
  const { salas, mensagemErro, recarregar, criar, atualizar } = useSalasManutencao(unidade.id);
  const [busca, setBusca] = useState("");
  const [ficha, setFicha] = useState<TipoDePendencia | null>(null);
  // Pelo id: a folha mostra a sala da lista atual, que muda ao salvar.
  const [abertaId, setAbertaId] = useState<number | null>(null);
  const aberta = salas?.find((sala) => sala.id === abertaId) ?? null;
  const setAberta = (sala: Sala | null) => setAbertaId(sala?.id ?? null);
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const editando = salas?.find((sala) => sala.id === editandoId) ?? null;
  const [janela, setJanela] = useState<{ aberta: boolean; sala?: Sala }>({ aberta: false });
  const podeGerir = unidade.pode_gerir && unidade.ativa;
  const podeCuidar = unidade.pode_cuidar_da_planta && unidade.ativa;
  const termo = normalizarBusca(busca.trim());

  const comPendencias = useMemo(
    () =>
      naOrdemDoRoteiro(salas ?? [], (sala) => sala.ativa).map((sala) => ({
        sala,
        pendencias: pendenciasDaSala(sala),
      })),
    [salas],
  );

  const fichas = FICHAS.filter((opcao) => opcao.tipo !== "duracao_suspeita" || unidade.pode_gerir).map(
    (opcao) => ({
      ...opcao,
      quantidade: comPendencias.filter(({ pendencias }) =>
        pendencias.some((pendencia) => pendencia.tipo === opcao.tipo),
      ).length,
    }),
  );

  const filtradas = comPendencias.filter(
    ({ sala, pendencias }) =>
      (!termo || normalizarBusca(sala.nome).includes(termo)) &&
      (!ficha || pendencias.some((pendencia) => pendencia.tipo === ficha)),
  );
  // Pela pendência mais séria; entre as ocorrências, a mais antiga primeiro.
  const pedemAlgo = filtradas
    .filter(({ pendencias }) => pendencias.length > 0)
    .toSorted((a, b) => {
      const porTipo = ORDEM.indexOf(a.pendencias[0].tipo) - ORDEM.indexOf(b.pendencias[0].tipo);
      if (porTipo !== 0 || a.pendencias[0].tipo !== "ocorrencia") return porTipo;
      // Sem a data da mais antiga, vai para o fim das ocorrências.
      const aberturaA = a.sala.pendencias?.ocorrencia_mais_antiga?.aberta_em;
      const aberturaB = b.sala.pendencias?.ocorrencia_mais_antiga?.aberta_em;
      if (!aberturaA || !aberturaB) return (aberturaA ? 0 : 1) - (aberturaB ? 0 : 1);
      return aberturaA.localeCompare(aberturaB);
    })
    .map(({ sala }) => sala);
  const emDia = filtradas
    .filter(({ sala, pendencias }) => sala.ativa && pendencias.length === 0)
    .map(({ sala }) => sala);
  const desativadas = filtradas.filter(({ sala }) => !sala.ativa).map(({ sala }) => sala);
  // Com busca, o que ela achou aparece inteiro, sem grupo recolhido.
  const tudoAberto = termo !== "";

  function abrirDaFolha(sala: Sala) {
    setAberta(null);
    setEditandoId(sala.id);
  }

  return (
    <div className="flex flex-col gap-3">
      {unidade.pode_gerir && !unidade.ativa && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-[12.5px] text-muted-foreground">
          Unidade desativada: as salas ficam só para consulta.
        </p>
      )}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={busca}
            onChange={(evento) => setBusca(evento.target.value)}
            placeholder={salas ? `Buscar sala · ${salas.length} ${salas.length === 1 ? "sala" : "salas"}` : "Buscar sala"}
            aria-label="Buscar sala pelo nome"
            className="h-9 pl-8 text-[13px]"
          />
        </div>
        {podeCuidar && (
          <Button
            type="button"
            className="h-9 shrink-0 gap-1 px-3 text-[13px]"
            onClick={() => setJanela({ aberta: true })}
          >
            <Plus aria-hidden className="size-4" />
            Nova sala
          </Button>
        )}
      </div>

      {salas && salas.length > 0 && (
        <div role="group" aria-label="Pendência" className="flex flex-wrap gap-1.5">
          {fichas.map((opcao) => {
            const ligada = ficha === opcao.tipo;
            return (
              <button
                key={opcao.tipo}
                type="button"
                aria-pressed={ligada}
                onClick={() => setFicha(ligada ? null : opcao.tipo)}
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-full border border-input bg-card px-3 text-[12.5px] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  ligada && "border-primary bg-primary text-primary-foreground",
                )}
              >
                {opcao.rotulo}
                <span className={cn("font-semibold tabular-nums", !ligada && "text-muted-foreground")}>
                  {opcao.quantidade}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {mensagemErro && !salas ? (
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-destructive">
          Não foi possível carregar as salas: {mensagemErro}
          <Button type="button" variant="outline" size="sm" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      ) : !salas ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }, (_, indice) => (
            <Skeleton key={indice} className="h-14 w-full rounded-lg" />
          ))}
        </div>
      ) : salas.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center text-muted-foreground">
          <DoorOpen aria-hidden className="size-8" />
          <span className="text-sm font-medium">Nenhuma sala cadastrada</span>
        </div>
      ) : filtradas.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-muted-foreground">
          {termo ? `Nenhuma sala com "${busca.trim()}".` : "Nenhuma sala com essa pendência."}
        </p>
      ) : (
        <>
          {pedemAlgo.length > 0 && (
            <ul className="flex flex-col gap-2">
              {pedemAlgo.map((sala) => (
                <CartaoDaSala key={sala.id} sala={sala} onAbrir={() => setAberta(sala)} />
              ))}
            </ul>
          )}
          {tudoAberto ? (
            <ul className="flex flex-col gap-2">
              {[...emDia, ...desativadas].map((sala) => (
                <CartaoDaSala key={sala.id} sala={sala} onAbrir={() => setAberta(sala)} />
              ))}
            </ul>
          ) : (
            <>
              <GrupoRecolhido titulo="Em dia" salas={emDia} onAbrir={setAberta} />
              <GrupoRecolhido titulo="Desativadas" salas={desativadas} onAbrir={setAberta} />
            </>
          )}
        </>
      )}

      <FolhaDaSala
        sala={aberta}
        podeEditar={podeCuidar}
        onFechar={() => setAberta(null)}
        onEditar={abrirDaFolha}
      />
      <FolhaDeEdicao
        sala={editando}
        podeGerir={podeGerir}
        onFechar={() => setEditandoId(null)}
        onNomeETipo={(sala) => setJanela({ aberta: true, sala })}
      />
      <ModalSala
        aberto={janela.aberta}
        unidade={unidade.id}
        sala={janela.sala}
        onCriar={criar}
        onAtualizar={atualizar}
        onFechar={() => setJanela((atual) => ({ ...atual, aberta: false }))}
      />
    </div>
  );
}
