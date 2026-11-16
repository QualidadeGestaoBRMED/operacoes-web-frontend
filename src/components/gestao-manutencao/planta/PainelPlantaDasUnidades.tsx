"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useUnidadeManutencao, useUnidadesManutencao } from "@/hooks/useGestaoManutencao";
import { rotaDaPlantaDaUnidade, rotaDaUnidade } from "@/lib/gestaoManutencao";
import { ToggleListaPlanta } from "../unidades/ToggleListaPlanta";
import { VisaoPlanta } from "./VisaoPlanta";

// A última unidade vista na Planta, para voltar nela (conveniência deste
// navegador; a URL manda).
const CHAVE_ULTIMA_UNIDADE = "atlas.manutencao.planta.unidade";

function lerUltima(): number | null {
  try {
    const valor = window.localStorage.getItem(CHAVE_ULTIMA_UNIDADE);
    return valor && /^\d+$/.test(valor) ? Number(valor) : null;
  } catch {
    return null;
  }
}

function guardarUltima(id: number) {
  try {
    window.localStorage.setItem(CHAVE_ULTIMA_UNIDADE, String(id));
  } catch {
    // Sem armazenamento (navegação privada): só não lembra.
  }
}

/**
 * Visão Planta da tela Unidades (STC-1098), para quem vê várias unidades:
 * a planta de uma unidade por vez, escolhida no seletor. Quem vê uma
 * unidade só vai direto para a página dela.
 */
export function PainelPlantaDasUnidades() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { unidades, mensagemErro, recarregar } = useUnidadesManutencao();
  const ativas = useMemo(
    () =>
      (unidades ?? [])
        .filter((unidade) => unidade.ativa)
        .toSorted((a, b) => a.nome.localeCompare(b.nome)),
    [unidades],
  );
  const daUrl = Number(searchParams.get("unidade")) || null;
  const escolhida = ativas.find((unidade) => unidade.id === daUrl) ?? null;

  // Sem unidade válida na URL: a última vista neste navegador ou a primeira
  // da lista. Uma unidade só: a página dela.
  useEffect(() => {
    if (!unidades) return;
    if (unidades.length === 1) {
      router.replace(rotaDaUnidade(unidades[0].id));
      return;
    }
    if (escolhida || ativas.length === 0) return;
    const ultima = lerUltima();
    const destino = ativas.find((unidade) => unidade.id === ultima) ?? ativas[0];
    // A unidade do endereço (link antigo, desativada ou fora do alcance)
    // não é trocada em silêncio: a tela diz que mostra outra.
    if (daUrl !== null) {
      toast.info(`A unidade do endereço não está disponível. Mostrando ${destino.nome}.`);
    }
    router.replace(rotaDaPlantaDaUnidade(destino.id));
  }, [unidades, escolhida, ativas, router, daUrl]);

  useEffect(() => {
    if (escolhida) guardarUltima(escolhida.id);
  }, [escolhida]);

  const {
    unidade,
    mensagemErro: erroDaUnidade,
    recarregar: recarregarUnidade,
  } = useUnidadeManutencao(escolhida?.id ?? null);

  return (
    <div className="scrollbar-discreta flex h-full min-h-0 flex-col overflow-y-auto">
      <ToggleListaPlanta ativo="planta">
        {ativas.length > 0 && (
          <Select
            // Sempre controlado: "" mostra o texto de espera até a unidade vir.
            value={escolhida ? String(escolhida.id) : ""}
            onValueChange={(valor) => router.replace(rotaDaPlantaDaUnidade(Number(valor)))}
          >
            <SelectTrigger size="sm" className="h-8 w-full sm:w-72" aria-label="Unidade">
              <SelectValue placeholder="Escolha a unidade" />
            </SelectTrigger>
            <SelectContent position="popper">
              {ativas.map((item) => (
                <SelectItem key={item.id} value={String(item.id)}>
                  {item.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {escolhida && (
          <Link
            href={rotaDaUnidade(escolhida.id)}
            className="text-[12.5px] font-medium text-secondary hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
          >
            Abrir a unidade →
          </Link>
        )}
      </ToggleListaPlanta>

      <div className="flex min-h-0 flex-1 flex-col px-4 py-4 sm:px-7">
        {mensagemErro && !unidades ? (
          <div className="flex flex-col items-center gap-3 py-10 text-sm text-destructive">
            Não foi possível carregar as unidades: {mensagemErro}
            <Button type="button" variant="outline" size="sm" onClick={recarregar}>
              Tentar novamente
            </Button>
          </div>
        ) : unidades && ativas.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Nenhuma unidade ativa no módulo.
          </p>
        ) : erroDaUnidade && unidade?.id !== escolhida?.id ? (
          // Sem isso, a falha ao carregar a unidade deixava o esqueleto para
          // sempre na tela.
          <div className="flex flex-col items-center gap-3 py-10 text-sm text-destructive">
            Não foi possível carregar a unidade: {erroDaUnidade}
            <Button type="button" variant="outline" size="sm" onClick={recarregarUnidade}>
              Tentar novamente
            </Button>
          </div>
        ) : !unidade || unidade.id !== escolhida?.id ? (
          <Skeleton className="h-80 w-full rounded-lg" />
        ) : (
          <VisaoPlanta
            key={unidade.id}
            unidade={unidade}
            onVerNaLista={() => router.push(`${rotaDaUnidade(unidade.id)}?aba=salas`)}
          />
        )}
      </div>
    </div>
  );
}
