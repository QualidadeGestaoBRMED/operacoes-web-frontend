"use client";

import { useEffect } from "react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useUnidadeManutencao } from "@/hooks/useGestaoManutencao";
import type { ResponsavelPayload } from "@/types/gestaoManutencao";

/** "usuario:12" ou "prestador:3": um valor só para o Select. */
export type ValorResponsavel = string;

export function valorDoResponsavel(tipo: "usuario" | "prestador", id: number): ValorResponsavel {
  return `${tipo}:${id}`;
}

/** O par que a API espera: o escolhido preenchido, o outro vazio. */
export function payloadDoResponsavel(valor: ValorResponsavel): ResponsavelPayload {
  const [tipo, id] = valor.split(":");
  return tipo === "prestador"
    ? { responsavel_prestador: Number(id), responsavel_usuario: null }
    : { responsavel_usuario: Number(id), responsavel_prestador: null };
}

/**
 * Responsável pela ronda: os profissionais vinculados à unidade e os
 * prestadores que a atendem, as mesmas opções do perfil de manutenção.
 */
export function CampoResponsavel({
  id,
  unidadeId,
  valor,
  onChange,
  atual,
}: {
  id: string;
  unidadeId: number | null;
  valor: ValorResponsavel;
  onChange: (valor: ValorResponsavel) => void;
  /** Responsável que a ronda já tem: segue na lista mesmo se saiu da unidade. */
  atual?: { valor: ValorResponsavel; nome: string };
}) {
  const { unidade, mensagemErro } = useUnidadeManutencao(unidadeId);
  const opcoes = unidade?.opcoes_de_responsavel;
  const usuarios = opcoes?.usuarios ?? [];
  const prestadores = opcoes?.prestadores ?? [];
  const valoresDaLista = [
    ...usuarios.map((usuario) => valorDoResponsavel("usuario", usuario.id)),
    ...prestadores.map((prestador) => valorDoResponsavel("prestador", prestador.id)),
  ];
  const atualNaLista = !atual || valoresDaLista.includes(atual.valor);
  // Valor que não está nas opções (o responsável do perfil que saiu da
  // unidade): o campo volta a vazio, em vez de parecer em branco e mandar
  // um responsável que a API recusa. O atual da ronda segue valendo.
  const valorForaDaLista =
    Boolean(unidade) && valor !== "" && valor !== atual?.valor && !valoresDaLista.includes(valor);
  useEffect(() => {
    if (valorForaDaLista) onChange("");
  }, [valorForaDaLista, onChange]);

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>Responsável</Label>
      {unidadeId === null ? (
        // O campo aparece desligado desde o começo: o formulário não muda de
        // forma quando a unidade é escolhida.
        <Select disabled value="">
          <SelectTrigger id={id} className="w-full">
            <SelectValue placeholder="Escolha a unidade primeiro" />
          </SelectTrigger>
        </Select>
      ) : mensagemErro && !unidade ? (
        <p className="text-[12.5px] text-destructive">
          Não foi possível carregar os responsáveis: {mensagemErro}
        </p>
      ) : !unidade ? (
        <Skeleton className="h-9 w-full" />
      ) : usuarios.length === 0 && prestadores.length === 0 ? (
        <p className="text-[12.5px] text-muted-foreground">
          Ninguém vinculado à unidade nem prestador que a atenda.
        </p>
      ) : (
        <Select value={valor} onValueChange={onChange}>
          <SelectTrigger id={id} className="w-full">
            <SelectValue placeholder="Escolha o responsável" />
          </SelectTrigger>
          <SelectContent position="popper">
            {!atualNaLista && atual && (
              <SelectItem value={atual.valor}>{atual.nome}</SelectItem>
            )}
            {usuarios.length > 0 && (
              <SelectGroup>
                <SelectLabel>Pessoas da unidade</SelectLabel>
                {usuarios.map((usuario) => (
                  <SelectItem key={usuario.id} value={valorDoResponsavel("usuario", usuario.id)}>
                    {usuario.nome}
                  </SelectItem>
                ))}
              </SelectGroup>
            )}
            {prestadores.length > 0 && (
              <SelectGroup>
                <SelectLabel>Prestadores</SelectLabel>
                {prestadores.map((prestador) => (
                  <SelectItem
                    key={prestador.id}
                    value={valorDoResponsavel("prestador", prestador.id)}
                  >
                    {prestador.nome}
                  </SelectItem>
                ))}
              </SelectGroup>
            )}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
