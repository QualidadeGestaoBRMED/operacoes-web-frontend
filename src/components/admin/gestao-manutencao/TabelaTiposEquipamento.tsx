"use client";

import { useMemo, useState } from "react";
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
import { useTiposEquipamentoManutencao } from "@/hooks/useGestaoManutencao";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { extrairMensagemErro } from "@/lib/erros";
import {
  normalizarBusca,
  ORDEM_CATEGORIA,
  ROTULO_CATEGORIA,
  rotuloDaVersao,
} from "@/lib/gestaoManutencao";
import { ordenarPor, proximaOrdenacao, type Ordenacao } from "@/lib/ordenacao";
import { cn } from "@/lib/utils";
import type { TipoEquipamento, TipoEquipamentoPayload } from "@/types/gestaoManutencao";
import { ItensDeVerificacao } from "@/components/gestao-manutencao/ItensDeVerificacao";
import { CatalogoNoCelular } from "./CatalogoNoCelular";
import { FormTipoEquipamento } from "./FormTipoEquipamento";

const FILTROS_SITUACAO = ["todos", "ativos", "inativos"] as const;
type FiltroSituacao = (typeof FILTROS_SITUACAO)[number];
const ROTULO_SITUACAO: Record<FiltroSituacao, string> = {
  todos: "Todos",
  ativos: "Ativos",
  inativos: "Inativos",
};

type Campo = "nome" | "categoria" | "itens" | "versao" | "status";

const CHAVES: Record<Campo, (tipo: TipoEquipamento) => string | number> = {
  nome: (tipo) => tipo.nome,
  // Na ordem das categorias do módulo, não alfabética.
  categoria: (tipo) => ORDEM_CATEGORIA.indexOf(tipo.categoria),
  itens: (tipo) => tipo.itens.length,
  versao: (tipo) => tipo.itens_alterados_em ?? "",
  status: (tipo) => (tipo.ativo ? 0 : 1),
};

/**
 * Tipos de equipamento do catálogo, com a categoria e o checklist que a
 * ronda cobra. Só o Admin chega aqui (Parâmetros de Manutenção).
 */
export function TabelaTiposEquipamento() {
  const { tiposEquipamento, isLoading, mensagemErro, recarregar, gravar } =
    useTiposEquipamentoManutencao(true);
  const { refPai, refTabela, maxHeight } = useAlturaSemLinhaCortada();
  const ehMobile = useMediaQuery("(max-width: 639px)");
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState<string>("todas");
  const [situacao, setSituacao] = useState<FiltroSituacao>("ativos");
  const [ordenacao, setOrdenacao] = useState<Ordenacao<Campo> | null>(null);
  // null: fechado; "novo": cadastro; tipo: edição.
  const [editando, setEditando] = useState<TipoEquipamento | "novo" | null>(null);

  const visiveis = useMemo(() => {
    const termo = normalizarBusca(busca.trim());
    const filtrados = (tiposEquipamento ?? []).filter(
      (tipo) =>
        (categoria === "todas" || tipo.categoria === categoria) &&
        (situacao === "todos" || tipo.ativo === (situacao === "ativos")) &&
        (!termo || normalizarBusca(tipo.nome).includes(termo)),
    );
    // Sem coluna escolhida: por nome, ativos antes dos inativos.
    return ordenacao
      ? ordenarPor(filtrados, ordenacao, CHAVES)
      : filtrados.toSorted(
          (a, b) => Number(!a.ativo) - Number(!b.ativo) || a.nome.localeCompare(b.nome),
        );
  }, [tiposEquipamento, busca, categoria, situacao, ordenacao]);

  // Um erro ao gravar costuma vir de dado velho (outra pessoa mudou o tipo
  // enquanto o diálogo estava aberto): a lista recarrega para a próxima
  // tentativa partir do que está gravado.
  async function gravarERecarregarNoErro(id: number | null, payload: TipoEquipamentoPayload) {
    try {
      return await gravar(id, payload);
    } catch (falha) {
      recarregar();
      throw falha;
    }
  }

  async function alternarAtivo(tipo: TipoEquipamento) {
    try {
      await gravar(tipo.id, { ativo: !tipo.ativo });
      toast.success(
        tipo.ativo
          ? `${tipo.nome} desativado. Sai das sugestões e não entra em sala nova.`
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
    <FormTipoEquipamento
      aberto={editando !== null}
      tipo={editando === "novo" ? null : editando}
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

  // No celular (STC-1275): cartões por nome, fichas de categoria que filtram
  // e os inativos recolhidos no fim, em vez da tabela que rola para o lado.
  if (ehMobile) {
    const termo = normalizarBusca(busca.trim());
    const daBusca = (tiposEquipamento ?? [])
      .filter((tipo) => !termo || normalizarBusca(tipo.nome).includes(termo))
      .toSorted((a, b) => a.nome.localeCompare(b.nome));
    const daCategoria = daBusca.filter(
      (tipo) => categoria === "todas" || tipo.categoria === categoria,
    );
    // A ficha conta os ativos, os cartões à vista; os inativos têm a
    // própria contagem no fim da lista.
    const ativosDaBusca = daBusca.filter((tipo) => tipo.ativo);
    const fichas = [
      { valor: "todas", rotulo: "Todos", quantidade: ativosDaBusca.length },
      ...ORDEM_CATEGORIA.map((valor) => ({
        valor,
        rotulo: ROTULO_CATEGORIA[valor],
        quantidade: ativosDaBusca.filter((tipo) => tipo.categoria === valor).length,
      })).filter((ficha) => ficha.quantidade > 0 || ficha.valor === categoria),
    ];
    return (
      <div className="flex min-w-0 flex-col">
        {mensagemErro ? (
          <div className="flex flex-col items-start gap-2 text-sm text-destructive">
            Não foi possível carregar os equipamentos: {mensagemErro}
            <Button size="sm" variant="outline" onClick={recarregar}>
              Tentar novamente
            </Button>
          </div>
        ) : isLoading || !tiposEquipamento ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : (
          <CatalogoNoCelular
            rotulo="Equipamentos"
            busca={busca}
            onBuscar={setBusca}
            ajuda={
              <p>
                O que a ronda verifica em cada sala: equipamentos e também a estrutura, como
                paredes, piso e teto (categoria Infraestrutura).
              </p>
            }
            onNovo={() => setEditando("novo")}
            fichas={
              <div role="group" aria-label="Categoria" className="flex flex-wrap gap-1.5">
                {fichas.map((ficha) => (
                  <button
                    key={ficha.valor}
                    type="button"
                    aria-pressed={categoria === ficha.valor}
                    onClick={() => setCategoria(ficha.valor)}
                    className={cn(
                      "flex h-9 items-center gap-1.5 rounded-full border border-input bg-card px-3.5 text-[13px] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      categoria === ficha.valor && "border-primary bg-primary text-primary-foreground",
                    )}
                  >
                    {ficha.rotulo}
                    <span className="font-bold tabular-nums">{ficha.quantidade}</span>
                  </button>
                ))}
              </div>
            }
            itens={daCategoria.map((tipo) => ({
              id: tipo.id,
              nome: tipo.nome,
              ativo: tipo.ativo,
              detalhe: (
                <>
                  {ROTULO_CATEGORIA[tipo.categoria]} ·{" "}
                  {tipo.itens.length === 0 ? (
                    <span className="text-amber-700">nenhum item de verificação</span>
                  ) : (
                    `${tipo.itens.length} ${tipo.itens.length === 1 ? "item" : "itens"} de verificação`
                  )}
                </>
              ),
            }))}
            onAbrir={(id) => setEditando(tiposEquipamento.find((tipo) => tipo.id === id) ?? null)}
            semResultado={
              tiposEquipamento.length === 0
                ? "Nenhum equipamento cadastrado ainda."
                : "Nenhum equipamento encontrado."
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
        O que a ronda verifica em cada sala: equipamentos e também a estrutura, como paredes, piso
        e teto (categoria Infraestrutura).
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
            aria-label="Buscar equipamento ou estrutura"
            className="h-8 pl-8"
          />
        </div>
        <Select value={categoria} onValueChange={setCategoria}>
          <SelectTrigger size="sm" className="h-8 w-full sm:w-auto" aria-label="Categoria">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as categorias</SelectItem>
            {ORDEM_CATEGORIA.map((valor) => (
              <SelectItem key={valor} value={valor}>
                {ROTULO_CATEGORIA[valor]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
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
          Novo equipamento ou estrutura
        </Button>
      </div>

      {mensagemErro ? (
        <div className="flex items-center gap-3 text-sm text-destructive">
          Não foi possível carregar os equipamentos e a estrutura: {mensagemErro}
          <Button size="sm" variant="outline" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      ) : isLoading || !tiposEquipamento ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : tiposEquipamento.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum tipo cadastrado ainda.
        </p>
      ) : visiveis.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhum tipo encontrado com esses filtros.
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
          <table aria-label="Equipamentos e estrutura" className="w-full min-w-[760px] text-left text-sm">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-border bg-muted text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <CabecalhoOrdenavel
                  campo="nome"
                  rotulo="Nome"
                  ordenacao={ordenacao}
                  onOrdenar={(campo) => setOrdenacao((atual) => proximaOrdenacao(atual, campo))}
                  className="sticky left-0 z-20 bg-muted px-4 py-2.5"
                />
                <CabecalhoOrdenavel
                  campo="categoria"
                  rotulo="Categoria"
                  ordenacao={ordenacao}
                  onOrdenar={(campo) => setOrdenacao((atual) => proximaOrdenacao(atual, campo))}
                  className="px-4 py-2.5"
                />
                <CabecalhoOrdenavel
                  campo="itens"
                  rotulo="Itens de verificação"
                  ordenacao={ordenacao}
                  onOrdenar={(campo) => setOrdenacao((atual) => proximaOrdenacao(atual, campo))}
                  className="px-4 py-2.5"
                />
                <CabecalhoOrdenavel
                  campo="versao"
                  rotulo="Versão dos itens"
                  ordenacao={ordenacao}
                  onOrdenar={(campo) => setOrdenacao((atual) => proximaOrdenacao(atual, campo))}
                  className="px-4 py-2.5"
                />
                <CabecalhoOrdenavel
                  campo="status"
                  rotulo="Status"
                  ordenacao={ordenacao}
                  onOrdenar={(campo) => setOrdenacao((atual) => proximaOrdenacao(atual, campo))}
                  className="px-4 py-2.5"
                />
                <th className="px-4 py-2.5">Ações</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((tipo) => {
                const versao = rotuloDaVersao(tipo.itens_alterados_em);
                return (
                  <tr key={tipo.id} className="border-b border-border last:border-0">
                    <td
                      className={cn(
                        "sticky left-0 z-[1] bg-background px-4 py-2.5 font-medium",
                        tipo.ativo ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {tipo.nome}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {ROTULO_CATEGORIA[tipo.categoria]}
                    </td>
                    <td className="px-4 py-2.5">
                      {tipo.itens.length === 0 ? (
                        <span className="text-amber-700 dark:text-amber-400">Nenhum item</span>
                      ) : (
                        // -ml-1: o botão tem px-1; o texto fica alinhado ao cabeçalho.
                        <div className="-ml-1">
                          <ItensDeVerificacao nome={tipo.nome} itens={tipo.itens} curto alinhar="start" />
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground tabular-nums">
                      {versao ?? <span className="text-muted-foreground/50">—</span>}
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
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {formulario}
    </div>
  );
}
