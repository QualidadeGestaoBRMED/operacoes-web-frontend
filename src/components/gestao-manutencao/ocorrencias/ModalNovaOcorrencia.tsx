"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CampoFotografia } from "@/components/gestao-manutencao/CampoFotografia";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  useEquipamentosDaSala,
  useParametrosManutencao,
  useSalasManutencao,
} from "@/hooks/useGestaoManutencao";
import { useAcoesDaOcorrencia } from "@/hooks/useOcorrenciasManutencao";
import { cn } from "@/lib/utils";
import { extrairMensagemErro } from "@/lib/erros";
import { responderItem } from "@/lib/gestaoManutencao";
import {
  ORDEM_CLASSIFICACAO_OCORRENCIA,
  ROTULO_CLASSIFICACAO_OCORRENCIA,
  type NovaOcorrenciaPayload,
} from "@/lib/ocorrenciasManutencao";
import type {
  ClassificacaoOcorrencia,
  OcorrenciaAbertaDaSala,
  ReferenciaManutencao,
} from "@/types/gestaoManutencao";
import { useModoPrestador } from "../inspecao/ModoPrestador";
import { useAvisoDeEnvio } from "@/hooks/useAvisoDeEnvio";

const NENHUM = "nenhum";

/** De onde vem a ocorrência: o item não conforme da ronda ou fora de rota. */
export type OrigemDaNovaOcorrencia =
  | {
      tipo: "ronda";
      inspecaoSala: number;
      equipamento: ReferenciaManutencao;
      item: ReferenciaManutencao;
      /** Ocorrências abertas do equipamento: a constatação pode ir para uma delas. */
      abertas: OcorrenciaAbertaDaSala[];
    }
  | {
      tipo: "avulsa";
      unidades: ReferenciaManutencao[];
      /** Da Inspeção da Sala em consulta: a sala já escolhida. */
      sala?: number;
      /** Nome da sala escolhida, mostrado enquanto a lista de salas carrega. */
      salaNome?: string;
    };

/**
 * Nova Ocorrência. Da ronda, já vem com o item não conforme e pode, em vez
 * de abrir outra, vincular a constatação a uma ocorrência aberta do mesmo
 * equipamento. Avulsa: unidade, com sala e equipamento opcionais. Descrição
 * e classificação obrigatórias; foto opcional. Na Correção imediata, "Já
 * corrigi" fecha na hora, com o serviço feito.
 */
export function ModalNovaOcorrencia({
  origem,
  onFechar,
  onRegistrada,
}: {
  origem: OrigemDaNovaOcorrencia | null;
  onFechar: () => void;
  onRegistrada?: () => void;
}) {
  // Sem fechar durante o envio (STC-1180).
  const [enviandoNoModal, setEnviandoNoModal] = useState(false);
  return (
    <Dialog
      open={origem !== null}
      onOpenChange={(proximo) => !proximo && !enviandoNoModal && onFechar()}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {origem && (
          <Formulario
            origem={origem}
            onFechar={onFechar}
            onRegistrada={onRegistrada}
            onEnviando={setEnviandoNoModal}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Formulario({
  origem,
  onFechar,
  onRegistrada,
  onEnviando,
}: {
  origem: OrigemDaNovaOcorrencia;
  onFechar: () => void;
  onRegistrada?: () => void;
  onEnviando?: (enviando: boolean) => void;
}) {
  const { registrar } = useAcoesDaOcorrencia();
  const abertas = origem.tipo === "ronda" ? origem.abertas : [];
  // Com ocorrência aberta no equipamento, "É o mesmo?" começa sem resposta:
  // o técnico escolhe, para não vincular um problema novo por engano.
  const [vincularA, setVincularA] = useState<string>(abertas.length > 0 ? "" : NENHUM);
  const [unidade, setUnidade] = useState<string>(
    origem.tipo === "avulsa" && origem.unidades.length === 1 ? String(origem.unidades[0].id) : "",
  );
  const [sala, setSala] = useState<string>(
    origem.tipo === "avulsa" && origem.sala ? String(origem.sala) : NENHUM,
  );
  const [equipamento, setEquipamento] = useState<string>(NENHUM);
  const [descricao, setDescricao] = useState("");
  const [classificacao, setClassificacao] = useState<ClassificacaoOcorrencia | "">("");
  const [fotos, setFotos] = useState<File[]>([]);
  const [jaCorrigi, setJaCorrigi] = useState(false);
  const [servico, setServico] = useState("");
  const [fotosConclusao, setFotosConclusao] = useState<File[]>([]);
  const [enviando, setEnviando] = useState(false);
  useAvisoDeEnvio(enviando, onEnviando);
  const [erro, setErro] = useState<string | null>(null);

  const { salas } = useSalasManutencao(
    origem.tipo === "avulsa" && unidade ? Number(unidade) : null,
  );
  const { equipamentos } = useEquipamentosDaSala(sala === NENHUM ? null : Number(sala));

  // Com a foto do serviço obrigatória, o técnico sabe antes de enviar, em
  // vez de descobrir pela recusa do servidor.
  // Enquanto os parâmetros carregam, o "Já corrigi" espera; se a leitura
  // falhar, segue sem a trava e o servidor recusa o envio sem foto.
  // O prestador terceirizado não lê os parâmetros do módulo: sem a trava,
  // o servidor recusa o envio sem a foto obrigatória, com a mensagem dele.
  const prestador = useModoPrestador();
  const { parametros, isLoading: carregandoParametros } = useParametrosManutencao(!prestador);
  const fotoDoServicoObrigatoria = Boolean(parametros?.foto_conclusao_obrigatoria);

  const escolheu = vincularA !== "";
  const vinculando = escolheu && vincularA !== NENHUM;
  const podeJaCorrigi = classificacao === "correcao_imediata";
  const faltaFotoDoServico =
    jaCorrigi &&
    podeJaCorrigi &&
    (carregandoParametros || (fotoDoServicoObrigatoria && fotosConclusao.length === 0));
  const avisoDaFoto = !faltaFotoDoServico
    ? ""
    : carregandoParametros
      ? "Carregando as regras da foto…"
      : "Tire a foto do serviço feito para registrar a correção.";
  const completo = !escolheu
    ? false
    : vinculando
    ? true
    : Boolean(descricao.trim()) &&
      Boolean(classificacao) &&
      (origem.tipo === "ronda" || Boolean(unidade)) &&
      (!jaCorrigi || Boolean(servico.trim())) &&
      !faltaFotoDoServico;

  async function enviar() {
    setEnviando(true);
    setErro(null);
    try {
      if (origem.tipo === "ronda" && vinculando) {
        await responderItem(origem.inspecaoSala, {
          equipamento: origem.equipamento.id,
          item_verificacao: origem.item.id,
          resultado: "nao_conforme",
          ocorrencia: Number(vincularA),
        });
        toast.success("Constatação vinculada à ocorrência aberta.");
      } else {
        const comum: NovaOcorrenciaPayload = {
          descricao: descricao.trim(),
          classificacao_tratativa: classificacao as ClassificacaoOcorrencia,
          fotos,
          ...(jaCorrigi && podeJaCorrigi
            ? { ja_corrigi: true, descricao_servico: servico.trim(), fotos_conclusao: fotosConclusao }
            : {}),
        };
        await registrar(
          origem.tipo === "ronda"
            ? {
                ...comum,
                inspecao_sala: origem.inspecaoSala,
                equipamento: origem.equipamento.id,
                item_verificacao: origem.item.id,
              }
            : {
                ...comum,
                unidade: Number(unidade),
                sala: sala === NENHUM ? null : Number(sala),
                equipamento: equipamento === NENHUM ? null : Number(equipamento),
              },
        );
        toast.success(jaCorrigi ? "Correção registrada." : "Ocorrência registrada.");
      }
      onRegistrada?.();
      onFechar();
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
      setEnviando(false);
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{origem.tipo === "ronda" ? "Não conforme" : "Nova ocorrência"}</DialogTitle>
        <DialogDescription>
          {origem.tipo === "ronda"
            ? `${origem.equipamento.nome} · ${origem.item.nome}`
            : "Problema encontrado fora da ronda."}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-4">
        {abertas.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="nova-ocorrencia-vinculo">Este equipamento já tem problema aberto. É o mesmo?</Label>
            <Select value={vincularA} onValueChange={setVincularA}>
              <SelectTrigger className="w-full min-w-0" id="nova-ocorrencia-vinculo"
                  aria-required>
                <SelectValue placeholder="Escolha" />
              </SelectTrigger>
              <SelectContent position="popper">
                {abertas.map((aberta) => (
                  <SelectItem key={aberta.id} value={String(aberta.id)}>
                    Sim, é o mesmo: {aberta.descricao}
                  </SelectItem>
                ))}
                <SelectItem value={NENHUM}>Não, é outro problema</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        {origem.tipo === "avulsa" && (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nova-ocorrencia-unidade">Unidade</Label>
              <Select
                value={unidade}
                onValueChange={(valor) => {
                  setUnidade(valor);
                  setSala(NENHUM);
                  setEquipamento(NENHUM);
                }}
              >
                <SelectTrigger className="w-full min-w-0" id="nova-ocorrencia-unidade"
                  aria-required>
                  <SelectValue placeholder="Escolha a unidade" />
                </SelectTrigger>
                <SelectContent position="popper" className="max-h-72">
                  {origem.unidades.map((opcao) => (
                    <SelectItem key={opcao.id} value={String(opcao.id)}>
                      {opcao.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="nova-ocorrencia-sala">Sala</Label>
                <Select
                  value={sala}
                  onValueChange={(valor) => {
                    setSala(valor);
                    setEquipamento(NENHUM);
                  }}
                  disabled={!unidade}
                >
                  <SelectTrigger className="w-full min-w-0" id="nova-ocorrencia-sala">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper" className="max-h-72">
                    <SelectItem value={NENHUM}>Sem sala</SelectItem>
                    {!salas && origem.tipo === "avulsa" && origem.sala && origem.salaNome && (
                      <SelectItem value={String(origem.sala)}>{origem.salaNome}</SelectItem>
                    )}
                    {(salas ?? [])
                      .filter((opcao) => opcao.ativa)
                      .map((opcao) => (
                        <SelectItem key={opcao.id} value={String(opcao.id)}>
                          {opcao.nome}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="nova-ocorrencia-equipamento">Equipamento</Label>
                <Select value={equipamento} onValueChange={setEquipamento} disabled={sala === NENHUM}>
                  <SelectTrigger className="w-full min-w-0" id="nova-ocorrencia-equipamento">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper" className="max-h-72">
                    <SelectItem value={NENHUM}>Sem equipamento</SelectItem>
                    {(equipamentos ?? [])
                      .filter((opcao) => opcao.ativo)
                      .map((opcao) => (
                        <SelectItem key={opcao.id} value={String(opcao.id)}>
                          {opcao.identificacao
                            ? `${opcao.tipo_equipamento_nome} (${opcao.identificacao})`
                            : opcao.tipo_equipamento_nome}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </>
        )}

        {escolheu && !vinculando && (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nova-ocorrencia-descricao">O que está errado?</Label>
              <Textarea
                id="nova-ocorrencia-descricao"
                aria-required
                value={descricao}
                onChange={(evento) => setDescricao(evento.target.value)}
                placeholder="Ex.: ar-condicionado pingando sobre a maca"
                rows={3}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="nova-ocorrencia-classificacao">Como resolver?</Label>
              <Select
                value={classificacao}
                onValueChange={(valor) => {
                  setClassificacao(valor as ClassificacaoOcorrencia);
                  if (valor !== "correcao_imediata") setJaCorrigi(false);
                }}
              >
                <SelectTrigger className="w-full min-w-0" id="nova-ocorrencia-classificacao"
                  aria-required>
                  <SelectValue placeholder="Escolha" />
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
            <div role="group" aria-labelledby="nova-ocorrencia-foto" className="flex flex-col gap-1.5">
              <span id="nova-ocorrencia-foto" className="text-sm leading-none font-medium">
                Foto (opcional)
              </span>
              <CampoFotografia fotos={fotos} onChange={setFotos} rotulo="Foto do problema" />
            </div>
            {podeJaCorrigi && (
              <div className="flex items-center gap-2">
                <Checkbox
                  id="nova-ocorrencia-ja-corrigi"
                  checked={jaCorrigi}
                  onCheckedChange={(marcado) => setJaCorrigi(marcado === true)}
                />
                <Label htmlFor="nova-ocorrencia-ja-corrigi" className="text-[13px]">
                  Já corrigi
                </Label>
              </div>
            )}
            {jaCorrigi && podeJaCorrigi && (
              <>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="nova-ocorrencia-servico">O que foi feito?</Label>
                  <Textarea
                    id="nova-ocorrencia-servico"
                    aria-required
                    value={servico}
                    onChange={(evento) => setServico(evento.target.value)}
                    rows={2}
                  />
                </div>
                <div
                  role="group"
                  aria-labelledby="nova-ocorrencia-foto-servico"
                  className="flex flex-col gap-1.5"
                >
                  <span id="nova-ocorrencia-foto-servico" className="text-sm leading-none font-medium">
                    Foto do serviço feito{fotoDoServicoObrigatoria && " (obrigatória)"}
                  </span>
                  <CampoFotografia
                    fotos={fotosConclusao}
                    onChange={setFotosConclusao}
                    rotulo="Foto do serviço feito"
                  />
                  {/* Sempre montado: o leitor de tela anuncia quando o texto
                      muda, o que não acontece com um aviso criado já com ele. */}
                  <p
                    role="status"
                    className={cn(
                      "text-[12.5px] text-muted-foreground",
                      !avisoDaFoto && "sr-only",
                    )}
                  >
                    {avisoDaFoto}
                  </p>
                </div>
              </>
            )}
          </>
        )}

        {erro && (
          <p role="alert" className="text-[12.5px] text-destructive">
            {erro}
          </p>
        )}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onFechar} disabled={enviando}>
          Voltar
        </Button>
        <Button type="button" onClick={enviar} disabled={enviando || !completo}>
          {enviando ? "Salvando..." : vinculando ? "Vincular" : "Registrar"}
        </Button>
      </DialogFooter>
    </>
  );
}
