"use client";

import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ErroAoCarregar, MensagemErro } from "@/components/admin/gestao-rh/mensagens";
import { useParametrosManutencao } from "@/hooks/useGestaoManutencao";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { extrairMensagemErro } from "@/lib/erros";
import { errosDeCampo } from "@/lib/gestaoRH";
import { cn } from "@/lib/utils";
import type { ParametrosManutencao } from "@/types/gestaoManutencao";

type Chave =
  | "duracao_suspeita_ativa"
  | "foto_inicio_obrigatoria"
  | "fotos_so_camera"
  | "qr_para_finalizar"
  | "foto_conclusao_obrigatoria"
  | "validacao_conclusao";

interface Edicao extends Record<Chave, boolean> {
  /** Em minutos, como a SRS fala ("1 minuto por sala"); a API guarda segundos. */
  tempoMinimo: string;
}

const MINUTOS_MAXIMOS = 60;

function edicaoDe(parametros: ParametrosManutencao): Edicao {
  return {
    duracao_suspeita_ativa: parametros.duracao_suspeita_ativa ?? false,
    // Duas casas: 100 s vira 1.67 (e volta 100 s ao salvar), não uma dízima.
    tempoMinimo: String(Number(((parametros.tempo_minimo_sala_segundos ?? 60) / 60).toFixed(2))),
    foto_inicio_obrigatoria: parametros.foto_inicio_obrigatoria,
    fotos_so_camera: parametros.fotos_so_camera,
    qr_para_finalizar: parametros.qr_para_finalizar ?? false,
    foto_conclusao_obrigatoria: parametros.foto_conclusao_obrigatoria,
    validacao_conclusao: parametros.validacao_conclusao,
  };
}

type Erros = Partial<Record<"tempoMinimo", string>>;

function errosDe(edicao: Edicao): Erros {
  const erros: Erros = {};
  const minutos = Number(edicao.tempoMinimo.replace(",", "."));
  // Desligada a duração suspeita, o tempo fica desativado: não é conferido.
  if (edicao.duracao_suspeita_ativa) {
    if (edicao.tempoMinimo.trim() === "" || !(minutos > 0) || minutos > MINUTOS_MAXIMOS) {
      erros.tempoMinimo = `De 1 segundo a ${MINUTOS_MAXIMOS} minutos.`;
    } else if (Math.round(minutos * 60) < 1) {
      erros.tempoMinimo = "Pelo menos 1 segundo.";
    }
  }
  return erros;
}

/**
 * Só o que mudou, no formato da API. Com a duração suspeita desligada, o
 * tempo mínimo (desativado na tela) fica como estava.
 */
function mudancas(edicao: Edicao, base: ParametrosManutencao): Partial<ParametrosManutencao> {
  // O horizonte das rondas não está na tela (semanal de 18/11): nunca vai no
  // envio e fica como está no servidor.
  const novo: Omit<ParametrosManutencao, "horizonte_rondas_dias"> = {
    duracao_suspeita_ativa: edicao.duracao_suspeita_ativa,
    tempo_minimo_sala_segundos: edicao.duracao_suspeita_ativa
      ? Math.round(Number(edicao.tempoMinimo.replace(",", ".")) * 60)
      : base.tempo_minimo_sala_segundos,
    foto_inicio_obrigatoria: edicao.foto_inicio_obrigatoria,
    fotos_so_camera: edicao.fotos_so_camera,
    qr_para_finalizar: edicao.qr_para_finalizar,
    foto_conclusao_obrigatoria: edicao.foto_conclusao_obrigatoria,
    validacao_conclusao: edicao.validacao_conclusao,
  };
  // Campo que o servidor não mandou (a duração suspeita, para quem não gere
  // unidade) não vai no envio, mesmo que a tela mostre um valor padrão.
  return Object.fromEntries(
    Object.entries(novo).filter(([campo, valor]) => {
      const atual = base[campo as keyof ParametrosManutencao];
      return atual !== undefined && atual !== valor;
    }),
  );
}

function LinhaChave({
  rotulo,
  descricao,
  marcada,
  onMudar,
  alterada = false,
  children,
}: {
  rotulo: string;
  descricao: string;
  marcada: boolean;
  onMudar: (marcada: boolean) => void;
  /** No celular, a chave mudada e ainda não salva fica marcada (STC-1275). */
  alterada?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <li
      data-alterada={alterada || undefined}
      className={cn(
        "flex items-center gap-4 px-4 py-3",
        alterada && "rounded-md bg-secondary/10 ring-1 ring-secondary ring-inset",
      )}
    >
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="text-sm font-medium text-foreground">{rotulo}</p>
        <p className="text-xs text-muted-foreground">{descricao}</p>
        {children}
      </div>
      <Switch aria-label={rotulo} checked={marcada} onCheckedChange={onMudar} />
    </li>
  );
}

/**
 * Aba "Controles da ronda" dos Parâmetros de Manutenção (STC-1039, SRS
 * §3.1): os controles contra registro sem presença na sala e os parâmetros
 * da conclusão da ocorrência. O horizonte das rondas (até quantos dias à
 * frente elas são geradas) fica fixo no servidor, sem tela. Só o Admin da rede
 * altera; vale para todo o módulo. Mesmo desenho da Régua de férias: só
 * salva o que mudou, e uma edição em andamento não é trocada se a tela
 * recarregar.
 */
export function AbaControlesRonda() {
  const { parametros, isLoading, mensagemErro, recarregar, salvar } = useParametrosManutencao();
  const [base, setBase] = useState<ParametrosManutencao>();
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [erros, setErros] = useState<Erros>({});
  const [erroGeral, setErroGeral] = useState<string>();
  const [salvando, setSalvando] = useState(false);
  const idTempo = useId();
  // No celular (STC-1275): textos curtos, a chave mudada marcada e uma barra
  // fixa de salvar logo acima do menu, em vez dos botões no fim da página.
  const ehCelular = useMediaQuery("(max-width: 639px)");

  // Mudou é o que de fato iria no envio: ligar e desligar a duração
  // suspeita mexendo no tempo no meio não conta (o tempo desligado não vai).
  const mudou = !!base && !!edicao && Object.keys(mudancas(edicao, base)).length > 0;

  useEffect(() => {
    if (parametros && !mudou) {
      setBase(parametros);
      setEdicao(edicaoDe(parametros));
    }
  }, [parametros, mudou]);

  function alterar(mudanca: Partial<Edicao>) {
    setEdicao((atual) => (atual ? { ...atual, ...mudanca } : atual));
  }

  function partirDe(nova: ParametrosManutencao) {
    setBase(nova);
    setEdicao(edicaoDe(nova));
    setErros({});
    setErroGeral(undefined);
  }

  async function aoSalvar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!edicao || !base) return;
    setErroGeral(undefined);
    const invalidos = errosDe(edicao);
    setErros(invalidos);
    if (Object.keys(invalidos).length > 0) return;
    setSalvando(true);
    try {
      partirDe(await salvar(mudancas(edicao, base)));
      toast.success(
        ehCelular
          ? "Controles salvos. Valem para as próximas salas."
          : "Controles da ronda salvos. Valem para as salas iniciadas a partir de agora.",
      );
    } catch (falha) {
      const porCampo = errosDeCampo(falha);
      if (Object.keys(porCampo).length > 0) {
        setErros({ tempoMinimo: porCampo.tempo_minimo_sala_segundos });
        setErroGeral(
          Object.entries(porCampo)
            .filter(([campo]) => campo !== "tempo_minimo_sala_segundos")
            .map(([, texto]) => texto)
            .join(" ") || undefined,
        );
      } else {
        toast.error(extrairMensagemErro(falha));
      }
    } finally {
      setSalvando(false);
    }
  }

  // Erro só quando a busca falhou sem dado nenhum. Com os parâmetros já
  // chegando e o formulário ainda por montar, é carregamento, não erro.
  if (mensagemErro && !parametros && !edicao) {
    return <ErroAoCarregar mensagem={mensagemErro} aoTentarNovamente={recarregar} />;
  }
  if (isLoading || !edicao) return <Skeleton className="h-96 w-full" />;

  // A marcação e a contagem saem da mesma conta do envio: "1" e "1.0" no
  // tempo mínimo não contam como alteração.
  const campos = base ? Object.keys(mudancas(edicao, base)) : [];
  const alteracoes = campos.length;
  function alterada(...nomes: (keyof ParametrosManutencao)[]) {
    return ehCelular && nomes.some((nome) => campos.includes(nome));
  }

  return (
    <form onSubmit={(evento) => void aoSalvar(evento)} className="space-y-6" noValidate>
      {/* Como os Parâmetros da Gestão RH: a largura toda. No computador, os
          controles da ronda à esquerda; a conclusão à direita. */}
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <section aria-labelledby="titulo-controles" className="space-y-3">
          <div className="space-y-1">
            <h2 id="titulo-controles" className="text-base font-semibold text-foreground">
              {ehCelular ? "Na ronda" : "Controles da ronda"}
            </h2>
            {!ehCelular && (
              <p className="text-sm text-muted-foreground">
                Contra o registro de uma sala sem a pessoa ter passado por ela. Valem para as salas
                iniciadas depois de salvar; a inspeção já começada segue como começou.
              </p>
            )}
          </div>
          <ul className="divide-y divide-border rounded-md border border-border">
            {/* Quem não gere unidade não recebe a duração suspeita: a linha
                some, em vez de uma chave que não salvaria nada. */}
            {base?.duracao_suspeita_ativa !== undefined && (
              <LinhaChave
                rotulo="Sinalizar duração suspeita"
                descricao={
                  ehCelular
                    ? "Sala finalizada em menos tempo que o mínimo."
                    : "Marca a sala finalizada em menos tempo que o mínimo. A marca aparece só para quem gere a unidade."
                }
                alterada={alterada("duracao_suspeita_ativa", "tempo_minimo_sala_segundos")}
                marcada={edicao.duracao_suspeita_ativa}
                onMudar={(marcada) => alterar({ duracao_suspeita_ativa: marcada })}
              >
                <div className="flex flex-wrap items-center gap-2 pt-1.5">
                  <label htmlFor={idTempo} className="text-xs text-foreground">
                    Tempo mínimo por sala
                  </label>
                  <Input
                    id={idTempo}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={MINUTOS_MAXIMOS}
                    step="any"
                    className="h-8 w-20"
                    value={edicao.tempoMinimo}
                    aria-invalid={!!erros.tempoMinimo}
                    aria-describedby={erros.tempoMinimo ? `${idTempo}-erro` : undefined}
                    disabled={!edicao.duracao_suspeita_ativa}
                    onChange={(evento) => alterar({ tempoMinimo: evento.target.value })}
                  />
                  <span className="text-xs text-muted-foreground">minutos</span>
                </div>
                <MensagemErro id={`${idTempo}-erro`} texto={erros.tempoMinimo} />
              </LinhaChave>
            )}
            <LinhaChave
              rotulo="Foto obrigatória no início da sala"
              descricao={
                ehCelular
                  ? "Os itens só aparecem depois de uma foto da sala."
                  : "Depois da leitura do QR Code, os itens só aparecem depois de uma foto da sala, guardada na inspeção."
              }
              alterada={alterada("foto_inicio_obrigatoria")}
              marcada={edicao.foto_inicio_obrigatoria}
              onMudar={(marcada) => alterar({ foto_inicio_obrigatoria: marcada })}
            />
            <LinhaChave
              rotulo="Fotos só pela câmera"
              descricao={
                ehCelular
                  ? "As fotos do módulo abrem direto a câmera, sem a galeria."
                  : "Todas as fotos do módulo (início da sala, Conforme, não conformidade e conclusão) abrem direto a câmera, sem a opção da galeria."
              }
              alterada={alterada("fotos_so_camera")}
              marcada={edicao.fotos_so_camera}
              onMudar={(marcada) => alterar({ fotos_so_camera: marcada })}
            />
            <LinhaChave
              rotulo="QR Code também para finalizar a sala"
              descricao={
                ehCelular
                  ? "Além do botão, o técnico lê de novo o QR Code da sala."
                  : "Com todos os itens respondidos, o técnico lê de novo o QR Code da sala para finalizá-la. A sala liberada sem QR Code continua finalizando pelo botão."
              }
              alterada={alterada("qr_para_finalizar")}
              marcada={edicao.qr_para_finalizar}
              onMudar={(marcada) => alterar({ qr_para_finalizar: marcada })}
            />
          </ul>
        </section>
        <div className="space-y-6">
          <section aria-labelledby="titulo-conclusao" className="space-y-3">
            <div className="space-y-1">
              <h2 id="titulo-conclusao" className="text-base font-semibold text-foreground">
                {ehCelular ? "Na conclusão da ocorrência" : "Conclusão da ocorrência"}
              </h2>
              {!ehCelular && (
                <p className="text-sm text-muted-foreground">
                  Como uma ocorrência é dada por concluída, inclusive no &quot;Já corrigi&quot;.
                </p>
              )}
            </div>
            <ul className="divide-y divide-border rounded-md border border-border">
              <LinhaChave
                rotulo="Foto obrigatória na conclusão"
                descricao={
                  ehCelular
                    ? "Concluir pede a foto do serviço executado."
                    : "Concluir uma ocorrência pede a foto do serviço executado."
                }
                alterada={alterada("foto_conclusao_obrigatoria")}
                marcada={edicao.foto_conclusao_obrigatoria}
                onMudar={(marcada) => alterar({ foto_conclusao_obrigatoria: marcada })}
              />
              <LinhaChave
                rotulo="Validação da conclusão"
                descricao={
                  ehCelular
                    ? "A concluída fica Aguardando validação até quem gere aprovar ou devolver."
                    : "A ocorrência concluída fica Aguardando validação até quem gere a manutenção aprovar ou devolver."
                }
                alterada={alterada("validacao_conclusao")}
                marcada={edicao.validacao_conclusao}
                onMudar={(marcada) => alterar({ validacao_conclusao: marcada })}
              />
            </ul>
          </section>
        </div>
      </div>

      <MensagemErro texto={erroGeral} />

      {ehCelular ? (
        // Só com algo mudado: presa ao pé da rolagem, logo acima do menu.
        mudou && (
          <div className="sticky bottom-0 z-10 -mx-4 flex items-center gap-2 border-t border-border bg-background px-4 py-2.5 shadow-[0_-4px_12px_rgb(0_0_0/0.06)]">
            <span aria-live="polite" className="mr-auto text-[13px] font-medium text-foreground">
              {alteracoes} {alteracoes === 1 ? "alteração" : "alterações"}
            </span>
            <Button
              type="button"
              variant="outline"
              className="h-9"
              disabled={salvando}
              onClick={() => base && partirDe(base)}
            >
              Cancelar
            </Button>
            <Button type="submit" className="h-9" disabled={salvando}>
              {salvando ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        )
      ) : (
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={salvando || !mudou}
            onClick={() => base && partirDe(base)}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={salvando || !mudou}>
            {salvando ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      )}
    </form>
  );
}
