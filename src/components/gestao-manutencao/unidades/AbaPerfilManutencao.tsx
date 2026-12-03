"use client";

import { useState } from "react";
import { Handshake, Route, UserRound, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { extrairMensagemErro } from "@/lib/erros";
import {
  DESCRICAO_MODELO,
  DIAS_DA_SEMANA,
  DIAS_UTEIS,
  ROTULO_MODELO,
  proximasDatasDaSemana,
  rotuloCurtoDaData,
  textoDaFrequencia,
} from "@/lib/gestaoManutencao";
import { cn, hojeISO } from "@/lib/utils";
import type {
  ModeloAtendimento,
  PerfilManutencaoPayload,
  TipoFrequencia,
  UnidadeManutencaoDetalhe,
} from "@/types/gestaoManutencao";

const MODELOS: ModeloAtendimento[] = ["fixo", "itinerante", "terceirizado"];

const ICONE_MODELO: Record<ModeloAtendimento, LucideIcon> = {
  fixo: UserRound,
  itinerante: Route,
  terceirizado: Handshake,
};

interface Rascunho {
  modelo: ModeloAtendimento | "";
  responsavel: string;
  tipoFrequencia: TipoFrequencia;
  dias: number[];
  intervalo: string;
}

/**
 * O responsável atual saiu das opções (mudou de unidade, foi desativado, o
 * prestador deixou de atender a unidade): o perfil ainda aponta para ele,
 * mas a API não o aceita mais.
 */
function responsavelForaDasOpcoes(unidade: UnidadeManutencaoDetalhe): boolean {
  const perfil = unidade.perfil;
  if (!perfil || !unidade.opcoes_de_responsavel) return false;
  const opcoes =
    perfil.modelo_atendimento === "terceirizado"
      ? unidade.opcoes_de_responsavel.prestadores
      : unidade.opcoes_de_responsavel.usuarios;
  const atual = perfil.responsavel_usuario ?? perfil.responsavel_prestador;
  return !opcoes.some((opcao) => opcao.id === atual);
}

function rascunhoDe(unidade: UnidadeManutencaoDetalhe): Rascunho {
  const perfil = unidade.perfil;
  if (!perfil) {
    return { modelo: "", responsavel: "", tipoFrequencia: "dias_semana", dias: [], intervalo: "" };
  }
  return {
    modelo: perfil.modelo_atendimento,
    responsavel: responsavelForaDasOpcoes(unidade)
      ? ""
      : String(perfil.responsavel_usuario ?? perfil.responsavel_prestador ?? ""),
    tipoFrequencia: perfil.tipo_frequencia,
    dias: perfil.dias_semana ?? [],
    intervalo: perfil.intervalo_dias ? String(perfil.intervalo_dias) : "",
  };
}

function mesmoRascunho(a: Rascunho, b: Rascunho): boolean {
  return (
    a.modelo === b.modelo &&
    a.responsavel === b.responsavel &&
    a.tipoFrequencia === b.tipoFrequencia &&
    (a.tipoFrequencia === "dias_semana"
      ? a.dias.join() === b.dias.join()
      : Number(a.intervalo) === Number(b.intervalo))
  );
}

function CampoLeitura({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
        {rotulo}
      </span>
      <div className="text-sm text-foreground">{children}</div>
    </div>
  );
}

/**
 * Perfil de manutenção da unidade: modelo de atendimento, responsável e
 * frequência das rondas. Quem não gere a unidade só consulta. As regras
 * (responsável vinculado à unidade, prestador só no terceirizado) são da
 * API; a tela oferece só as opções que ela devolve.
 */
export function AbaPerfilManutencao({
  unidade,
  onSalvar,
}: {
  unidade: UnidadeManutencaoDetalhe;
  onSalvar: (payload: PerfilManutencaoPayload) => Promise<unknown>;
}) {
  const [rascunho, setRascunho] = useState(() => rascunhoDe(unidade));
  const [salvando, setSalvando] = useState(false);
  // Nome de quem saiu das opções, para o aviso até outra pessoa ser escolhida.
  const [responsavelQueSaiu] = useState(() =>
    responsavelForaDasOpcoes(unidade) ? (unidade.responsavel?.nome ?? "O responsável atual") : null,
  );
  const perfil = unidade.perfil;

  if (!unidade.pode_gerir) {
    if (!perfil) {
      return (
        <p className="text-sm text-muted-foreground">
          O perfil de manutenção desta unidade ainda não foi cadastrado.
        </p>
      );
    }
    return (
      <div className="grid gap-4 sm:grid-cols-3">
        <CampoLeitura rotulo="Modelo de atendimento">
          {ROTULO_MODELO[perfil.modelo_atendimento]}
        </CampoLeitura>
        <CampoLeitura rotulo="Responsável">{unidade.responsavel?.nome ?? "—"}</CampoLeitura>
        <CampoLeitura rotulo="Frequência">{textoDaFrequencia(perfil)}</CampoLeitura>
      </div>
    );
  }

  const terceirizado = rascunho.modelo === "terceirizado";
  const opcoes = terceirizado
    ? (unidade.opcoes_de_responsavel?.prestadores ?? [])
    : (unidade.opcoes_de_responsavel?.usuarios ?? []);
  const intervalo = Number(rascunho.intervalo);
  const frequenciaValida =
    rascunho.tipoFrequencia === "dias_semana"
      ? rascunho.dias.length > 0
      : Number.isInteger(intervalo) && intervalo >= 1;
  // Sem mudança, salvar só gravaria outra linha de auditoria igual.
  const mudou = !perfil || !mesmoRascunho(rascunho, rascunhoDe(unidade));
  const podeSalvar =
    unidade.ativa &&
    mudou &&
    Boolean(rascunho.modelo) &&
    Boolean(rascunho.responsavel) &&
    frequenciaValida;
  const proximas =
    rascunho.tipoFrequencia === "dias_semana" ? proximasDatasDaSemana(rascunho.dias, hojeISO()) : [];
  const diasUteisMarcados = rascunho.dias.join() === DIAS_UTEIS.join();

  function atualizar(parcial: Partial<Rascunho>) {
    setRascunho((atual) => ({ ...atual, ...parcial }));
  }

  function trocarModelo(modelo: ModeloAtendimento) {
    // Usuário e prestador são listas diferentes: entrar ou sair do
    // terceirizado esvazia o responsável escolhido.
    const mudaLista = (modelo === "terceirizado") !== terceirizado;
    atualizar({ modelo, ...(mudaLista ? { responsavel: "" } : {}) });
  }

  function alternarDia(dia: number) {
    atualizar({
      dias: rascunho.dias.includes(dia)
        ? rascunho.dias.filter((item) => item !== dia)
        : [...rascunho.dias, dia].sort((a, b) => a - b),
    });
  }

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!podeSalvar || !rascunho.modelo) return;
    const responsavel = Number(rascunho.responsavel);
    const porDias = rascunho.tipoFrequencia === "dias_semana";
    setSalvando(true);
    try {
      await onSalvar({
        modelo_atendimento: rascunho.modelo,
        responsavel_usuario: terceirizado ? null : responsavel,
        responsavel_prestador: terceirizado ? responsavel : null,
        tipo_frequencia: rascunho.tipoFrequencia,
        dias_semana: porDias ? rascunho.dias : null,
        intervalo_dias: porDias ? null : intervalo,
      });
      toast.success(perfil ? "Perfil de manutenção atualizado." : "Perfil de manutenção cadastrado.");
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="flex max-w-xl flex-col gap-5">
      <p className="text-[12.5px] text-muted-foreground">
        Define quem faz as rondas desta unidade e em quais dias. As rondas são geradas
        automaticamente a partir daqui.
      </p>
      {!unidade.ativa && (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-[12.5px] text-muted-foreground">
          Unidade desativada: o perfil não pode ser alterado.
        </p>
      )}

      <fieldset disabled={!unidade.ativa || salvando} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <span id="perfil-modelo" className="text-sm leading-none font-medium">
            Modelo de atendimento
          </span>
          {/* A escolha mais importante do perfil: os três modelos à vista,
              cada um com o que significa. */}
          <div role="radiogroup" aria-labelledby="perfil-modelo" className="grid gap-2 pt-0.5 sm:grid-cols-3">
            {MODELOS.map((modelo) => {
              const Icone = ICONE_MODELO[modelo];
              const marcado = rascunho.modelo === modelo;
              return (
                <button
                  key={modelo}
                  type="button"
                  role="radio"
                  aria-checked={marcado}
                  onClick={() => trocarModelo(modelo)}
                  className={cn(
                    "flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none disabled:opacity-50",
                    marcado
                      ? "border-secondary bg-secondary/10 ring-1 ring-secondary"
                      : "border-input bg-background hover:bg-muted",
                  )}
                >
                  <Icone
                    aria-hidden
                    className={cn("mt-0.5 size-4 shrink-0", marcado ? "text-secondary" : "text-muted-foreground")}
                  />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold">{ROTULO_MODELO[modelo]}</span>
                    <span className="block text-[11.5px] leading-snug text-muted-foreground">
                      {DESCRICAO_MODELO[modelo]}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="perfil-responsavel">Responsável pelas rondas</Label>
          {responsavelQueSaiu && !rascunho.responsavel && (
            <p className="rounded-md border border-amber-600/25 bg-amber-600/5 px-3 py-2 text-[12px] text-foreground">
              {responsavelQueSaiu} não está mais vinculado a esta unidade; escolha outro responsável.
            </p>
          )}
          {!rascunho.modelo ? (
            <p className="text-[12.5px] text-muted-foreground">Escolha o modelo de atendimento primeiro.</p>
          ) : opcoes.length === 0 ? (
            <p className="text-[12.5px] text-muted-foreground">
              {terceirizado
                ? "Nenhum prestador atende esta unidade. O Admin cadastra os prestadores em Parâmetros de Manutenção."
                : "Nenhum usuário ativo está vinculado a esta unidade."}
            </p>
          ) : (
            <Select value={rascunho.responsavel} onValueChange={(valor) => atualizar({ responsavel: valor })}>
              <SelectTrigger id="perfil-responsavel" className="w-full sm:w-72">
                <SelectValue placeholder={terceirizado ? "Escolha o prestador" : "Escolha o profissional"} />
              </SelectTrigger>
              <SelectContent position="popper">
                {opcoes.map((opcao) => (
                  <SelectItem key={opcao.id} value={String(opcao.id)}>
                    {opcao.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="perfil-frequencia">Frequência das rondas</Label>
          <p className="text-[12px] text-muted-foreground">
            A nova frequência vale a partir de amanhã. A ronda de hoje continua.
          </p>
          <Select
            value={rascunho.tipoFrequencia}
            onValueChange={(valor) => atualizar({ tipoFrequencia: valor as TipoFrequencia })}
          >
            <SelectTrigger id="perfil-frequencia" className="w-full sm:w-72">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectItem value="dias_semana">Dias fixos da semana</SelectItem>
              <SelectItem value="intervalo">A cada N dias</SelectItem>
            </SelectContent>
          </Select>

          {rascunho.tipoFrequencia === "dias_semana" ? (
            <div role="group" aria-label="Dias da semana" className="flex flex-wrap gap-1.5 pt-1">
              {DIAS_DA_SEMANA.map((dia) => {
                const marcado = rascunho.dias.includes(dia.valor);
                return (
                  <button
                    key={dia.valor}
                    type="button"
                    aria-pressed={marcado}
                    aria-label={dia.nome}
                    onClick={() => alternarDia(dia.valor)}
                    className={cn(
                      "h-9 min-w-11 rounded-md border px-2.5 text-[13px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none disabled:opacity-50",
                      marcado
                        ? "border-secondary bg-secondary text-secondary-foreground"
                        : "border-input bg-background hover:bg-muted",
                    )}
                  >
                    {dia.curto}
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={diasUteisMarcados}
                onClick={() => atualizar({ dias: diasUteisMarcados ? [] : [...DIAS_UTEIS] })}
                className="h-9 rounded-md px-2.5 text-[12.5px] font-medium text-secondary hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
              >
                Dias úteis
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 pt-1 text-[13px]">
              <span>A cada</span>
              <Input
                aria-label="Intervalo em dias"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={rascunho.intervalo}
                onChange={(evento) => atualizar({ intervalo: evento.target.value })}
                className="h-9 w-20"
              />
              <span>dias</span>
            </div>
          )}
          {proximas.length > 0 && (
            <p className="text-[12px] text-muted-foreground">
              Próximas rondas: {proximas.map(rotuloCurtoDaData).join(", ")}
            </p>
          )}
          {rascunho.tipoFrequencia === "intervalo" && (
            <p className="text-[12px] text-muted-foreground">
              Cada ronda é marcada esse número de dias depois da anterior.
            </p>
          )}
        </div>
      </fieldset>

      {unidade.ativa && (
        <div>
          <Button type="submit" disabled={!podeSalvar || salvando}>
            {salvando ? "Salvando..." : perfil ? "Salvar perfil" : "Cadastrar perfil"}
          </Button>
        </div>
      )}
    </form>
  );
}
