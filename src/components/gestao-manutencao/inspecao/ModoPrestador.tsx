"use client";

import { createContext, useContext } from "react";
import { rotaDaInspecao } from "@/lib/gestaoManutencao";
import { rotaDaInspecaoDoPrestador } from "@/lib/sessaoDoPrestador";

const Contexto = createContext(false);

/**
 * As telas da sala e da inspeção abertas pelo prestador terceirizado
 * (STC-1045), fora do menu do Atlas. Ele só faz a sala da ronda dele: sem os
 * caminhos para a ronda, as ocorrências e o registro fora da ronda, que a
 * sessão dele não abre.
 */
export function ModoPrestador({ children }: { children: React.ReactNode }) {
  return <Contexto.Provider value>{children}</Contexto.Provider>;
}

export function useModoPrestador(): boolean {
  return useContext(Contexto);
}

/** O endereço da inspeção, nas telas de quem está usando. */
export function useRotaDaInspecao(): (id: number) => string {
  return useModoPrestador() ? rotaDaInspecaoDoPrestador : rotaDaInspecao;
}
