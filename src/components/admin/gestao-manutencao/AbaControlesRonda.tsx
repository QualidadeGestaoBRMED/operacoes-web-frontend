"use client";

import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ErroAoCarregar, MensagemErro } from "@/components/admin/gestao-rh/mensagens";
import { useParametrosManutencao } from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { errosDeCampo } from "@/lib/gestaoRH";
import type { ParametrosManutencao } from "@/types/gestaoManutencao";

type Chave =
  | "duracao_suspeita_ativa"
  | "foto_inicio_obrigatoria"
  | "fotos_so_camera"
  | "foto_conclusao_obrigatoria"
  | "validacao_conclusao";

interface Edicao extends Record<Chave, boolean> {
  /** Em minutos, como a SRS fala ("1 minuto por sala"); a API guarda segundos. */
  tempoMinimo: string;
  horizonte: string;
}

const MINUTOS_MAXIMOS = 60;
const HORIZONTE_MAXIMO = 180;

function edicaoDe(parametros: ParametrosManutencao): Edicao {
  return {
    duracao_suspeita_ativa: parametros.duracao_suspeita_ativa ?? false,
    // Duas casas: 100 s vira 1.67 (e volta 100 s ao salvar), não uma dízima.
    tempoMinimo: String(Number(((parametros.tempo_minimo_sala_segundos ?? 60) / 60).toFixed(2))),
    foto_inicio_obrigatoria: parametros.foto_inicio_obrigatoria,
    fotos_so_camera: parametros.fotos_so_camera,
    foto_conclusao_obrigatoria: parametros.foto_conclusao_obrigatoria,
    validacao_conclusao: parametros.validacao_conclusao,
    horizonte: String(parametros.horizonte_rondas_dias),
  };
}

type Erros = Partial<Record<"tempoMinimo" | "horizonte", string>>;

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
  const dias = Number(edicao.horizonte);
  if (edicao.horizonte.trim() === "" || !Number.isInteger(dias) || dias < 1 || dias > HORIZONTE_MAXIMO) {
    erros.horizonte = `De 1 a ${HORIZONTE_MAXIMO} dias.`;
  }
  return erros;
}

/**
 * Só o que mudou, no formato da API. Com a duração suspeita desligada, o
 * tempo mínimo (desativado na tela) fica como estava.
 */
function mudancas(edicao: Edicao, base: ParametrosManutencao): Partial<ParametrosManutencao> {
  const novo: ParametrosManutencao = {
    duracao_suspeita_ativa: edicao.duracao_suspeita_ativa,
    tempo_minimo_sala_segundos: edicao.duracao_suspeita_ativa
      ? Math.round(Number(edicao.tempoMinimo.replace(",", ".")) * 60)
      : base.tempo_minimo_sala_segundos,
    foto_inicio_obrigatoria: edicao.foto_inicio_obrigatoria,
    fotos_so_camera: edicao.fotos_so_camera,
    foto_conclusao_obrigatoria: edicao.foto_conclusao_obrigatoria,
    validacao_conclusao: edicao.validacao_conclusao,
    horizonte_rondas_dias: Number(edicao.horizonte),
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
  children,
}: {
  rotulo: string;
  descricao: string;
  marcada: boolean;
  onMudar: (marcada: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-4 px-4 py-3">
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
 * §3.1): os controles contra registro sem presença na sala, os parâmetros
 * da conclusão da ocorrência e o horizonte das rondas. Só o Admin da rede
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
  const idHorizonte = useId();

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
      toast.success("Controles da ronda salvos. Valem para as salas iniciadas a partir de agora.");
    } catch (falha) {
      const porCampo = errosDeCampo(falha);
      if (Object.keys(porCampo).length > 0) {
        setErros({
          tempoMinimo: porCampo.tempo_minimo_sala_segundos,
          horizonte: porCampo.horizonte_rondas_dias,
        });
        setErroGeral(
          Object.entries(porCampo)
            .filter(([campo]) => !["tempo_minimo_sala_segundos", "horizonte_rondas_dias"].includes(campo))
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

  return (
    <form onSubmit={(evento) => void aoSalvar(evento)} className="space-y-6" noValidate>
      {/* Como os Parâmetros da Gestão RH: a largura toda. No computador, os
          controles da ronda à esquerda; a conclusão e o horizonte à direita. */}
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <section aria-labelledby="titulo-controles" className="space-y-3">
          <div className="space-y-1">
            <h2 id="titulo-controles" className="text-base font-semibold text-foreground">
              Controles da ronda
            </h2>
            <p className="text-sm text-muted-foreground">
              Contra o registro de uma sala sem a pessoa ter passado por ela. Valem para as salas
              iniciadas depois de salvar; a inspeção já começada segue como começou.
            </p>
          </div>
          <ul className="divide-y divide-border rounded-md border border-border">
            {/* Quem não gere unidade não recebe a duração suspeita: a linha
                some, em vez de uma chave que não salvaria nada. */}
            {base?.duracao_suspeita_ativa !== undefined && (
              <LinhaChave
                rotulo="Sinalizar duração suspeita"
                descricao="Marca a sala finalizada em menos tempo que o mínimo. A marca aparece só para quem gere a unidade."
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
              descricao="Depois da leitura do QR Code, os itens só aparecem depois de uma foto da sala, guardada na inspeção."
              marcada={edicao.foto_inicio_obrigatoria}
              onMudar={(marcada) => alterar({ foto_inicio_obrigatoria: marcada })}
            />
            <LinhaChave
              rotulo="Fotos só pela câmera"
              descricao="Todas as fotos do módulo (início da sala, não conformidade e conclusão) abrem direto a câmera, sem a opção da galeria."
              marcada={edicao.fotos_so_camera}
              onMudar={(marcada) => alterar({ fotos_so_camera: marcada })}
            />
          </ul>
        </section>
        <div className="space-y-6">
          <section aria-labelledby="titulo-conclusao" className="space-y-3">
            <div className="space-y-1">
              <h2 id="titulo-conclusao" className="text-base font-semibold text-foreground">
                Conclusão da ocorrência
              </h2>
              <p className="text-sm text-muted-foreground">
                Como uma ocorrência é dada por concluída, inclusive no &quot;Já corrigi&quot;.
              </p>
            </div>
            <ul className="divide-y divide-border rounded-md border border-border">
              <LinhaChave
                rotulo="Foto obrigatória na conclusão"
                descricao="Concluir uma ocorrência pede a foto do serviço executado."
                marcada={edicao.foto_conclusao_obrigatoria}
                onMudar={(marcada) => alterar({ foto_conclusao_obrigatoria: marcada })}
              />
              <LinhaChave
                rotulo="Validação da conclusão"
                descricao="A ocorrência concluída fica Aguardando validação até quem gere a manutenção aprovar ou devolver."
                marcada={edicao.validacao_conclusao}
                onMudar={(marcada) => alterar({ validacao_conclusao: marcada })}
              />
            </ul>
          </section>

          <section aria-labelledby="titulo-horizonte" className="space-y-3">
            <div className="space-y-1">
              <h2 id="titulo-horizonte" className="text-base font-semibold text-foreground">
                Geração das rondas
              </h2>
              <p className="text-sm text-muted-foreground">
                Até quantos dias à frente as rondas previstas são geradas. O valor novo entra na
                próxima geração diária.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor={idHorizonte} className="text-sm text-foreground">
                Horizonte das rondas
              </label>
              <Input
                id={idHorizonte}
                type="number"
                inputMode="numeric"
                min={1}
                max={HORIZONTE_MAXIMO}
                className="h-8 w-20"
                value={edicao.horizonte}
                aria-invalid={!!erros.horizonte}
                aria-describedby={erros.horizonte ? `${idHorizonte}-erro` : undefined}
                onChange={(evento) => alterar({ horizonte: evento.target.value })}
              />
              <span className="text-sm text-muted-foreground">dias</span>
            </div>
            <MensagemErro id={`${idHorizonte}-erro`} texto={erros.horizonte} />
          </section>
        </div>
      </div>

      <MensagemErro texto={erroGeral} />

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
    </form>
  );
}
