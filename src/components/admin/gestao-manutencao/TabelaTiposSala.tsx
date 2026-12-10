"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { CabecalhoOrdenavel } from "@/components/CabecalhoOrdenavel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAlturaSemLinhaCortada } from "@/hooks/useAlturaSemLinhaCortada";
import {
  useTiposEquipamentoManutencao,
  useTiposSalaManutencao,
} from "@/hooks/useGestaoManutencao";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { extrairMensagemErro } from "@/lib/erros";
import { normalizarBusca, ROTA_UNIDADES } from "@/lib/gestaoManutencao";
import { ordenarPor, proximaOrdenacao, type Ordenacao } from "@/lib/ordenacao";
import { cn } from "@/lib/utils";
import type { TipoSala, TipoSalaPayload } from "@/types/gestaoManutencao";
import { CatalogoNoCelular } from "./CatalogoNoCelular";
import { FormTipoSala } from "./FormTipoSala";

const FILTROS_SITUACAO = ["todos", "ativos", "inativos"] as const;
type FiltroSituacao = (typeof FILTROS_SITUACAO)[number];
const ROTULO_SITUACAO: Record<FiltroSituacao, string> = {
  todos: "Todos",
  ativos: "Ativos",
  inativos: "Inativos",
};

type Campo = "nome" | "equipamentos" | "status";

function totalDeEquipamentos(tipo: TipoSala) {
  return tipo.equipamentos_padrao.length;
}

const CHAVES: Record<Campo, (tipo: TipoSala) => string | number> = {
  nome: (tipo) => tipo.nome,
  equipamentos: totalDeEquipamentos,
  status: (tipo) => (tipo.ativo ? 0 : 1),
};

/**
 * Tipos de sala do catálogo, com os equipamentos que uma sala nova do tipo
 * já sugere (Detalhe da Unidade, aba Salas e equipamentos).
 */
export function TabelaTiposSala() {
  const { tiposSala, isLoading, mensagemErro, recarregar, gravar } = useTiposSalaManutencao(true);
  // Para saber quais equipamentos padrão estão desativados no catálogo.
  const { tiposEquipamento, mensagemErro: erroTiposEquipamento } =
    useTiposEquipamentoManutencao(true);
  const { refPai, refTabela, maxHeight } = useAlturaSemLinhaCortada();
  const ehMobile = useMediaQuery("(max-width: 639px)");
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState<FiltroSituacao>("ativos");
  const [ordenacao, setOrdenacao] = useState<Ordenacao<Campo> | null>(null);
  const [editando, setEditando] = useState<TipoSala | "novo" | null>(null);

  const equipamentoAtivo = useMemo(
    () => new Map((tiposEquipamento ?? []).map((tipo) => [tipo.id, tipo.ativo])),
    [tiposEquipamento],
  );

  const visiveis = useMemo(() => {
    const termo = normalizarBusca(busca.trim());
    const filtrados = (tiposSala ?? []).filter(
      (tipo) =>
        (situacao === "todos" || tipo.ativo === (situacao === "ativos")) &&
        (!termo || normalizarBusca(tipo.nome).includes(termo)),
    );
    return ordenacao
      ? ordenarPor(filtrados, ordenacao, CHAVES)
      : filtrados.toSorted(
          (a, b) => Number(!a.ativo) - Number(!b.ativo) || a.nome.localeCompare(b.nome),
        );
  }, [tiposSala, busca, situacao, ordenacao]);

  function ordenarPelaColuna(campo: Campo) {
    setOrdenacao((atual) => proximaOrdenacao(atual, campo));
  }

  // Um erro ao gravar costuma vir de dado velho (outra pessoa mudou o tipo
  // enquanto o diálogo estava aberto): a lista recarrega para a próxima
  // tentativa partir do que está gravado.
  async function gravarERecarregarNoErro(id: number | null, payload: TipoSalaPayload) {
    try {
      return await gravar(id, payload);
    } catch (falha) {
      recarregar();
      throw falha;
    }
  }

  async function alternarAtivo(tipo: TipoSala) {
    try {
      await gravar(tipo.id, { ativo: !tipo.ativo });
      toast.success(
        tipo.ativo
          ? `${tipo.nome} desativado. As salas já cadastradas continuam como estão.`
          : `${tipo.nome} ativado.`,
        tipo.ativo
          ? {
              action: {
                label: "Desfazer",
                onClick: () =>
                  void gravar(tipo.id, { ativo: true }).catch((falha) =>
                    toast.error(extrairMensagemErro(falha)),
                  ),
              },
            }
          : undefined,
      );
    } catch (erro) {
      toast.error(extrairMensagemErro(erro));
    }
  }

  const formulario = (
    <FormTipoSala
      aberto={editando !== null}
      tipo={editando === "novo" ? null : editando}
      tiposEquipamento={tiposEquipamento}
      erroTiposEquipamento={erroTiposEquipamento}
      onFechar={() => setEditando(null)}
      onGravar={gravarERecarregarNoErro}
      onAlternarAtivo={
        ehMobile && editando && editando !== "novo"
          ? () => {
              setEditando(null);
              void alternarAtivo(editando);
            }
          : undefined
      }
    />
  );

  // No celular (STC-1275): cartões por nome, com quantos equipamentos a sala
  // nova traz (quais são, aparece ao tocar), e os inativos recolhidos no fim.
  if (ehMobile) {
    const termo = normalizarBusca(busca.trim());
    const daBusca = (tiposSala ?? [])
      .filter((tipo) => !termo || normalizarBusca(tipo.nome).includes(termo))
      .toSorted((a, b) => a.nome.localeCompare(b.nome));
    return (
      <div className="flex min-w-0 flex-col">
        {mensagemErro ? (
          <div className="flex flex-col items-start gap-2 text-sm text-destructive">
            Não foi possível carregar os tipos de sala: {mensagemErro}
            <Button size="sm" variant="outline" onClick={recarregar}>
              Tentar novamente
            </Button>
          </div>
        ) : isLoading || !tiposSala ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : (
          <CatalogoNoCelular
            rotulo="Tipos de sala"
            busca={busca}
            onBuscar={setBusca}
            ajuda={
              <p>
                Modelos usados ao cadastrar as salas de cada unidade: ao criar uma sala em{" "}
                <Link
                  href={ROTA_UNIDADES}
                  className="font-medium text-foreground underline underline-offset-2"
                >
                  Unidades
                </Link>{" "}
                e escolher o tipo, a lista dela já vem preenchida com o que está aqui. Mudar um
                tipo não altera as salas que já existem.
              </p>
            }
            onNovo={() => setEditando("novo")}
            itens={daBusca.map((tipo) => {
              const total = totalDeEquipamentos(tipo);
              return {
                id: tipo.id,
                nome: tipo.nome,
                ativo: tipo.ativo,
                detalhe:
                  total === 0
                    ? "Vem vazia"
                    : `Vem com ${total} ${total === 1 ? "equipamento" : "equipamentos"}`,
              };
            })}
            onAbrir={(id) => setEditando(tiposSala.find((tipo) => tipo.id === id) ?? null)}
            semResultado={
              tiposSala.length === 0
                ? "Nenhum tipo de sala ainda. Crie um (ex.: Consultório) com o que essas salas costumam ter."
                : "Nenhum tipo de sala encontrado."
            }
          />
        )}
        {formulario}
      </div>
    );
  }

  return (
    <div ref={refPai} className="flex h-full min-h-0 min-w-0 flex-col">
      {/* Sem título: a aba logo acima já diz o que é. */}
      <p className="pb-3 text-sm text-muted-foreground">
        Modelos usados ao cadastrar as salas de cada unidade: ao criar uma sala em{" "}
        <Link
          href={ROTA_UNIDADES}
          className="font-medium text-foreground underline underline-offset-2 hover:text-secondary"
        >
          Unidades
        </Link>{" "}
        e escolher o tipo, a lista dela já vem preenchida com o que está aqui. Mudar um tipo não
        altera as salas que já existem.
      </p>

      <div className="flex flex-wrap items-center gap-2 pb-3">
        <div className="relative w-full sm:w-64">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={busca}
            onChange={(evento) => setBusca(evento.target.value)}
            placeholder="Buscar pelo nome"
            aria-label="Buscar tipo de sala"
            className="h-8 pl-8"
          />
        </div>
        <Select value={situacao} onValueChange={(valor) => setSituacao(valor as FiltroSituacao)}>
          <SelectTrigger size="sm" className="h-8 w-full sm:w-auto" aria-label="Status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTROS_SITUACAO.map((valor) => (
              <SelectItem key={valor} value={valor}>
                {ROTULO_SITUACAO[valor]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button className="ml-auto shrink-0" onClick={() => setEditando("novo")}>
          <Plus className="size-4" />
          Novo tipo de sala
        </Button>
      </div>

      {mensagemErro ? (
        <div className="flex items-center gap-3 text-sm text-destructive">
          Não foi possível carregar os tipos de sala: {mensagemErro}
          <Button size="sm" variant="outline" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      ) : isLoading || !tiposSala ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : tiposSala.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
          Nenhum tipo de sala ainda. Crie um (ex.: Consultório) com o que essas salas costumam ter;
          ele vai aparecer na hora de cadastrar as salas em Unidades.
        </p>
      ) : visiveis.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum tipo de sala encontrado com esses filtros.
        </p>
      ) : (
        <div
          ref={refTabela}
          style={ehMobile ? undefined : { maxHeight }}
          className={cn(
            // Sem flex-1: a moldura termina na última linha e só rola quando as
            // linhas não cabem (altura de useAlturaSemLinhaCortada).
            "scrollbar-discreta scroll-fade-x min-h-0 min-w-0 overflow-x-auto rounded-lg border border-border",
            !ehMobile && "overflow-y-auto",
          )}
        >
          <table aria-label="Tipos de sala" className="w-full min-w-[720px] text-left text-sm">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-border bg-muted text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <CabecalhoOrdenavel
                  campo="nome"
                  rotulo="Nome"
                  ordenacao={ordenacao}
                  onOrdenar={ordenarPelaColuna}
                  className="sticky left-0 z-20 bg-muted px-4 py-2.5"
                />
                <CabecalhoOrdenavel
                  campo="equipamentos"
                  rotulo="Sala nova já vem com"
                  ordenacao={ordenacao}
                  onOrdenar={ordenarPelaColuna}
                  className="px-4 py-2.5"
                />
                <CabecalhoOrdenavel
                  campo="status"
                  rotulo="Status"
                  ordenacao={ordenacao}
                  onOrdenar={ordenarPelaColuna}
                  className="px-4 py-2.5"
                />
                <th className="px-4 py-2.5">Ações</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((tipo) => (
                <tr key={tipo.id} className="border-b border-border last:border-0">
                  <td
                    className={cn(
                      "sticky left-0 z-[1] bg-background px-4 py-2.5 font-medium",
                      tipo.ativo ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {tipo.nome}
                  </td>
                  <td className="px-4 py-2.5">
                    {tipo.equipamentos_padrao.length === 0 ? (
                      <span className="text-muted-foreground/50">Nenhum</span>
                    ) : (
                      <ul className="flex flex-wrap gap-1">
                        {tipo.equipamentos_padrao.map((padrao) => {
                          const desativado = equipamentoAtivo.get(padrao.tipo_equipamento) === false;
                          return (
                            <li key={padrao.tipo_equipamento}>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "font-normal",
                                  desativado && "text-muted-foreground line-through",
                                )}
                                title={
                                  desativado
                                    ? "Desativado no catálogo: não é sugerido em sala nova"
                                    : undefined
                                }
                              >
                                {padrao.tipo_equipamento_nome}
                              </Badge>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <Badge variant={tipo.ativo ? "success" : "muted"}>
                        {tipo.ativo ? "Ativo" : "Inativo"}
                      </Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`${tipo.ativo ? "Desativar" : "Ativar"} ${tipo.nome}`}
                        onClick={() => void alternarAtivo(tipo)}
                      >
                        {tipo.ativo ? "Desativar" : "Ativar"}
                      </Button>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Editar ${tipo.nome}`}
                      onClick={() => setEditando(tipo)}
                    >
                      Editar
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formulario}
    </div>
  );
}
