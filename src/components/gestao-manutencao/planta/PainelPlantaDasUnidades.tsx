"use client";

import { useEffect, useMemo } from "react";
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
import { useUnidadesManutencao } from "@/hooks/useGestaoManutencao";
import { rotaDaPlantaDaUnidade, rotaDaUnidade } from "@/lib/gestaoManutencao";
import { PaginaUnidade } from "../unidade/PaginaUnidade";
import { ToggleListaPlanta } from "../unidades/ToggleListaPlanta";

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
 * Visão Planta da tela Unidades (STC-1098), a padrão, para quem vê várias
 * unidades: a página da unidade escolhida no seletor (resumo, perfil,
 * rondas, planta e salas), uma por vez. Quem vê uma unidade só vai direto
 * para a página dela.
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

  return (
    // A rolagem fica na página da unidade, abaixo do seletor.
    <div className="flex h-full min-h-0 flex-col">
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
      </ToggleListaPlanta>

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
      ) : escolhida ? (
        <div className="min-h-0 flex-1">
          {/* Trocar de unidade troca a página inteira (aba, andar, zoom). */}
          <PaginaUnidade key={escolhida.id} unidadeId={escolhida.id} noSeletor />
        </div>
      ) : (
        // As unidades carregando, ou a escolha indo para o endereço.
        <div className="px-4 py-5 sm:px-7">
          <Skeleton className="h-80 w-full rounded-lg" />
        </div>
      )}
    </div>
  );
}
