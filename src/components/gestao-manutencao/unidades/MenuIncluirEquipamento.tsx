"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { MAXIMO_POR_INCLUSAO, ORDEM_CATEGORIA, ROTULO_CATEGORIA } from "@/lib/gestaoManutencao";
import type { TipoEquipamento } from "@/types/gestaoManutencao";

/**
 * Um botão só: abre os tipos de equipamento ativos, por categoria. Na sala,
 * escolhido o tipo, pede "Quantos?" (STC-1118): cada unidade é um equipamento
 * próprio, conferido um a um na ronda. Sem `comQuantidade` (o tipo de sala,
 * que lista cada tipo uma vez), escolher já inclui. Itens iguais conferidos juntos (ex.: Cadeiras)
 * são um tipo só no catálogo, incluído uma vez. "Ou estrutura": paredes,
 * piso e teto entram no catálogo como tipos de equipamento de Infraestrutura.
 *
 * Sem `<form>` próprio: o menu também fica dentro do formulário da Nova sala.
 */
export function MenuIncluirEquipamento({
  tipos,
  onEscolher,
  incluindo = false,
  comQuantidade = false,
}: {
  tipos: TipoEquipamento[] | undefined;
  /**
   * Inclui. Devolvendo `false` (a inclusão falhou), a linha do "Quantos?"
   * continua aberta, com o tipo e o número, para tentar de novo.
   */
  onEscolher: (tipo: TipoEquipamento, quantidade: number) => void | boolean | Promise<boolean>;
  incluindo?: boolean;
  comQuantidade?: boolean;
}) {
  const [escolhido, setEscolhido] = useState<TipoEquipamento | null>(null);
  const [quantidade, setQuantidade] = useState("1");
  // Muda a cada tipo escolhido, mesmo o mesmo de novo: o foco volta ao campo.
  const [escolha, setEscolha] = useState(0);
  const idDoAviso = useId();
  const campo = useRef<HTMLInputElement>(null);
  // Tipo escolhido neste menu: ao fechar, o foco fica no "Quantos?".
  const escolhidoAgora = useRef(false);

  // Escolhido o tipo, o foco vai para o "Quantos?", com o número selecionado
  // (digitar já troca). O menu, ao fechar, não devolve o foco ao botão.
  useEffect(() => {
    if (escolha === 0) return;
    // Depois de o menu terminar de fechar (ele tira o foco de onde estava).
    const espera = setTimeout(() => {
      campo.current?.focus();
      campo.current?.select();
    }, 0);
    return () => clearTimeout(espera);
  }, [escolha]);
  const ativos = (tipos ?? []).filter((tipo) => tipo.ativo);
  const grupos = ORDEM_CATEGORIA.map((categoria) => ({
    categoria,
    tipos: ativos
      .filter((tipo) => tipo.categoria === categoria)
      .toSorted((a, b) => a.nome.localeCompare(b.nome)),
  })).filter((grupo) => grupo.tipos.length > 0);

  const numero = Number(quantidade);
  const valida = Number.isInteger(numero) && numero >= 1 && numero <= MAXIMO_POR_INCLUSAO;

  async function confirmar() {
    if (!escolhido || !valida || incluindo) return;
    const incluiu = await onEscolher(escolhido, numero);
    if (incluiu !== false) setEscolhido(null);
  }

  return (
    <div className="flex flex-col gap-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={incluindo || !tipos || ativos.length === 0}
            title={tipos && ativos.length === 0 ? "Nenhum tipo ativo no catálogo" : undefined}
            className="w-fit"
          >
            <Plus aria-hidden className="size-3.5" />
            {incluindo ? "Incluindo..." : "Incluir equipamento ou estrutura"}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="min-w-56"
          onCloseAutoFocus={(evento) => {
            if (comQuantidade && escolhidoAgora.current) {
              evento.preventDefault();
              escolhidoAgora.current = false;
            }
          }}
        >
          {grupos.map((grupo) => (
            <DropdownMenuGroup key={grupo.categoria}>
              <DropdownMenuLabel className="text-[10.5px] font-bold tracking-wide text-muted-foreground uppercase">
                {ROTULO_CATEGORIA[grupo.categoria]}
              </DropdownMenuLabel>
              {grupo.tipos.map((tipo) => (
                <DropdownMenuItem
                  key={tipo.id}
                  onSelect={() => {
                    if (!comQuantidade) {
                      onEscolher(tipo, 1);
                      return;
                    }
                    escolhidoAgora.current = true;
                    setEscolhido(tipo);
                    setQuantidade("1");
                    setEscolha((atual) => atual + 1);
                  }}
                >
                  {tipo.nome}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {escolhido && (
        <div
          role="group"
          aria-label={`Incluir ${escolhido.nome}`}
          className="flex w-fit flex-wrap items-center gap-2 rounded-md border border-border bg-card px-3 py-2"
        >
          <span className="text-[13px] font-medium">{escolhido.nome}</span>
          <label className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
            Quantos?
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAXIMO_POR_INCLUSAO}
              value={quantidade}
              ref={campo}
              aria-invalid={!valida}
              aria-describedby={valida ? undefined : idDoAviso}
              onChange={(evento) => setQuantidade(evento.target.value)}
              onKeyDown={(evento) => {
                if (evento.key === "Enter") {
                  // Dentro da Nova sala, o Enter não envia o formulário da sala.
                  evento.preventDefault();
                  void confirmar();
                } else if (evento.key === "Escape") {
                  // Fecha só o "Quantos?": se um dia ficar dentro de um modal,
                  // o Esc não fecha o modal junto.
                  evento.stopPropagation();
                  setEscolhido(null);
                }
              }}
              className="h-8 w-16 text-[13px]"
            />
          </label>
          <Button type="button" size="sm" className="h-8" disabled={!valida || incluindo} onClick={() => void confirmar()}>
            Incluir
          </Button>
          <Button type="button" variant="ghost" size="sm" className="h-8" onClick={() => setEscolhido(null)}>
            Cancelar
          </Button>
          {!valida && (
            <p id={idDoAviso} role="alert" className="basis-full text-[12px] text-destructive">
              De 1 a {MAXIMO_POR_INCLUSAO} por vez.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
