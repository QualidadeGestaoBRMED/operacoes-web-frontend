"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAcoesDaRonda, useRonda } from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { formatarDataISO } from "@/lib/gestaoRH";
import { horaCurta, ROTULO_SITUACAO_RONDA, situacaoAoEncerrar } from "@/lib/gestaoManutencao";
import type { Ronda, SalaDaRonda } from "@/types/gestaoManutencao";
import { useAvisoDeEnvio } from "@/hooks/useAvisoDeEnvio";
import { cn } from "@/lib/utils";
import { BarraEmTrechos, TRECHO_VAZIO } from "../BarraEmTrechos";

/** A cor de cada sala na barra: feita, começada ou ainda não. */
const COR_DA_SALA: Record<SalaDaRonda["situacao"], string> = {
  finalizada: "bg-emerald-600",
  em_inspecao: "bg-amber-500",
  pendente: TRECHO_VAZIO,
  interrompida: "bg-amber-500",
  nao_inspecionada: "bg-red-600",
};

function ListaDeSalas({
  titulo,
  salas,
  emDestaque = false,
}: {
  titulo: string;
  salas: SalaDaRonda[];
  /** Salas em inspeção agora: em cor de aviso e com o horário de início. */
  emDestaque?: boolean;
}) {
  if (salas.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      <span
        className={cn("text-[12.5px] font-semibold", emDestaque ? "text-amber-900" : "text-foreground")}
      >
        {titulo} ({salas.length})
      </span>
      <ul
        className={cn(
          "flex flex-col gap-0.5 text-[13px]",
          emDestaque ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {salas.map((sala) => {
          const texto =
            emDestaque && sala.inicio
              ? `${sala.nome} · em inspeção desde ${horaCurta(sala.inicio)}`
              : sala.nome;
          return (
            <li key={sala.sala} className="truncate" title={texto}>
              {texto}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * "Faltam 65 salas: 1 em inspeção e 64 não iniciadas". Com sala em inspeção,
 * a conta vem separada: é ela que o encerramento corta no meio.
 */
function textoDoQueFalta(emInspecao: number, naoIniciadas: number): string {
  const total = emInspecao + naoIniciadas;
  const falta = total === 1 ? "Falta 1 sala" : `Faltam ${total} salas`;
  if (emInspecao === 0) return falta;
  const partes = [`${emInspecao} em inspeção`];
  if (naoIniciadas > 0) {
    partes.push(naoIniciadas === 1 ? "1 não iniciada" : `${naoIniciadas} não iniciadas`);
  }
  return `${falta}: ${partes.join(" e ")}`;
}

// O mesmo teto da API.
const MOTIVO_MAXIMO = 500;

/**
 * Confirmação do Encerrar ronda, só de quem gere a unidade (STC-1258): mostra
 * as salas que ficam Não inspecionada (ainda Pendentes) e Interrompida (Em
 * inspeção, sem duração) e como a ronda vai ficar. Com sala faltando, pede o
 * motivo (sala trancada, ocupada, em obra), que vai para o histórico.
 */
export function ModalEncerrarRonda({
  ronda,
  onFechar,
}: {
  ronda: Ronda | null;
  onFechar: () => void;
}) {
  // Sem fechar durante o envio (STC-1180).
  const [enviandoNoModal, setEnviandoNoModal] = useState(false);
  return (
    <Dialog
      open={ronda !== null}
      onOpenChange={(proximo) => !proximo && !enviandoNoModal && onFechar()}
    >
      <DialogContent className="sm:max-w-md">
        {ronda && (
          <ConfirmarEncerramento
            key={ronda.id}
            ronda={ronda}
            onFechar={onFechar}
            onEnviando={setEnviandoNoModal}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ConfirmarEncerramento({
  ronda,
  onFechar,
  onEnviando,
}: {
  ronda: Ronda;
  onFechar: () => void;
  onEnviando?: (enviando: boolean) => void;
}) {
  // O detalhe pode vir do cache (gravado depois da última ação) enquanto a
  // API responde: até a resposta chegar, a prévia das salas pode estar velha
  // e o botão espera.
  const { ronda: detalhe, mensagemErro, recarregar, validando } = useRonda(ronda.id);
  const { encerrar } = useAcoesDaRonda();
  const [encerrando, setEncerrando] = useState(false);
  useAvisoDeEnvio(encerrando, onEnviando);
  const [erro, setErro] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");

  const salas = detalhe?.salas ?? [];
  const pendentes = salas.filter((sala) => sala.situacao === "pendente");
  const emInspecao = salas.filter((sala) => sala.situacao === "em_inspecao");
  const finalizadas = salas.filter((sala) => sala.situacao === "finalizada").length;
  const resultado = situacaoAoEncerrar(salas);
  // A ronda mudou depois que a lista carregou (encerrada à mão ou pelo fim
  // do dia): não há o que encerrar.
  const jaEncerrada = Boolean(detalhe) && detalhe?.situacao !== "em_andamento";
  const faltaSala = pendentes.length > 0 || emInspecao.length > 0;
  const faltaMotivo = faltaSala && !motivo.trim();

  async function confirmar() {
    setEncerrando(true);
    setErro(null);
    try {
      const encerrada = await encerrar(ronda.id, faltaSala ? motivo.trim() : "");
      toast.success(`Ronda encerrada como ${ROTULO_SITUACAO_RONDA[encerrada.situacao]}.`);
      onFechar();
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
      setEncerrando(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Encerrar ronda</DialogTitle>
        <DialogDescription>
          <strong className="text-foreground">{ronda.unidade_nome}</strong>,{" "}
          {formatarDataISO(ronda.data_prevista)}. Depois de encerrada, nenhuma sala desta ronda
          pode ser iniciada ou finalizada.
        </DialogDescription>
      </DialogHeader>

      {mensagemErro && !detalhe ? (
        <div className="flex flex-col items-start gap-2 text-[12.5px] text-destructive">
          Não foi possível carregar as salas da ronda: {mensagemErro}
          <Button type="button" variant="outline" size="sm" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      ) : !detalhe ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-3/5" />
        </div>
      ) : jaEncerrada && detalhe ? (
        <p role="alert" className="text-[13px] text-foreground">
          Esta ronda já não está em andamento: agora ela está{" "}
          <strong>{ROTULO_SITUACAO_RONDA[detalhe.situacao]}</strong>.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {faltaSala && (
            // Antes da lista, o aviso que se lê de longe: quantas salas
            // faltam, em número grande.
            <div
              role="note"
              className="flex items-center gap-3 rounded-md border border-amber-600/40 bg-amber-500/10 p-3"
            >
              <TriangleAlert aria-hidden className="size-7 shrink-0 text-amber-700" />
              <div className="flex flex-col">
                <span className="text-[15px] font-bold text-amber-900">
                  {textoDoQueFalta(emInspecao.length, pendentes.length)}
                </span>
                <span className="text-[12.5px] text-amber-900/80">
                  Se encerrar agora, elas não podem mais ser feitas nesta ronda.
                </span>
              </div>
            </div>
          )}
          <BarraEmTrechos cores={salas.map((sala) => COR_DA_SALA[sala.situacao])} />
          <p className="text-[13px] text-foreground">
            {finalizadas} de {salas.length} {salas.length === 1 ? "sala finalizada" : "salas finalizadas"}.
            A ronda fica <strong>{ROTULO_SITUACAO_RONDA[resultado]}</strong>.
          </p>
          {/* As em inspeção primeiro: são as que o encerramento corta no
              meio, e no fim da caixa ficariam escondidas atrás das outras. */}
          <div className="scrollbar-discreta flex max-h-60 flex-col gap-3 overflow-y-auto">
            <ListaDeSalas
              titulo="Ficam Interrompida, com as respostas guardadas e sem duração"
              salas={emInspecao}
              emDestaque
            />
            <ListaDeSalas titulo="Ficam Não inspecionada" salas={pendentes} />
          </div>
          {faltaSala && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="motivo-do-encerramento">
                Por que as salas ficaram para trás?{" "}
                <span aria-hidden className="text-destructive">
                  *
                </span>
              </Label>
              <Textarea
                id="motivo-do-encerramento"
                value={motivo}
                onChange={(evento) => setMotivo(evento.target.value)}
                maxLength={MOTIVO_MAXIMO}
                rows={3}
                placeholder="Ex.: Consultório 2 trancado, sem a chave na unidade."
                disabled={encerrando}
                // Obrigatório com sala faltando: o leitor de tela anuncia, e
                // a dica diz por que o Encerrar espera o motivo.
                required
                aria-required
                aria-describedby="motivo-do-encerramento-dica"
              />
              <span id="motivo-do-encerramento-dica" className="text-[12px] text-muted-foreground">
                Obrigatório para encerrar com sala faltando. Fica no histórico da ronda.
              </span>
            </div>
          )}
        </div>
      )}

      {erro && (
        <p role="alert" className="text-[12.5px] text-destructive">
          {erro}
        </p>
      )}

      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onFechar} disabled={encerrando}>
          Cancelar
        </Button>
        <Button type="button" variant="destructive" onClick={confirmar} disabled={!detalhe || validando || jaEncerrada || faltaMotivo || encerrando}>
          {encerrando ? "Encerrando..." : "Encerrar ronda"}
        </Button>
      </DialogFooter>
    </>
  );
}
