"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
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
import { useUnidadesManutencao } from "@/hooks/useGestaoManutencao";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { ordenarUnidades, type CampoOrdenavelUnidades } from "@/lib/gestaoManutencao";
import { proximaOrdenacao, type Ordenacao } from "@/lib/ordenacao";
import { cn } from "@/lib/utils";
import type { UnidadeManutencao } from "@/types/gestaoManutencao";
import { DetalheUnidadeModal } from "./DetalheUnidadeModal";
import { TabelaUnidades } from "./TabelaUnidades";

function numeroDaUrl(valor: string | null): number | null {
  if (!valor || !/^\d+$/.test(valor)) return null;
  return Number(valor);
}

type Situacao = "todas" | "sem_perfil" | "com_ocorrencias";

const OPCOES_SITUACAO: { valor: Situacao; rotulo: string }[] = [
  { valor: "todas", rotulo: "Todas as unidades" },
  { valor: "sem_perfil", rotulo: "Sem perfil" },
  { valor: "com_ocorrencias", rotulo: "Com ocorrências abertas" },
];

function naSituacao(unidade: UnidadeManutencao, situacao: Situacao): boolean {
  if (situacao === "sem_perfil") return !unidade.perfil;
  if (situacao === "com_ocorrencias") return unidade.ocorrencias_abertas > 0;
  return true;
}

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/**
 * Tela Unidades: o perfil de manutenção de cada unidade que a pessoa vê e o
 * resumo das rondas e ocorrências. A linha abre o Detalhe da Unidade pela
 * URL (?unidade=<id>), como o colaborador no Gestão RH.
 */
export function PainelUnidades() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { unidades, carregandoPrimeiraVez, mensagemErro, recarregar } = useUnidadesManutencao();
  const [busca, setBusca] = useState("");
  const [situacao, setSituacao] = useState<Situacao>("todas");
  const [ordenacao, setOrdenacao] = useState<Ordenacao<CampoOrdenavelUnidades> | null>(null);
  const ehMobile = useMediaQuery("(max-width: 639px)");

  const linhas = useMemo(() => {
    const termo = normalizar(busca.trim());
    const filtradas = (unidades ?? []).filter(
      (unidade) =>
        naSituacao(unidade, situacao) &&
        (!termo ||
          normalizar(unidade.nome).includes(termo) ||
          normalizar(unidade.responsavel?.nome ?? "").includes(termo)),
    );
    return ordenarUnidades(filtradas, ordenacao);
  }, [unidades, busca, situacao, ordenacao]);
  // Na implantação, o que falta configurar: unidades ativas com perfil.
  const ativas = (unidades ?? []).filter((unidade) => unidade.ativa);
  const comPerfil = ativas.filter((unidade) => unidade.perfil).length;

  const comDuracaoSuspeita = (unidades ?? []).some((unidade) => unidade.pode_gerir);
  const unidadeAberta = numeroDaUrl(searchParams.get("unidade"));

  function abrir(unidade: UnidadeManutencao) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("unidade", String(unidade.id));
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  function fechar() {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("unidade");
    router.replace(params.toString() ? `${pathname}?${params.toString()}` : pathname, {
      scroll: false,
    });
  }

  return (
    <div className={cn("flex h-full min-h-0 flex-col", ehMobile && "overflow-y-auto")}>
      {mensagemErro && !unidades ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-sm text-destructive">
          Não foi possível carregar as unidades: {mensagemErro}
          <Button type="button" variant="outline" size="sm" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 px-4 py-4 sm:px-7">
            <div className="relative min-w-[180px] flex-1 sm:max-w-sm">
              <Label htmlFor="busca-unidades-manutencao" className="sr-only">
                Buscar unidade
              </Label>
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                id="busca-unidades-manutencao"
                value={busca}
                onChange={(evento) => setBusca(evento.target.value)}
                placeholder="Buscar por unidade ou responsável..."
                className="h-9 pl-9"
              />
            </div>
            <Select value={situacao} onValueChange={(valor) => setSituacao(valor as Situacao)}>
              <SelectTrigger size="sm" className="h-8 w-full sm:w-auto" aria-label="Situação">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {OPCOES_SITUACAO.map((opcao) => (
                  <SelectItem key={opcao.valor} value={opcao.valor}>
                    {opcao.rotulo}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {unidades && ativas.length > 0 && (
              <p className="text-[12px] text-muted-foreground sm:ml-auto">
                {comPerfil} de {ativas.length} {ativas.length === 1 ? "unidade ativa" : "unidades ativas"}{" "}
                com perfil de manutenção
              </p>
            )}
          </div>

          {mensagemErro && (
            <div
              role="alert"
              className="mx-4 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[12.5px] text-destructive sm:mx-7"
            >
              Não foi possível atualizar as unidades; os dados abaixo podem estar desatualizados.
              <Button type="button" variant="outline" size="sm" onClick={recarregar}>
                Tentar novamente
              </Button>
            </div>
          )}

          <TabelaUnidades
            unidades={linhas}
            carregandoPrimeiraVez={carregandoPrimeiraVez}
            comDuracaoSuspeita={comDuracaoSuspeita}
            ordenacao={ordenacao}
            onOrdenar={(campo) => setOrdenacao((atual) => proximaOrdenacao(atual, campo))}
            rolagemNaPagina={ehMobile}
            onAbrir={abrir}
          />
        </>
      )}

      <DetalheUnidadeModal unidadeId={unidadeAberta} onFechar={fechar} />
    </div>
  );
}
