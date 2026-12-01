"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type {
  EscolhaDoNome,
  NomeLido,
  PlantaUnidade,
  RotuloNaPlanta,
  Sala,
  SalasLidas,
  TipoSala,
} from "@/types/gestaoManutencao";

const IGNORAR = "ignorar";
// O mouse parado este tempo numa linha liga o destaque: passando por várias
// linhas (ou com a lista rolando sob ele), a prévia não anima a cada uma.
const PAUSA_DO_MOUSE_MS = 120;
// Depois do último movimento da rolagem, a lista ainda é tida como rolando.
const FIM_DA_ROLAGEM_MS = 150;
// Zoom da prévia no nome em destaque: o nome da sala numa planta inteira
// fica com poucos pixels na tela.
const ZOOM_NO_NOME = 4;

type Escolha = {
  acao: "ligar" | "criar" | "ignorar";
  sala: number | null;
  tipo: number | null;
  nome: string;
};

function chave(nome: NomeLido): string {
  return nome.linhas.join("-");
}

/** As escolhas de partida: o nome ligado fica com a sala sugerida; o nome
 * novo fica de fora, a não ser na unidade ainda sem salas, em que a planta
 * é o cadastro (o primeiro envio do Centro). */
function escolhasIniciais(lidas: SalasLidas): Record<string, Escolha> {
  const semSalas = lidas.ligadas.length === 0 && lidas.sem_nome.length === 0;
  return Object.fromEntries([
    ...lidas.ligadas.map((nome) => [
      chave(nome),
      { acao: "ligar", sala: nome.sala.id, tipo: null, nome: nome.texto },
    ]),
    ...lidas.novas.map((nome) => [
      chave(nome),
      {
        acao: semSalas && !nome.mesmo_nome_de ? "criar" : "ignorar",
        sala: null,
        tipo: null,
        nome: nome.texto,
      },
    ]),
  ]);
}

/** O que impede salvar: a mesma sala em dois nomes, sala nova sem tipo ou sem nome. */
export function problemasDasEscolhas(
  escolhas: Record<string, Escolha>,
  salas: Pick<Sala, "id" | "nome">[],
): string[] {
  const problemas: string[] = [];
  const contagem = new Map<number, number>();
  for (const escolha of Object.values(escolhas)) {
    if (escolha.acao === "ligar" && escolha.sala !== null) {
      contagem.set(escolha.sala, (contagem.get(escolha.sala) ?? 0) + 1);
    }
  }
  for (const [sala, vezes] of contagem) {
    if (vezes > 1) {
      const nome = salas.find((item) => item.id === sala)?.nome ?? "escolhida";
      problemas.push(`A sala ${nome} está ligada a ${vezes} nomes da planta.`);
    }
  }
  const novas = Object.values(escolhas).filter((escolha) => escolha.acao === "criar");
  const semTipo = novas.filter((escolha) => escolha.tipo === null).length;
  if (semTipo > 0) {
    problemas.push(
      semTipo === 1 ? "Escolha o tipo da sala nova." : `Escolha o tipo das ${semTipo} salas novas.`,
    );
  }
  if (novas.some((escolha) => escolha.nome.trim() === "")) {
    problemas.push("Toda sala nova precisa de um nome.");
  }
  return problemas;
}

function paraEnviar(
  lidas: SalasLidas,
  escolhas: Record<string, Escolha>,
): EscolhaDoNome[] {
  return [...lidas.ligadas, ...lidas.novas].flatMap((nome): EscolhaDoNome[] => {
    const escolha = escolhas[chave(nome)];
    if (escolha.acao === "ligar" && escolha.sala !== null) {
      return [{ linhas: nome.linhas, acao: "ligar", sala: escolha.sala }];
    }
    if (escolha.acao === "criar" && escolha.tipo !== null) {
      return [
        { linhas: nome.linhas, acao: "criar", tipo_sala: escolha.tipo, nome: escolha.nome.trim() },
      ];
    }
    return [];
  });
}

/**
 * Conferência das salas lidas da planta pelo nome (STC-1138), logo depois
 * do envio: o nome ligado a uma sala (dá para trocar a sala ou ignorar), o
 * nome novo (vira sala nova com o tipo, ou fica de fora) e as salas que não
 * apareceram, para marcar à mão. Passar pelo nome mostra onde ele está.
 */
export function ConferenciaDasSalas({
  planta,
  lidas,
  salas,
  tiposSala,
  tipos,
  salvando,
  erro,
  onSalvar,
  onCancelar,
}: {
  planta: PlantaUnidade;
  lidas: SalasLidas;
  /** As salas ativas da unidade, para trocar a sala de um nome. */
  salas: Pick<Sala, "id" | "nome">[];
  tiposSala: Pick<TipoSala, "id" | "nome">[];
  /** A lista de tipos de sala ainda chegando, ou com falha: as salas novas dependem dela. */
  tipos: { carregando: boolean; erro: string | null; recarregar: () => void };
  salvando: boolean;
  erro: string | null;
  onSalvar: (escolhas: EscolhaDoNome[]) => void;
  onCancelar: () => void;
}) {
  const [escolhas, setEscolhas] = useState(() => escolhasIniciais(lidas));
  const [destaque, setDestaque] = useState<string | null>(null);
  const problemas = problemasDasEscolhas(escolhas, salas);
  const aSalvar = paraEnviar(lidas, escolhas);
  // Toda sala escolhida, mesmo a nova ainda sem tipo: o botão diz o que vai
  // ser salvo quando os problemas forem resolvidos.
  const escolhidas = Object.values(escolhas).filter((escolha) => escolha.acao !== "ignorar").length;
  const novasMarcadas = lidas.novas.filter((nome) => escolhas[chave(nome)].acao === "criar");
  // As salas da página mais as sugeridas: a lista da página pode ainda não
  // ter chegado ou estar desatualizada, e a sugerida some do seletor.
  const salasEmOrdem = [
    ...new Map(
      [...salas, ...lidas.ligadas.map((nome) => nome.sala)].map((sala) => [
        sala.id,
        { id: sala.id, nome: sala.nome },
      ]),
    ).values(),
  ].toSorted((a, b) => a.nome.localeCompare(b.nome));
  const todos = [...lidas.ligadas, ...lidas.novas];
  const emDestaque = todos.find((nome) => chave(nome) === destaque) ?? null;

  function mudar(nome: NomeLido, parcial: Partial<Escolha>) {
    setEscolhas((atual) => ({ ...atual, [chave(nome)]: { ...atual[chave(nome)], ...parcial } }));
  }

  function tipoParaAsMarcadas(tipo: number) {
    setEscolhas((atual) => {
      const nova = { ...atual };
      for (const nome of novasMarcadas) nova[chave(nome)] = { ...nova[chave(nome)], tipo };
      return nova;
    });
  }

  function marcarTodasAsNovas(criar: boolean) {
    setEscolhas((atual) => {
      const nova = { ...atual };
      for (const nome of lidas.novas) {
        nova[chave(nome)] = { ...nova[chave(nome)], acao: criar ? "criar" : "ignorar" };
      }
      return nova;
    });
  }

  // O mouse só muda o destaque parado numa linha e com a lista parada; o
  // foco do teclado muda na hora.
  const espera = useRef<number | null>(null);
  const fimDaRolagem = useRef<number | null>(null);
  const rolandoAte = useRef(0);
  useEffect(
    () => () => {
      if (espera.current !== null) window.clearTimeout(espera.current);
      if (fimDaRolagem.current !== null) window.clearTimeout(fimDaRolagem.current);
    },
    [],
  );
  function destacarDepois(valor: string | null) {
    if (espera.current !== null) window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => {
      espera.current = null;
      if (Date.now() < rolandoAte.current) return;
      setDestaque(valor);
    }, PAUSA_DO_MOUSE_MS);
  }
  // Onde o mouse está sobre a lista: quando a rolagem para, a linha que
  // ficou sob ele entra em destaque (o navegador não avisa sem o mouse andar).
  const mouse = useRef<{ x: number; y: number } | null>(null);
  function aoRolarALista() {
    // Rolando, a prévia volta à planta inteira: não fica presa num nome que
    // já saiu da vista.
    if (Date.now() >= rolandoAte.current) setDestaque(null);
    rolandoAte.current = Date.now() + FIM_DA_ROLAGEM_MS;
    if (espera.current !== null) window.clearTimeout(espera.current);
    espera.current = null;
    if (fimDaRolagem.current !== null) window.clearTimeout(fimDaRolagem.current);
    fimDaRolagem.current = window.setTimeout(() => {
      fimDaRolagem.current = null;
      setDestaque(linhaSobOMouse());
    }, FIM_DA_ROLAGEM_MS);
  }
  function linhaSobOMouse(): string | null {
    if (!mouse.current || typeof document.elementFromPoint !== "function") return null;
    const alvo = document.elementFromPoint(mouse.current.x, mouse.current.y);
    return alvo?.closest<HTMLElement>("[data-nome-lido]")?.dataset.nomeLido ?? null;
  }

  // Passar o mouse ou o foco no nome da lista põe ele em destaque na prévia.
  const destacar = (nome: NomeLido) => ({
    "data-nome-lido": chave(nome),
    onMouseEnter: () => destacarDepois(chave(nome)),
    onMouseLeave: () => destacarDepois(null),
    onFocusCapture: () => setDestaque(chave(nome)),
    // O foco saiu da linha (Tab adiante): a prévia volta à planta inteira.
    onBlurCapture: (evento: React.FocusEvent<HTMLLIElement>) => {
      if (!evento.currentTarget.contains(evento.relatedTarget as Node | null)) setDestaque(null);
    },
  });

  return (
    <div className="flex min-h-0 flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Conferir as salas da planta {planta.nome}</DialogTitle>
        <DialogDescription>
          {lidas.ligadas.length} {lidas.ligadas.length === 1 ? "nome ligado" : "nomes ligados"} a
          salas cadastradas e {lidas.novas.length}{" "}
          {lidas.novas.length === 1 ? "nome novo" : "nomes novos"}. Passe o mouse num nome para ver
          onde ele está na planta.
        </DialogDescription>
      </DialogHeader>

      <div className="grid min-h-0 gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <PreviaDosNomes
          planta={planta}
          lidas={lidas}
          escolhas={escolhas}
          destaque={emDestaque?.rotulo ?? null}
          chaveEmDestaque={destaque}
        />

        <div
          className="flex max-h-[60vh] min-h-0 flex-col gap-5 overflow-y-auto pr-1"
          onScroll={aoRolarALista}
          onMouseMove={(evento) => {
            mouse.current = { x: evento.clientX, y: evento.clientY };
          }}
          onMouseLeave={() => {
            mouse.current = null;
          }}
        >
          <section aria-labelledby="conferencia-ligadas" className="flex flex-col gap-2">
            <h3 id="conferencia-ligadas" className="text-[13px] font-semibold">
              Nomes ligados a salas ({lidas.ligadas.length})
            </h3>
            {lidas.ligadas.length === 0 ? (
              <p className="text-[12.5px] text-muted-foreground">
                Nenhum nome da planta bate com as salas cadastradas.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {lidas.ligadas.map((nome) => {
                  const escolha = escolhas[chave(nome)];
                  return (
                    <li
                      key={chave(nome)}
                      {...destacar(nome)}
                      className={cn(
                        "flex items-center gap-2 rounded-md border border-border px-2.5 py-1.5",
                        destaque === chave(nome) && "border-secondary bg-secondary/5",
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate text-[13px]" title={nome.texto}>
                        {nome.texto}
                      </span>
                      <Select
                        value={escolha.acao === "ligar" ? String(escolha.sala) : IGNORAR}
                        onValueChange={(valor) =>
                          mudar(
                            nome,
                            valor === IGNORAR
                              ? { acao: "ignorar" }
                              : { acao: "ligar", sala: Number(valor) },
                          )
                        }
                      >
                        <SelectTrigger
                          className="h-8 w-48 shrink-0"
                          aria-label={`Sala do nome ${nome.texto}`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {salasEmOrdem.map((sala) => (
                            <SelectItem key={sala.id} value={String(sala.id)}>
                              {sala.nome}
                            </SelectItem>
                          ))}
                          <SelectItem value={IGNORAR}>Ignorar este nome</SelectItem>
                        </SelectContent>
                      </Select>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="conferencia-novas" className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id="conferencia-novas" className="text-[13px] font-semibold">
                Nomes novos ({lidas.novas.length})
              </h3>
              {lidas.novas.length > 1 && (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-[12.5px]"
                    onClick={() => marcarTodasAsNovas(novasMarcadas.length < lidas.novas.length)}
                  >
                    {novasMarcadas.length < lidas.novas.length ? "Criar todas" : "Não criar nenhuma"}
                  </Button>
                  {novasMarcadas.length > 1 && (
                    <Select value="" onValueChange={(valor) => tipoParaAsMarcadas(Number(valor))}>
                      <SelectTrigger
                        className="h-7 w-48 text-[12.5px]"
                        aria-label="Tipo para todas as salas novas"
                      >
                        <SelectValue placeholder="Tipo para todas" />
                      </SelectTrigger>
                      <SelectContent>
                        {tiposSala.map((tipo) => (
                          <SelectItem key={tipo.id} value={String(tipo.id)}>
                            {tipo.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              )}
            </div>
            {lidas.novas.length > 0 && tipos.carregando && (
              <p className="text-[12.5px] text-muted-foreground" aria-live="polite">
                Carregando os tipos de sala…
              </p>
            )}
            {lidas.novas.length > 0 && tipos.erro && (
              <div
                role="alert"
                className="flex items-center justify-between gap-2 text-[12.5px] text-destructive"
              >
                <span>Não foi possível carregar os tipos de sala: {tipos.erro}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 shrink-0"
                  onClick={tipos.recarregar}
                >
                  Tentar de novo
                </Button>
              </div>
            )}
            {lidas.novas.length === 0 ? (
              <p className="text-[12.5px] text-muted-foreground">
                Todos os nomes da planta já são salas cadastradas.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {lidas.novas.map((nome) => {
                  const escolha = escolhas[chave(nome)];
                  const criar = escolha.acao === "criar";
                  const id = `conferencia-nova-${chave(nome)}`;
                  return (
                    <li
                      key={chave(nome)}
                      {...destacar(nome)}
                      className={cn(
                        "flex flex-col gap-1.5 rounded-md border border-border px-2.5 py-1.5",
                        destaque === chave(nome) && "border-secondary bg-secondary/5",
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id={id}
                          checked={criar}
                          onCheckedChange={(marcado) =>
                            mudar(nome, { acao: marcado === true ? "criar" : "ignorar" })
                          }
                          aria-label={`Criar a sala ${nome.texto}`}
                        />
                        <label
                          htmlFor={id}
                          className="min-w-0 flex-1 truncate text-[13px]"
                          title={nome.texto}
                        >
                          {nome.texto}
                        </label>
                      </div>
                      {nome.mesmo_nome_de && (
                        <p className="pl-6 text-[12px] text-muted-foreground">
                          Mesmo nome da sala {nome.mesmo_nome_de.nome}, já ligada a outro ponto da
                          planta.
                        </p>
                      )}
                      {criar && (
                        <div className="flex gap-2 pl-6">
                          <Input
                            value={escolha.nome}
                            maxLength={120}
                            onChange={(evento) => mudar(nome, { nome: evento.target.value })}
                            aria-label={`Nome da sala nova ${nome.texto}`}
                            className="h-8 min-w-0 flex-1"
                          />
                          <Select
                            value={escolha.tipo === null ? "" : String(escolha.tipo)}
                            onValueChange={(valor) => mudar(nome, { tipo: Number(valor) })}
                          >
                            <SelectTrigger
                              className="h-8 w-40 shrink-0"
                              aria-label={`Tipo da sala nova ${nome.texto}`}
                            >
                              <SelectValue placeholder="Tipo da sala" />
                            </SelectTrigger>
                            <SelectContent>
                              {tiposSala.map((tipo) => (
                                <SelectItem key={tipo.id} value={String(tipo.id)}>
                                  {tipo.nome}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {lidas.sem_nome.length > 0 && (
            <section aria-labelledby="conferencia-sem-nome" className="flex flex-col gap-2">
              <h3 id="conferencia-sem-nome" className="text-[13px] font-semibold">
                Salas sem nome na planta ({lidas.sem_nome.length})
              </h3>
              <p className="text-[12.5px] text-muted-foreground">
                Estas salas não apareceram na planta. Marque à mão depois, no Editar planta.
              </p>
              <ul className="flex flex-col gap-1">
                {lidas.sem_nome.map((sala) => (
                  <li key={sala.id} className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="truncate">{sala.nome}</span>
                    {sala.marcada && (
                      <span className="shrink-0 text-[12px] text-muted-foreground">
                        Já marcada nesta planta
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {(problemas.length > 0 || erro) && (
        <div role="alert" className="flex flex-col gap-0.5 text-[12.5px] text-destructive">
          {problemas.map((problema) => (
            <p key={problema}>{problema}</p>
          ))}
          {erro && <p>{erro}</p>}
        </div>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancelar} disabled={salvando}>
          Cancelar envio
        </Button>
        <Button
          type="button"
          onClick={() => onSalvar(aSalvar)}
          disabled={salvando || problemas.length > 0}
        >
          {escolhidas === 0
            ? "Salvar sem marcar salas"
            : `Salvar ${escolhidas} ${escolhidas === 1 ? "sala" : "salas"}`}
        </Button>
      </DialogFooter>
    </div>
  );
}

/** A planta com cada nome lido marcado; o nome em destaque pisca, com zoom nele. */
function PreviaDosNomes({
  planta,
  lidas,
  escolhas,
  destaque,
  chaveEmDestaque,
}: {
  planta: PlantaUnidade;
  lidas: SalasLidas;
  escolhas: Record<string, Escolha>;
  destaque: RotuloNaPlanta | null;
  chaveEmDestaque: string | null;
}) {
  const transformacao = destaque
    ? {
        transformOrigin: `${destaque.x * 100}% ${destaque.y * 100}%`,
        transform: `translate(${(0.5 - destaque.x) * 100}%, ${(0.5 - destaque.y) * 100}%) scale(${ZOOM_NO_NOME})`,
      }
    : undefined;
  return (
    <div
      className="relative self-start overflow-hidden rounded-md border border-border bg-muted/40"
      style={{ aspectRatio: `${planta.largura} / ${planta.altura}` }}
      aria-hidden
    >
      <div
        data-testid="previa-da-planta"
        // Com "menos movimento" no sistema, o zoom vai direto e o nome não pisca.
        className="absolute inset-0 motion-safe:transition-transform motion-safe:duration-[180ms] motion-safe:ease-out"
        style={transformacao}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- planta no R2, endereço temporário */}
        <img
          src={planta.imagem}
          alt=""
          className="absolute inset-0 size-full bg-white object-contain"
        />
        {[...lidas.ligadas, ...lidas.novas].map((nome) => {
          const acao = escolhas[chave(nome)]?.acao;
          const emDestaque = chaveEmDestaque === chave(nome);
          return (
            <span
              key={chave(nome)}
              data-testid={`nome-na-previa-${chave(nome)}`}
              data-destaque={emDestaque || undefined}
              className={cn(
                "absolute rounded-[2px] ring-1",
                acao === "ligar" && "bg-emerald-500/25 ring-emerald-600",
                acao === "criar" && "bg-amber-400/30 ring-amber-600",
                acao === "ignorar" && "ring-slate-400/60",
                emDestaque && "z-10 bg-secondary/30 ring-2 ring-secondary motion-safe:animate-pulse",
              )}
              style={{
                left: `${(nome.rotulo.x - nome.rotulo.largura / 2) * 100}%`,
                top: `${(nome.rotulo.y - nome.rotulo.altura / 2) * 100}%`,
                width: `${nome.rotulo.largura * 100}%`,
                height: `${nome.rotulo.altura * 100}%`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}
