"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { extrairMensagemErro } from "@/lib/erros";
import { responderItem } from "@/lib/gestaoManutencao";
import type { RespostaGravada, ResultadoDoItem } from "@/types/gestaoManutencao";

/**
 * Respostas da Inspeção da Sala (STC-1038) que ainda não chegaram ao
 * servidor. Cada toque aparece na hora e é enviado; sem conexão (ou com o
 * servidor fora), a resposta fica pendente, guardada neste aparelho, e é
 * reenviada sozinha a cada poucos segundos e quando a conexão volta. Uma
 * recusa do servidor (sala já finalizada, item desativado) não adianta
 * reenviar: sai da fila, com o motivo na tela.
 */

export type EstadoDaResposta = "salvando" | "pendente" | "erro";

export interface RespostaLocal {
  equipamento: number;
  item_verificacao: number;
  resultado: ResultadoDoItem;
  estado: EstadoDaResposta;
  mensagem?: string;
}

const REENVIO_MS = 5000;

export function chaveDaResposta(equipamento: number, item: number): string {
  return `${equipamento}-${item}`;
}

function chaveNoAparelho(inspecao: number): string {
  return `atlas.manutencao.respostas.${inspecao}`;
}

type Guardadas = Record<string, { equipamento: number; item_verificacao: number; resultado: ResultadoDoItem }>;

function lerGuardadas(inspecao: number): Guardadas {
  try {
    const bruto = window.localStorage.getItem(chaveNoAparelho(inspecao));
    return bruto ? (JSON.parse(bruto) as Guardadas) : {};
  } catch {
    return {};
  }
}

function gravarGuardadas(inspecao: number, guardadas: Guardadas) {
  try {
    if (Object.keys(guardadas).length === 0) {
      window.localStorage.removeItem(chaveNoAparelho(inspecao));
    } else {
      window.localStorage.setItem(chaveNoAparelho(inspecao), JSON.stringify(guardadas));
    }
  } catch {
    // Sem armazenamento (navegação privada): a fila fica só na memória.
  }
}

/** Falha que passa com o tempo: sem resposta (rede), limite ou servidor fora. */
function vaiPassar(erro: unknown): boolean {
  if (!isAxiosError(erro)) return false;
  const status = erro.response?.status;
  return status === undefined || status === 429 || status >= 500;
}

export class RespostasNaoEnviadas extends Error {
  constructor() {
    super(
      "Há respostas desta sala guardadas neste aparelho que ainda não chegaram ao servidor. Confira a conexão e tente de novo.",
    );
  }
}

/** O servidor recusou resposta guardada no aparelho: a sala não finaliza sem a pessoa ver. */
export class RespostasRecusadas extends Error {
  constructor(motivos: string[]) {
    super(
      `${
        motivos.length === 1
          ? "Uma resposta guardada neste aparelho não foi aceita"
          : `${motivos.length} respostas guardadas neste aparelho não foram aceitas`
      }: ${motivos.map((motivo) => motivo.replace(/[.\s]+$/, "")).join("; ")}. Reveja as respostas antes de finalizar.`,
    );
  }
}

/**
 * Envia as respostas guardadas neste aparelho para a inspeção, antes de
 * finalizá-la por outra página (a leitura do QR Code): sem isso, a sala
 * fecharia com a resposta antiga e a troca guardada se perderia. A falha de
 * conexão interrompe com `RespostasNaoEnviadas` e mantém a fila; a recusa do
 * servidor tira a resposta da fila (reenviar não adianta) e interrompe com
 * `RespostasRecusadas`, com o motivo de cada uma.
 */
export async function enviarRespostasGuardadas(inspecao: number): Promise<void> {
  const guardadas = lerGuardadas(inspecao);
  const recusas: string[] = [];
  for (const [chave, resposta] of Object.entries(guardadas)) {
    try {
      await responderItem(inspecao, resposta);
    } catch (erro) {
      if (vaiPassar(erro)) throw new RespostasNaoEnviadas();
      recusas.push(extrairMensagemErro(erro));
    }
    const restantes = lerGuardadas(inspecao);
    // Só sai da fila se ninguém trocou a resposta neste meio-tempo.
    if (restantes[chave]?.resultado === resposta.resultado) delete restantes[chave];
    gravarGuardadas(inspecao, restantes);
  }
  if (recusas.length > 0) throw new RespostasRecusadas(recusas);
}

export function useRespostasDaInspecao(
  inspecao: number | null,
  ativo: boolean,
  onGravada: (resposta: RespostaGravada) => void,
) {
  const [locais, setLocais] = useState<Record<string, RespostaLocal>>({});
  const locaisRef = useRef(locais);
  locaisRef.current = locais;
  const emEnvio = useRef(new Set<string>());
  const temporizador = useRef<number | null>(null);
  const onGravadaRef = useRef(onGravada);
  onGravadaRef.current = onGravada;

  const atualizar = useCallback(
    (chave: string, valor: RespostaLocal | null) => {
      // A referência muda já, antes da renderização: `enviar`, chamado logo
      // em seguida, lê a resposta por ela (o React aplica o estado depois).
      const proximos = { ...locaisRef.current };
      if (valor) proximos[chave] = valor;
      else delete proximos[chave];
      locaisRef.current = proximos;
      setLocais(proximos);
      if (inspecao === null) return;
      const guardadas = lerGuardadas(inspecao);
      if (valor && valor.estado !== "erro") {
        guardadas[chave] = {
          equipamento: valor.equipamento,
          item_verificacao: valor.item_verificacao,
          resultado: valor.resultado,
        };
      } else {
        delete guardadas[chave];
      }
      gravarGuardadas(inspecao, guardadas);
    },
    [inspecao],
  );

  const enviar = useCallback(
    async (chave: string) => {
      if (inspecao === null || emEnvio.current.has(chave)) return;
      const local = locaisRef.current[chave];
      if (!local || local.estado === "erro") return;
      emEnvio.current.add(chave);
      const enviado = local.resultado;
      try {
        const gravada = await responderItem(inspecao, {
          equipamento: local.equipamento,
          item_verificacao: local.item_verificacao,
          resultado: enviado,
        });
        onGravadaRef.current(gravada);
        emEnvio.current.delete(chave);
        // Trocou de resposta enquanto esta ia: manda a nova.
        const agora = locaisRef.current[chave];
        if (agora && agora.resultado !== enviado) {
          void enviar(chave);
        } else {
          atualizar(chave, null);
        }
      } catch (erro) {
        emEnvio.current.delete(chave);
        // Descartada durante o envio (o Conforme com foto foi gravado por
        // outro caminho): não volta para a fila.
        const atual = locaisRef.current[chave];
        if (!atual) return;
        if (vaiPassar(erro)) {
          atualizar(chave, { ...atual, estado: "pendente" });
          if (temporizador.current === null) {
            temporizador.current = window.setTimeout(() => {
              temporizador.current = null;
              reenviarPendentes();
            }, REENVIO_MS);
          }
        } else {
          atualizar(chave, { ...atual, estado: "erro", mensagem: extrairMensagemErro(erro) });
        }
      }
    },
    // reenviarPendentes é declarada abaixo e só lê refs.
     
    [inspecao, atualizar],
  );

  // O reenvio pelo evento da conexão e pelo temporizador usa sempre o
  // `enviar` atual: o da primeira renderização não conhece a inspeção.
  const enviarRef = useRef(enviar);
  enviarRef.current = enviar;
  function reenviarPendentes() {
    for (const [chave, local] of Object.entries(locaisRef.current)) {
      if (local.estado === "pendente") void enviarRef.current(chave);
    }
  }

  const responder = useCallback(
    (equipamento: number, item: number, resultado: ResultadoDoItem) => {
      const chave = chaveDaResposta(equipamento, item);
      atualizar(chave, { equipamento, item_verificacao: item, resultado, estado: "salvando" });
      void enviar(chave);
    },
    [atualizar, enviar],
  );

  /** Tira da fila a resposta do item, gravada por outro caminho (o Conforme com foto). */
  const descartar = useCallback(
    (equipamento: number, item: number) => atualizar(chaveDaResposta(equipamento, item), null),
    [atualizar],
  );

  // Abrindo a inspeção: as respostas que ficaram neste aparelho sem chegar
  // ao servidor (a página fechou sem conexão) voltam para a fila.
  // Inspeção já em consulta (finalizada, ou a ronda encerrou): o que tiver
  // ficado guardado não tem mais para onde ir.
  useEffect(() => {
    if (inspecao !== null && !ativo) gravarGuardadas(inspecao, {});
  }, [inspecao, ativo]);

  useEffect(() => {
    if (inspecao === null || !ativo) return;
    const guardadas = lerGuardadas(inspecao);
    const chaves = Object.keys(guardadas);
    if (chaves.length === 0) return;
    const restauradas: Record<string, RespostaLocal> = {};
    for (const chave of chaves) restauradas[chave] = { ...guardadas[chave], estado: "pendente" };
    locaisRef.current = { ...restauradas, ...locaisRef.current };
    setLocais(locaisRef.current);
    for (const chave of chaves) void enviar(chave);
  }, [inspecao, ativo, enviar]);

  // A conexão voltou: reenvia na hora, sem esperar o próximo ciclo.
  useEffect(() => {
    const aoVoltar = () => reenviarPendentes();
    window.addEventListener("online", aoVoltar);
    return () => {
      window.removeEventListener("online", aoVoltar);
      if (temporizador.current !== null) window.clearTimeout(temporizador.current);
    };
    // reenviarPendentes só lê refs.
     
  }, []);

  const pendentes = Object.values(locais).filter((local) => local.estado !== "erro").length;

  return {
    /** A resposta deste aparelho ainda não confirmada, se houver. */
    local: (equipamento: number, item: number) => locais[chaveDaResposta(equipamento, item)],
    responder,
    descartar,
    /** Respostas ainda a caminho do servidor (salvando ou pendentes). */
    pendentes,
    semConexao: Object.values(locais).some((local) => local.estado === "pendente"),
  };
}
