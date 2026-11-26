"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isAxiosError } from "axios";
import { CheckCircle2, DoorOpen, Lock, Play, QrCode, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLeituraDoQr, useSalasManutencao } from "@/hooks/useGestaoManutencao";
import {
  enviarRespostasGuardadas,
  RespostasNaoEnviadas,
  RespostasRecusadas,
} from "@/hooks/useRespostasDaInspecao";
import { extrairMensagemErro } from "@/lib/erros";
import {
  criarRondaNaoProgramada,
  finalizarInspecao,
  iniciarInspecao,
  rotaDaRonda,
  rotuloCurtoDaData,
  ROTA_RONDAS,
} from "@/lib/gestaoManutencao";
import type { LeituraDoQr } from "@/types/gestaoManutencao";
import { ModalNovaOcorrencia } from "../ocorrencias/ModalNovaOcorrencia";
import { useModoPrestador, useRotaDaInspecao } from "./ModoPrestador";

function Moldura({ children }: { children: React.ReactNode }) {
  return (
    <div className="scrollbar-discreta flex h-full min-h-0 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-6">{children}</div>
    </div>
  );
}

function Aviso({
  Icone,
  titulo,
  children,
}: {
  Icone: typeof Lock;
  titulo: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card px-6 py-10 text-center">
      <Icone aria-hidden className="size-8 text-muted-foreground" />
      <h1 className="text-[16px] font-semibold">{titulo}</h1>
      {children}
    </div>
  );
}

function CabecalhoDaSala({ leitura }: { leitura: LeituraDoQr }) {
  const { sala, ronda } = leitura;
  if (!sala) return null;
  return (
    <header className="flex flex-col gap-1">
      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">
        <DoorOpen aria-hidden className="size-3.5" />
        {sala.unidade_nome}
      </span>
      <h1 className="text-2xl font-semibold break-words">{sala.nome}</h1>
      <p className="text-[13px] text-muted-foreground">
        {sala.tipo_sala_nome}
        {ronda && ` · ronda de ${rotuloCurtoDaData(ronda.data_prevista)} · ${ronda.responsavel.nome}`}
      </p>
    </header>
  );
}

/** Botão que abre o registro de um problema fora da ronda, nesta sala. */
function BotaoRegistrarProblema({
  principal,
  onClick,
}: {
  principal: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant={principal ? "default" : "outline"}
      className="h-12 w-full text-[15px]"
      onClick={onClick}
    >
      <TriangleAlert aria-hidden />
      Registrar um problema
    </Button>
  );
}

/**
 * Página aberta pela câmera do celular ao ler a etiqueta da sala
 * (STC-1038). Consulta o que a pessoa pode fazer na sala hoje e oferece só
 * isso: iniciar a inspeção (a hora é a do toque), voltar a ela, finalizá-la
 * (a leitura com tudo respondido), começar uma ronda não programada ou
 * consultar a última inspeção. Sem sessão, o login volta para cá.
 *
 * Fora da inspeção em andamento, a página também oferece "Registrar um
 * problema" (STC-1152): a corretiva do dia a dia (torneira estourada, porta
 * emperrada) vai direto ao formulário, com a unidade e a sala preenchidas,
 * sem passar pelo checklist da sala. Quem chega aqui atua na unidade (a
 * leitura de quem não vê a unidade é "sem permissão"), e é quem pode
 * registrar fora de rota.
 */
/** O lugar de "Registrar um problema" enquanto a lista de salas carrega:
 * o botão chega depois sem empurrar o outro para baixo do dedo. */
function EspacoDoBotao() {
  return <Skeleton aria-label="Carregando a sala" className="h-12 w-full rounded-md" />;
}

export function PaginaDaSala({ codigo }: { codigo: string }) {
  const router = useRouter();
  const prestador = useModoPrestador();
  const rotaDaInspecao = useRotaDaInspecao();
  const { leitura, isLoading, erro, mensagemErro, recarregar } = useLeituraDoQr(codigo);
  // As salas da unidade: dizem se esta está ativa (sem ronda hoje, a leitura
  // não diz) e já deixam o formulário de "Registrar um problema" carregado.
  // O prestador não registra fora da ronda nem lista as salas.
  const { salas, isLoading: carregandoSalas } = useSalasManutencao(
    prestador ? null : (leitura?.sala?.unidade ?? null),
  );
  const [agindo, setAgindo] = useState(false);
  const [falha, setFalha] = useState<string | null>(null);
  const [finalizada, setFinalizada] = useState(false);
  const [registrando, setRegistrando] = useState(false);
  // A pergunta dá nome ao grupo dos botões: quem navega só pelos botões no
  // leitor de tela ouve que são respostas a ela.
  const idDaPergunta = useId();

  // Sala Em inspeção com itens por responder: a leitura leva de volta a ela.
  useEffect(() => {
    if (leitura?.acao === "continuar" && leitura.inspecao !== null) {
      router.replace(rotaDaInspecao(leitura.inspecao));
    }
  }, [leitura, router, rotaDaInspecao]);

  // Deu certo: o botão segue desativado até a próxima página abrir, para um
  // segundo toque não repetir a ação.
  async function agir(acao: () => Promise<void>) {
    setAgindo(true);
    setFalha(null);
    try {
      await acao();
    } catch (problema) {
      setFalha(
        problema instanceof RespostasNaoEnviadas || problema instanceof RespostasRecusadas
          ? problema.message
          : extrairMensagemErro(problema),
      );
      recarregar();
      setAgindo(false);
    }
  }

  if (erro && !leitura) {
    const naoExiste = isAxiosError(erro) && erro.response?.status === 404;
    return (
      <Moldura>
        <Aviso Icone={QrCode} titulo={naoExiste ? "QR Code não reconhecido" : "Não foi possível abrir a sala"}>
          <p className="text-[13px] text-muted-foreground">
            {naoExiste
              ? "Esta etiqueta não é de uma sala do sistema, ou foi substituída por uma nova. Peça a etiqueta atual a quem gere a unidade."
              : mensagemErro}
          </p>
          {!naoExiste && (
            <Button type="button" variant="outline" size="sm" onClick={recarregar}>
              Tentar novamente
            </Button>
          )}
        </Aviso>
      </Moldura>
    );
  }

  if (isLoading || !leitura || leitura.acao === "continuar") {
    return (
      <Moldura>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-12 w-full rounded-md" />
      </Moldura>
    );
  }

  if (leitura.acao === "sem_permissao") {
    return (
      <Moldura>
        <Aviso Icone={Lock} titulo="Sala de uma unidade que você não acessa">
          <p className="text-[13px] text-muted-foreground">
            Se esta sala deveria estar na sua ronda, fale com quem gere a manutenção da unidade.
          </p>
        </Aviso>
      </Moldura>
    );
  }

  const { sala, ronda } = leitura;
  // Sala desativada não recebe ocorrência. Com ronda e sem inspeção da sala,
  // a consulta só acontece por isso; sem ronda, a lista de salas diz.
  const desativadaPelaRonda =
    leitura.acao === "consultar" && ronda !== null && leitura.inspecao === null;
  const salaDesativada =
    desativadaPelaRonda || salas?.find((opcao) => opcao.id === sala?.id)?.ativa === false;
  // Enquanto a lista de salas não responde, não se sabe se a sala está
  // ativa: nem a mensagem nem "Registrar um problema" aparecem, para ninguém
  // abrir o formulário de uma sala desativada. Se a lista falhar, a sala é
  // tratada como ativa e o servidor recusa a desativada com a mensagem dele.
  const situacaoPendente = sala !== null && !desativadaPelaRonda && carregandoSalas;
  const podeRegistrar = !prestador && sala !== null && !salaDesativada && !situacaoPendente;
  const registrar = () => setRegistrando(true);

  return (
    <Moldura>
      <CabecalhoDaSala leitura={leitura} />

      {finalizada ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-emerald-600/30 bg-emerald-600/5 px-6 py-8 text-center">
          <CheckCircle2 aria-hidden className="size-8 text-emerald-700" />
          <p className="text-[15px] font-semibold">Sala finalizada.</p>
          {prestador ? (
            <p className="text-[13px] text-muted-foreground">
              Leia o QR Code da próxima sala para continuar a ronda.
            </p>
          ) : (
            ronda && (
              <Button asChild variant="outline">
                <Link href={rotaDaRonda(ronda.id)}>Ver a ronda</Link>
              </Button>
            )
          )}
        </div>
      ) : leitura.acao === "iniciar" && ronda && sala ? (
        // Dia de ronda: a inspeção é o caminho principal, e um problema
        // pontual pode ser registrado sem fazer o checklist da sala.
        <div role="group" aria-labelledby={idDaPergunta} className="flex flex-col gap-2.5">
          <p id={idDaPergunta} className="text-[14px] font-medium">
            O que você vai fazer nesta sala?
          </p>
          <Button
            type="button"
            className="h-12 w-full text-[15px]"
            disabled={agindo}
            onClick={() =>
              void agir(async () => {
                const inspecao = await iniciarInspecao({ ronda: ronda.id, codigo });
                router.replace(rotaDaInspecao(inspecao.id));
              })
            }
          >
            <Play aria-hidden />
            Iniciar inspeção da sala
          </Button>
          {situacaoPendente ? (
            <EspacoDoBotao />
          ) : (
            podeRegistrar && <BotaoRegistrarProblema principal={false} onClick={registrar} />
          )}
          {!prestador && (
            <p className="text-[12.5px] text-muted-foreground">
              Registrar um problema não inicia a inspeção: a sala continua na ronda.
            </p>
          )}
        </div>
      ) : leitura.acao === "iniciar_ronda_nao_programada" && sala ? (
        // Sem ronda hoje: o mais comum é o problema do dia a dia.
        <div role="group" aria-labelledby={idDaPergunta} className="flex flex-col gap-2.5">
          <p id={idDaPergunta} className="text-[14px] font-medium">
            O que você vai fazer nesta sala?
          </p>
          {situacaoPendente ? (
            <EspacoDoBotao />
          ) : (
            podeRegistrar && <BotaoRegistrarProblema principal onClick={registrar} />
          )}
          <Button
            type="button"
            variant="outline"
            className="h-12 w-full text-[15px]"
            disabled={agindo}
            onClick={() =>
              void agir(async () => {
                const nova = await criarRondaNaoProgramada(sala.unidade);
                const inspecao = await iniciarInspecao({ ronda: nova.id, codigo });
                router.replace(rotaDaInspecao(inspecao.id));
              })
            }
          >
            <Play aria-hidden />
            Fazer a inspeção da sala
          </Button>
          <p className="text-[12.5px] text-muted-foreground">
            Você não tem ronda hoje nesta unidade: a inspeção começa uma ronda não programada.
          </p>
        </div>
      ) : leitura.acao === "finalizar" && leitura.inspecao !== null ? (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] text-muted-foreground">
            Todos os itens foram respondidos. Finalize para registrar a hora de saída da sala.
          </p>
          <Button
            type="button"
            className="h-12 w-full text-[15px]"
            disabled={agindo}
            onClick={() =>
              void agir(async () => {
                const inspecao = leitura.inspecao as number;
                // A troca de resposta feita sem conexão vai antes do fim.
                await enviarRespostasGuardadas(inspecao);
                await finalizarInspecao(inspecao, codigo);
                setFinalizada(true);
              })
            }
          >
            <CheckCircle2 aria-hidden />
            Finalizar inspeção da sala
          </Button>
          <Button asChild variant="ghost" className="w-full">
            <Link href={rotaDaInspecao(leitura.inspecao)}>Rever as respostas</Link>
          </Button>
        </div>
      ) : (
        // Consulta: sem ação de execução para quem leu. Diz o motivo, para
        // não parecer erro: sem ronda de hoje dela, sala já feita na ronda,
        // ou sala desativada.
        <div className="flex flex-col gap-3">
          {situacaoPendente ? (
            <Skeleton aria-busy="true" className="h-14 w-full rounded-lg" />
          ) : (
            <div className="flex flex-col gap-1 rounded-lg border border-border bg-card px-4 py-3">
              <p className="text-[14px] font-medium">
                {salaDesativada
                  ? "Esta sala está desativada e não entra na ronda."
                  : !ronda
                    ? "Você não tem ronda de hoje nesta unidade."
                    : "Esta sala já foi feita na ronda de hoje."}
              </p>
              {leitura.ultima_inspecao === null && (
                <p className="text-[13px] text-muted-foreground">
                  Ela ainda não tem inspeção finalizada.
                </p>
              )}
            </div>
          )}
          {situacaoPendente ? (
            <EspacoDoBotao />
          ) : (
            podeRegistrar && <BotaoRegistrarProblema principal onClick={registrar} />
          )}
          {leitura.ultima_inspecao !== null && (
            <Button asChild variant={podeRegistrar ? "outline" : "default"} className="h-11 w-full">
              <Link href={rotaDaInspecao(leitura.ultima_inspecao)}>Ver a última inspeção</Link>
            </Button>
          )}
          {!prestador && (
            <Button asChild variant="outline" className="h-11 w-full">
              {ronda ? (
                <Link href={rotaDaRonda(ronda.id)}>Ver a ronda de hoje</Link>
              ) : (
                <Link href={ROTA_RONDAS}>Ir para Rondas</Link>
              )}
            </Button>
          )}
        </div>
      )}

      {falha && (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[13px] text-destructive">
          {falha}
        </p>
      )}

      <ModalNovaOcorrencia
        origem={
          registrando && sala
            ? {
                tipo: "avulsa",
                unidades: [{ id: sala.unidade, nome: sala.unidade_nome }],
                sala: sala.id,
                salaNome: sala.nome,
              }
            : null
        }
        onFechar={() => setRegistrando(false)}
      />
    </Moldura>
  );
}
