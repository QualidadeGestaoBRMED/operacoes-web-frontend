"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CampoFotografia } from "@/components/gestao-manutencao/CampoFotografia";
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
import { Textarea } from "@/components/ui/textarea";
import { useParametrosManutencao, useUnidadeManutencao } from "@/hooks/useGestaoManutencao";
import { useAcoesDaOcorrencia, usePrioridades } from "@/hooks/useOcorrenciasManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import { cn } from "@/lib/utils";
import {
  ORDEM_CLASSIFICACAO_OCORRENCIA,
  ROTULO_CLASSIFICACAO_OCORRENCIA,
  ROTULO_STATUS_OCORRENCIA,
  STATUS_DO_ACOMPANHAMENTO,
  type AtualizarOcorrenciaPayload,
} from "@/lib/ocorrenciasManutencao";
import type {
  ClassificacaoOcorrencia,
  OcorrenciaDetalhe,
  StatusOcorrencia,
} from "@/types/gestaoManutencao";
import { useAvisoDeEnvio } from "@/hooks/useAvisoDeEnvio";

const NENHUM = "nenhum";

function Rodape({
  enviando,
  podeSalvar,
  rotulo,
  onVoltar,
  onSalvar,
  destrutivo = false,
}: {
  enviando: boolean;
  podeSalvar: boolean;
  rotulo: string;
  onVoltar: () => void;
  onSalvar: () => void;
  destrutivo?: boolean;
}) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Button type="button" variant="outline" size="sm" onClick={onVoltar} disabled={enviando}>
        Voltar
      </Button>
      <Button
        type="button"
        size="sm"
        variant={destrutivo ? "destructive" : "default"}
        onClick={onSalvar}
        disabled={enviando || !podeSalvar}
      >
        {enviando ? "Salvando..." : rotulo}
      </Button>
    </div>
  );
}

function useEnvio(onConcluido: () => void, onEnviando?: (enviando: boolean) => void) {
  const [enviando, setEnviando] = useState(false);
  useAvisoDeEnvio(enviando, onEnviando);
  const [erro, setErro] = useState<string | null>(null);
  async function enviar(acao: () => Promise<unknown>, sucesso: string) {
    setEnviando(true);
    setErro(null);
    try {
      await acao();
      toast.success(sucesso);
      onConcluido();
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
      setEnviando(false);
    }
  }
  return { enviando, erro, enviar };
}

function Erro({ erro }: { erro: string | null }) {
  if (!erro) return null;
  return (
    <p role="alert" className="text-[12.5px] text-destructive">
      {erro}
    </p>
  );
}

/**
 * Tratativa: status do acompanhamento, classificação, responsável e dados do
 * terceiro. Envia só o que mudou.
 */
export function FormTratativa({
  ocorrencia,
  onVoltar,
  onEnviando,
}: {
  ocorrencia: OcorrenciaDetalhe;
  onVoltar: () => void;
  /** Avisa o modal: ele não fecha durante o envio (STC-1180). */
  onEnviando?: (enviando: boolean) => void;
}) {
  const { atualizar } = useAcoesDaOcorrencia();
  const { unidade } = useUnidadeManutencao(ocorrencia.unidade.id);
  const opcoes = unidade?.opcoes_de_responsavel ?? null;
  const { enviando, erro, enviar } = useEnvio(onVoltar, onEnviando);

  const [status, setStatus] = useState<StatusOcorrencia>(ocorrencia.status);
  const [classificacao, setClassificacao] = useState<ClassificacaoOcorrencia>(
    ocorrencia.classificacao_tratativa,
  );
  const [responsavel, setResponsavel] = useState(
    ocorrencia.responsavel ? String(ocorrencia.responsavel.id) : NENHUM,
  );
  const [prestador, setPrestador] = useState(
    ocorrencia.prestador ? String(ocorrencia.prestador.id) : NENHUM,
  );
  const [acionamento, setAcionamento] = useState(ocorrencia.data_acionamento ?? "");
  const [prazo, setPrazo] = useState(ocorrencia.prazo_previsto ?? "");
  const [f2w, setF2w] = useState(ocorrencia.pedido_f2w);
  // A prioridade só para quem gere a unidade: a lista nem é buscada para os
  // demais.
  const definePrioridade = ocorrencia.pode_definir_prioridade;
  const { prioridades, mensagemErro: erroPrioridades } = usePrioridades(definePrioridade);
  const prioridadeAtual = ocorrencia.prioridade ? String(ocorrencia.prioridade.id) : NENHUM;
  const [prioridade, setPrioridade] = useState(prioridadeAtual);

  // Terceiro (prestador, acionamento, pedido de compra) só quando a
  // ocorrência depende de algo de fora; com dado já preenchido, aparece
  // sempre, para não esconder o que foi registrado. Escondido, o que foi
  // digitado nele não vai no envio.
  const mostraTerceiro =
    classificacao !== "correcao_imediata" ||
    Boolean(ocorrencia.prestador || ocorrencia.data_acionamento || ocorrencia.pedido_f2w);
  const mudancas: AtualizarOcorrenciaPayload = {};
  if (status !== ocorrencia.status) mudancas.status = status;
  if (classificacao !== ocorrencia.classificacao_tratativa)
    mudancas.classificacao_tratativa = classificacao;
  if (responsavel !== (ocorrencia.responsavel ? String(ocorrencia.responsavel.id) : NENHUM))
    mudancas.responsavel = responsavel === NENHUM ? null : Number(responsavel);
  if (
    mostraTerceiro &&
    prestador !== (ocorrencia.prestador ? String(ocorrencia.prestador.id) : NENHUM)
  )
    mudancas.prestador = prestador === NENHUM ? null : Number(prestador);
  if (mostraTerceiro && acionamento !== (ocorrencia.data_acionamento ?? ""))
    mudancas.data_acionamento = acionamento || null;
  if (prazo !== (ocorrencia.prazo_previsto ?? "")) mudancas.prazo_previsto = prazo || null;
  if (mostraTerceiro && f2w !== ocorrencia.pedido_f2w) mudancas.pedido_f2w = f2w;
  if (definePrioridade && prioridade !== prioridadeAtual)
    mudancas.prioridade = prioridade === NENHUM ? null : Number(prioridade);

  // O responsável atual pode não estar mais entre as opções (saiu da
  // unidade): continua aparecendo para não sumir da tela.
  const usuarios = opcoes?.usuarios ?? [];
  const opcoesDeResponsavel =
    ocorrencia.responsavel && !usuarios.some((u) => u.id === ocorrencia.responsavel?.id)
      ? [ocorrencia.responsavel, ...usuarios]
      : usuarios;
  // A prioridade atual pode ter sido desativada no catálogo: continua na lista.
  const ativas = prioridades ?? [];
  const opcoesDePrioridade =
    ocorrencia.prioridade && !ativas.some((p) => p.id === ocorrencia.prioridade?.id)
      ? [ocorrencia.prioridade, ...ativas]
      : ativas;
  const prestadores = opcoes?.prestadores ?? [];
  const opcoesDePrestador =
    ocorrencia.prestador && !prestadores.some((p) => p.id === ocorrencia.prestador?.id)
      ? [ocorrencia.prestador, ...prestadores]
      : prestadores;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label>Status</Label>
          <Select value={status} onValueChange={(valor) => setStatus(valor as StatusOcorrencia)}>
            <SelectTrigger className="w-full min-w-0" aria-label="Status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {(STATUS_DO_ACOMPANHAMENTO.includes(ocorrencia.status)
                ? STATUS_DO_ACOMPANHAMENTO
                : [ocorrencia.status, ...STATUS_DO_ACOMPANHAMENTO]
              ).map((valor) => (
                <SelectItem key={valor} value={valor}>
                  {ROTULO_STATUS_OCORRENCIA[valor]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Classificação</Label>
          <Select
            value={classificacao}
            onValueChange={(valor) => setClassificacao(valor as ClassificacaoOcorrencia)}
          >
            <SelectTrigger className="w-full min-w-0" aria-label="Classificação">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {ORDEM_CLASSIFICACAO_OCORRENCIA.map((valor) => (
                <SelectItem key={valor} value={valor}>
                  {ROTULO_CLASSIFICACAO_OCORRENCIA[valor]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Responsável</Label>
          <Select value={responsavel} onValueChange={setResponsavel}>
            <SelectTrigger className="w-full min-w-0" aria-label="Responsável">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" className="max-h-72">
              <SelectItem value={NENHUM}>Sem responsável</SelectItem>
              {opcoesDeResponsavel.map((opcao) => (
                <SelectItem key={opcao.id} value={String(opcao.id)}>
                  {opcao.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {definePrioridade && (
          <div className="flex flex-col gap-1.5">
            <Label>Prioridade</Label>
            <Select value={prioridade} onValueChange={setPrioridade}>
              <SelectTrigger className="w-full min-w-0" aria-label="Prioridade">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value={NENHUM}>Sem prioridade</SelectItem>
                {opcoesDePrioridade.map((opcao) => (
                  <SelectItem key={opcao.id} value={String(opcao.id)}>
                    {opcao.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {erroPrioridades && (
              <p role="alert" className="text-[12px] text-destructive">
                Não foi possível carregar as prioridades: {erroPrioridades}
              </p>
            )}
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tratativa-prazo">Previsão de conclusão</Label>
          <Input
            id="tratativa-prazo"
            type="date"
            value={prazo}
            onChange={(evento) => setPrazo(evento.target.value)}
          />
        </div>
      </div>

      {mostraTerceiro && (
      <div className="flex flex-col gap-3 rounded-md border border-border p-3">
        <span className="text-[12.5px] font-semibold">Terceiro</span>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label>Prestador</Label>
            <Select value={prestador} onValueChange={setPrestador}>
              <SelectTrigger className="w-full min-w-0" aria-label="Prestador">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" className="max-h-72">
                <SelectItem value={NENHUM}>Nenhum</SelectItem>
                {opcoesDePrestador.map((opcao) => (
                  <SelectItem key={opcao.id} value={String(opcao.id)}>
                    {opcao.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tratativa-acionamento">Acionado em</Label>
            <Input
              id="tratativa-acionamento"
              type="date"
              value={acionamento}
              onChange={(evento) => setAcionamento(evento.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tratativa-f2w">Nº do pedido</Label>
          <Input
            id="tratativa-f2w"
            value={f2w}
            onChange={(evento) => setF2w(evento.target.value)}
            placeholder="Número do pedido no sistema de compras"
          />
        </div>
      </div>
      )}

      <Erro erro={erro} />
      <Rodape
        enviando={enviando}
        podeSalvar={Object.keys(mudancas).length > 0}
        rotulo="Salvar"
        onVoltar={onVoltar}
        onSalvar={() => enviar(() => atualizar(ocorrencia.id, mudancas), "Tratativa atualizada.")}
      />
    </div>
  );
}

/** Conclusão: o serviço feito e a foto (obrigatória conforme o parâmetro). */
export function FormConclusao({
  ocorrencia,
  onVoltar,
  onEnviando,
}: {
  ocorrencia: OcorrenciaDetalhe;
  onVoltar: () => void;
  /** Avisa o modal: ele não fecha durante o envio (STC-1180). */
  onEnviando?: (enviando: boolean) => void;
}) {
  const { concluir } = useAcoesDaOcorrencia();
  const { enviando, erro, enviar } = useEnvio(onVoltar, onEnviando);
  const [servico, setServico] = useState("");
  const [fotos, setFotos] = useState<File[]>([]);
  // A foto que já está na ocorrência conta; sem ela, avisa antes de enviar.
  // Enquanto os parâmetros carregam, o envio espera; se a leitura falhar,
  // segue sem a trava e o servidor recusa a conclusão sem foto.
  const { parametros, isLoading: carregandoParametros } = useParametrosManutencao();
  const temFotoDeConclusao = ocorrencia.evidencias.some((foto) => foto.tipo === "conclusao");
  const faltaFoto =
    Boolean(parametros?.foto_conclusao_obrigatoria) && !temFotoDeConclusao && fotos.length === 0;
  const avisoDaFoto = carregandoParametros
    ? "Carregando as regras da foto…"
    : faltaFoto
      ? "Tire a foto do serviço feito para concluir."
      : "";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="conclusao-servico">O que foi feito?</Label>
        <Textarea
          id="conclusao-servico"
          value={servico}
          onChange={(evento) => setServico(evento.target.value)}
          rows={3}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>
          Foto do serviço feito
          {parametros?.foto_conclusao_obrigatoria && !temFotoDeConclusao && " (obrigatória)"}
        </Label>
        <CampoFotografia
          fotos={fotos}
          onChange={setFotos}
          soCamera={carregandoParametros || Boolean(parametros?.fotos_so_camera)}
          rotulo="Foto do serviço feito"
        />
        {/* Sempre montado: o leitor de tela anuncia quando o texto muda. */}
        <p
          role="status"
          className={cn("text-[12.5px] text-muted-foreground", !avisoDaFoto && "sr-only")}
        >
          {avisoDaFoto}
        </p>
      </div>
      <Erro erro={erro} />
      <Rodape
        enviando={enviando}
        podeSalvar={Boolean(servico.trim()) && !faltaFoto && !carregandoParametros}
        rotulo="Concluir"
        onVoltar={onVoltar}
        onSalvar={() =>
          enviar(() => concluir(ocorrencia.id, servico.trim(), fotos), "Ocorrência concluída.")
        }
      />
    </div>
  );
}

/** Validação da conclusão: aprovar, ou devolver com justificativa. */
export function FormValidacao({
  ocorrencia,
  onVoltar,
  onEnviando,
}: {
  ocorrencia: OcorrenciaDetalhe;
  onVoltar: () => void;
  /** Avisa o modal: ele não fecha durante o envio (STC-1180). */
  onEnviando?: (enviando: boolean) => void;
}) {
  const { validar } = useAcoesDaOcorrencia();
  const { enviando, erro, enviar } = useEnvio(onVoltar, onEnviando);
  const [justificativa, setJustificativa] = useState("");
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[13px] text-muted-foreground">
        Confira o serviço e as fotos da conclusão. Devolvida, a ocorrência volta para o
        acompanhamento.
      </p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="validacao-justificativa">Justificativa (obrigatória para devolver)</Label>
        <Textarea
          id="validacao-justificativa"
          value={justificativa}
          onChange={(evento) => setJustificativa(evento.target.value)}
          rows={2}
        />
      </div>
      <Erro erro={erro} />
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" size="sm" onClick={onVoltar} disabled={enviando}>
          Voltar
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="text-destructive"
          disabled={enviando || !justificativa.trim()}
          onClick={() =>
            enviar(
              () => validar(ocorrencia.id, false, justificativa.trim()),
              "Conclusão devolvida.",
            )
          }
        >
          Devolver
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={enviando}
          onClick={() =>
            enviar(() => validar(ocorrencia.id, true, justificativa.trim()), "Conclusão aprovada.")
          }
        >
          Aprovar
        </Button>
      </div>
    </div>
  );
}
