"use client";

import { useState } from "react";
import { X } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useTiposEquipamentoManutencao,
  useTiposSalaManutencao,
} from "@/hooks/useGestaoManutencao";
import { extrairMensagemErro } from "@/lib/erros";
import type { NovaSalaPayload, Sala, TipoEquipamento, TipoSala } from "@/types/gestaoManutencao";
import { MenuIncluirEquipamento } from "./MenuIncluirEquipamento";

interface LinhaEquipamento {
  chave: number;
  tipo_equipamento: number;
  nome: string;
  identificacao: string;
}

let proximaChave = 0;

/**
 * Os equipamentos padrão do tipo de sala, um por unidade da quantidade. O
 * tipo de sala continua listando um tipo de equipamento desativado no
 * catálogo, que a API recusa numa sala nova: ele fica de fora, com o nome
 * em `deFora` para a tela avisar.
 */
function sugeridos(
  tipo: TipoSala | undefined,
  tiposEquipamento: TipoEquipamento[],
): { linhas: LinhaEquipamento[]; deFora: string[] } {
  const ativos = new Set(tiposEquipamento.filter((item) => item.ativo).map((item) => item.id));
  const padroes = tipo?.equipamentos_padrao ?? [];
  return {
    linhas: padroes
      .filter((padrao) => ativos.has(padrao.tipo_equipamento))
      .flatMap((padrao) =>
        Array.from({ length: padrao.quantidade_padrao }, () => ({
          chave: proximaChave++,
          tipo_equipamento: padrao.tipo_equipamento,
          nome: padrao.tipo_equipamento_nome,
          identificacao: "",
        })),
      ),
    deFora: padroes
      .filter((padrao) => !ativos.has(padrao.tipo_equipamento))
      .map((padrao) => padrao.tipo_equipamento_nome),
  };
}

/** O que o aviso "Sala cadastrada" oferece em seguida (ex.: "Marcar na planta"). */
export type AcaoDaSalaCriada = (sala: Sala) => { label: string; onClick: () => void } | undefined;

/**
 * "Nova sala" e "Editar sala" em janela (STC-1113), como "Nova ronda": a
 * lista de salas continua atrás. Montada a cada abertura, o formulário
 * recomeça vazio.
 */
export function ModalSala({
  aberto,
  unidade,
  sala,
  onCriar,
  onAtualizar,
  onFechar,
  acaoDaSalaCriada,
}: {
  aberto: boolean;
  unidade: number;
  /** Sem ela, sala nova. */
  sala?: Sala;
  onCriar: (payload: NovaSalaPayload) => Promise<Sala>;
  onAtualizar: (id: number, payload: { nome: string; tipo_sala: number }) => Promise<unknown>;
  onFechar: () => void;
  acaoDaSalaCriada?: AcaoDaSalaCriada;
}) {
  // Salvando, a janela não fecha por nenhum caminho: fechar e cadastrar de
  // novo com o primeiro pedido a caminho criaria a sala duas vezes.
  const [salvando, setSalvando] = useState(false);
  return (
    <Dialog open={aberto} onOpenChange={(proximo) => !proximo && !salvando && onFechar()}>
      <DialogContent
        className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-2xl"
        showCloseButton={!salvando}
      >
        <DialogHeader className="px-6 pt-6 pb-2">
          <DialogTitle>{sala ? `Editar ${sala.nome}` : "Nova sala"}</DialogTitle>
          <DialogDescription>
            {sala
              ? "Nome e tipo da sala. Os equipamentos são editados na própria sala."
              : "A sala entra na lista e nas próximas rondas da unidade."}
          </DialogDescription>
        </DialogHeader>
        {aberto && (
          <FormSala
            unidade={unidade}
            sala={sala}
            onCriar={onCriar}
            onAtualizar={onAtualizar}
            onFechar={onFechar}
            acaoDaSalaCriada={acaoDaSalaCriada}
            onSalvando={setSalvando}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Sala nova (com os equipamentos padrão do tipo sugeridos, que a pessoa
 * tira, identifica ou completa) ou edição do nome e do tipo de uma sala.
 * Os equipamentos de uma sala existente são editados na própria sala.
 */
function FormSala({
  unidade,
  sala,
  onCriar,
  onAtualizar,
  onFechar,
  acaoDaSalaCriada,
  onSalvando,
}: {
  unidade: number;
  sala?: Sala;
  onCriar: (payload: NovaSalaPayload) => Promise<Sala>;
  onAtualizar: (id: number, payload: { nome: string; tipo_sala: number }) => Promise<unknown>;
  onFechar: () => void;
  acaoDaSalaCriada?: AcaoDaSalaCriada;
  onSalvando: (salvando: boolean) => void;
}) {
  const { tiposSala, mensagemErro: erroTiposSala } = useTiposSalaManutencao(true);
  const { tiposEquipamento, mensagemErro: erroTiposEquipamento } = useTiposEquipamentoManutencao(!sala);
  const [nome, setNome] = useState(sala?.nome ?? "");
  const [tipoSala, setTipoSala] = useState(sala ? String(sala.tipo_sala) : "");
  const [equipamentos, setEquipamentos] = useState<LinhaEquipamento[]>([]);
  const [deFora, setDeFora] = useState<string[]>([]);
  const [salvando, setSalvandoAqui] = useState(false);
  function setSalvando(valor: boolean) {
    setSalvandoAqui(valor);
    onSalvando(valor);
  }

  // Na edição, o tipo atual continua na lista mesmo desativado.
  const opcoesTipoSala = (tiposSala ?? []).filter(
    (tipo) => tipo.ativo || tipo.id === sala?.tipo_sala,
  );

  function escolherTipoSala(valor: string) {
    setTipoSala(valor);
    if (sala) return;
    const sugestao = sugeridos(
      tiposSala?.find((tipo) => String(tipo.id) === valor),
      tiposEquipamento ?? [],
    );
    setEquipamentos(sugestao.linhas);
    setDeFora(sugestao.deFora);
  }

  // Uma linha por unidade, cada uma com a sua identificação (STC-1118).
  function incluirEquipamento(tipo: TipoEquipamento, quantidade: number) {
    setEquipamentos((atuais) => [
      ...atuais,
      ...Array.from({ length: quantidade }, () => ({
        chave: proximaChave++,
        tipo_equipamento: tipo.id,
        nome: tipo.nome,
        identificacao: "",
      })),
    ]);
  }

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!nome.trim() || !tipoSala) return;
    setSalvando(true);
    try {
      if (sala) {
        await onAtualizar(sala.id, { nome: nome.trim(), tipo_sala: Number(tipoSala) });
        toast.success("Sala atualizada.");
      } else {
        const criada = await onCriar({
          unidade,
          nome: nome.trim(),
          tipo_sala: Number(tipoSala),
          equipamentos: equipamentos.map((linha) => ({
            tipo_equipamento: linha.tipo_equipamento,
            identificacao: linha.identificacao.trim(),
          })),
        });
        const acao = acaoDaSalaCriada?.(criada);
        toast.success("Sala cadastrada.", acao ? { action: acao, duration: 10_000 } : undefined);
      }
      onFechar();
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="flex min-h-0 flex-1 flex-col">
      {/* A lista de equipamentos sugeridos rola aqui dentro; os botões ficam fixos. */}
      <fieldset
        disabled={salvando}
        className="scrollbar-discreta flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-4"
      >
        {/* Lado a lado no computador, um embaixo do outro no celular. */}
        <div className="grid gap-4 sm:grid-cols-2 sm:items-start">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="sala-nome">Nome da sala</Label>
          <Input
            id="sala-nome"
            value={nome}
            maxLength={120}
            onChange={(evento) => setNome(evento.target.value)}
            placeholder="Ex.: Consultório 2"
            className="h-9"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="sala-tipo">Tipo de sala</Label>
          {erroTiposSala || (!sala && erroTiposEquipamento) ? (
            <p className="text-[12.5px] text-destructive">{erroTiposSala ?? erroTiposEquipamento}</p>
          ) : !tiposSala || (!sala && !tiposEquipamento) ? (
            <Skeleton className="h-9 w-full" />
          ) : opcoesTipoSala.length === 0 ? (
            <p className="text-[12.5px] text-muted-foreground">
              Nenhum tipo de sala no catálogo. O Admin cadastra os tipos em Parâmetros de Manutenção.
            </p>
          ) : (
            <Select value={tipoSala} onValueChange={escolherTipoSala}>
              <SelectTrigger id="sala-tipo" className="h-9 w-full">
                <SelectValue placeholder="Escolha o tipo" />
              </SelectTrigger>
              <SelectContent position="popper">
                {opcoesTipoSala.map((tipo) => (
                  <SelectItem key={tipo.id} value={String(tipo.id)}>
                    {tipo.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <p className="text-[12px] text-muted-foreground">
            {sala
              ? "Trocar o tipo não muda os equipamentos já cadastrados na sala."
              : "Os equipamentos padrão do tipo entram sugeridos e podem ser ajustados antes de cadastrar."}
          </p>
        </div>
        </div>

        {!sala && tipoSala && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">Equipamentos</span>
            <p className="text-[12px] text-muted-foreground">
              Tire o que a sala não tem, identifique cada um (ex.: número de patrimônio) e inclua o
              que faltar.
            </p>
            {deFora.length > 0 && (
              <p className="rounded-md border border-amber-600/25 bg-amber-600/5 px-3 py-2 text-[12px] text-foreground">
                {deFora.length === 1
                  ? `${deFora[0]} está desativado no catálogo e ficou de fora.`
                  : `${deFora.join(", ")} estão desativados no catálogo e ficaram de fora.`}
              </p>
            )}
            {equipamentos.length === 0 ? (
              <p className="text-[12.5px] text-muted-foreground">Nenhum equipamento na lista.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {equipamentos.map((linha) => (
                  <li key={linha.chave} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate text-[13px]" title={linha.nome}>
                      {linha.nome}
                    </span>
                    <Input
                      aria-label={`Identificação de ${linha.nome}`}
                      value={linha.identificacao}
                      maxLength={120}
                      placeholder="Identificação (opcional)"
                      onChange={(evento) =>
                        setEquipamentos((atuais) =>
                          atuais.map((item) =>
                            item.chave === linha.chave
                              ? { ...item, identificacao: evento.target.value }
                              : item,
                          ),
                        )
                      }
                      className="h-8 w-40 sm:w-52"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Tirar ${linha.nome}`}
                      onClick={() =>
                        setEquipamentos((atuais) => atuais.filter((item) => item.chave !== linha.chave))
                      }
                      className="size-8 shrink-0"
                    >
                      <X aria-hidden className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="pt-1">
              <MenuIncluirEquipamento tipos={tiposEquipamento} onEscolher={incluirEquipamento} comQuantidade />
            </div>
          </div>
        )}
      </fieldset>

      <DialogFooter className="border-t border-border px-6 py-4">
        <Button type="button" variant="outline" disabled={salvando} onClick={onFechar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={salvando || !nome.trim() || !tipoSala}>
          {salvando ? "Salvando..." : sala ? "Salvar sala" : "Cadastrar sala"}
        </Button>
      </DialogFooter>
    </form>
  );
}
