"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useTiposSalaManutencao } from "@/hooks/useGestaoManutencao";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { extrairMensagemErro } from "@/lib/erros";
import {
  andarRepetido,
  lerSalasDaPlanta,
  nomeSugeridoDoAndar,
  problemaNoArquivoDaPlanta,
} from "@/lib/gestaoManutencao";
import type {
  EscolhaDoNome,
  PlantaUnidade,
  Sala,
  SalasLidas,
} from "@/types/gestaoManutencao";
import { ConferenciaDasSalas } from "./ConferenciaDasSalas";

const ACEITOS = ".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg";

// O padrão Atlas de planta (STC-1135), mostrado quando o PDF é recusado.
const PADRAO_DA_PLANTA = [
  "Um PDF por andar, com uma página só.",
  "Exportado direto do programa (AutoCAD, Revit), sem \"Imprimir como PDF\": o nome das salas precisa ser texto.",
  "Só paredes, portas e o nome de cada sala, igual ao cadastro.",
  "Sem carimbo, legendas, tabelas, mobiliário, cotas e hachuras.",
];

// As recusas do padrão no envio (manutencao/plantas.py): várias páginas,
// sem texto e detalhe ou imagem demais. Outro erro (rede, tamanho) não tem
// a ver com o padrão.
const RECUSA_DO_PADRAO = /página só|não tem texto|demais para o Atlas/;

type Etapa =
  | { tipo: "envio" }
  | { tipo: "conferencia"; planta: PlantaUnidade; lidas: SalasLidas }
  | { tipo: "a_mao"; planta: PlantaUnidade; motivo: string };

/**
 * Envio da planta de um andar: o nome do andar (sugerido) e o arquivo. O
 * PDF vira imagem no backend; DWG é recusado lá, com a orientação de gerar
 * o PDF pelo AutoCAD. Depois do envio em PDF, a conferência das salas lidas
 * pelo nome (STC-1138); cancelar nela remove a planta recém-enviada. Na
 * planta em imagem, as salas são marcadas à mão.
 */
export function ModalEnviarPlanta({
  aberto,
  plantas,
  salas,
  onFechar,
  onEnviar,
  onConfirmarSalas,
  onCancelarEnvio,
  onConcluir,
}: {
  aberto: boolean;
  plantas: PlantaUnidade[];
  /** As salas da unidade, para trocar a sala de um nome na conferência. */
  salas: Sala[];
  onFechar: () => void;
  onEnviar: (
    andar: { nome: string; ordem: number },
    arquivo: File,
    aoProgredir: (fracao: number) => void,
  ) => Promise<PlantaUnidade>;
  onConfirmarSalas: (planta: number, escolhas: EscolhaDoNome[]) => Promise<SalasLidas>;
  onCancelarEnvio: (planta: number) => Promise<void>;
  /** Fim do envio: a planta nova, e se as salas dela são marcadas à mão agora. */
  onConcluir: (planta: PlantaUnidade, marcarAMao: boolean) => void;
}) {
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "envio" });
  // Fechar no meio do envio deixaria a planta subindo sem retorno na tela.
  const [enviando, setEnviando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const {
    tiposSala,
    isLoading: carregandoTipos,
    mensagemErro: erroDosTipos,
    recarregar: recarregarTipos,
  } = useTiposSalaManutencao(aberto && etapa.tipo === "conferencia");

  function fechar() {
    setEtapa({ tipo: "envio" });
    setErro(null);
    onFechar();
  }

  async function enviado(planta: PlantaUnidade) {
    if (!planta.le_salas) {
      setEtapa({
        tipo: "a_mao",
        planta,
        motivo:
          "Esta planta não tem nomes de sala para ler (imagem ou PDF sem texto): as salas são marcadas à mão.",
      });
      return;
    }
    try {
      setEtapa({ tipo: "conferencia", planta, lidas: await lerSalasDaPlanta(planta.id) });
    } catch (falha) {
      setEtapa({
        tipo: "a_mao",
        planta,
        motivo: `A planta foi enviada, mas não deu para ler as salas (${extrairMensagemErro(falha)}). Marque as salas à mão.`,
      });
    }
  }

  async function salvar(escolhas: EscolhaDoNome[]) {
    if (etapa.tipo !== "conferencia") return;
    setSalvando(true);
    setErro(null);
    try {
      const lidas = escolhas.length
        ? await onConfirmarSalas(etapa.planta.id, escolhas)
        : etapa.lidas;
      const ligadas = lidas.ligadas.filter((nome) => nome.sala.marcada).length;
      const aMarcar = lidas.sem_nome.filter((sala) => !sala.marcada).length;
      toast.success(
        escolhas.length === 0
          ? "Planta enviada sem marcar salas."
          : `${ligadas} ${ligadas === 1 ? "sala marcada" : "salas marcadas"} pelo nome na planta.` +
              (aMarcar ? ` ${aMarcar} para marcar à mão.` : ""),
      );
      onConcluir(etapa.planta, false);
      fechar();
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
    } finally {
      setSalvando(false);
    }
  }

  async function cancelarEnvio() {
    if (etapa.tipo !== "conferencia") return;
    setSalvando(true);
    setErro(null);
    try {
      await onCancelarEnvio(etapa.planta.id);
      toast.success(`Envio da planta "${etapa.planta.nome}" cancelado.`);
      fechar();
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
    } finally {
      setSalvando(false);
    }
  }

  // Na conferência, a planta já está gravada: só os botões fecham (salvar
  // ou cancelar o envio), não o Esc nem o clique fora.
  const fechavel = etapa.tipo === "envio" ? !enviando : etapa.tipo === "a_mao";
  return (
    <Dialog open={aberto} onOpenChange={(valor) => !valor && fechavel && fechar()}>
      <DialogContent
        className={etapa.tipo === "conferencia" ? "sm:max-w-5xl" : "sm:max-w-md"}
        showCloseButton={fechavel}
      >
        {aberto && etapa.tipo === "envio" && (
          <FormEnviarPlanta
            plantas={plantas}
            onFechar={fechar}
            onEnviar={onEnviar}
            onEnviando={setEnviando}
            onEnviado={enviado}
          />
        )}
        {aberto && etapa.tipo === "conferencia" && (
          <ConferenciaDasSalas
            planta={etapa.planta}
            lidas={etapa.lidas}
            salas={salas.filter((sala) => sala.ativa)}
            tiposSala={(tiposSala ?? []).filter((tipo) => tipo.ativo)}
            tipos={{
              carregando: carregandoTipos,
              erro: erroDosTipos,
              recarregar: recarregarTipos,
            }}
            salvando={salvando}
            erro={erro}
            onSalvar={(escolhas) => void salvar(escolhas)}
            onCancelar={() => void cancelarEnvio()}
          />
        )}
        {aberto && etapa.tipo === "a_mao" && (
          <div className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Planta {etapa.planta.nome} enviada</DialogTitle>
              <DialogDescription>{etapa.motivo}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onConcluir(etapa.planta, false);
                  fechar();
                }}
              >
                Depois
              </Button>
              <Button
                type="button"
                onClick={() => {
                  onConcluir(etapa.planta, true);
                  fechar();
                }}
              >
                Marcar as salas
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function FormEnviarPlanta({
  plantas,
  onFechar,
  onEnviar,
  onEnviando,
  onEnviado,
}: {
  plantas: PlantaUnidade[];
  onFechar: () => void;
  onEnviar: Parameters<typeof ModalEnviarPlanta>[0]["onEnviar"];
  onEnviando: (enviando: boolean) => void;
  /** Depois do envio: lê as salas e passa à etapa seguinte. */
  onEnviado: (planta: PlantaUnidade) => Promise<void>;
}) {
  const [nome, setNome] = useState(() => nomeSugeridoDoAndar(plantas));
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [progresso, setProgresso] = useState<number | null>(null);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const enviando = progresso !== null;
  // Conferidos na hora, antes de subir o arquivo: o backend recusaria depois
  // do envio inteiro.
  const problemaNoArquivo = arquivo ? problemaNoArquivoDaPlanta(arquivo) : null;
  // Só antes de enviar: enviada, a planta nova entra na lista de plantas e
  // não pode contar como o andar repetido dela mesma.
  const repetido = progresso === null && andarRepetido(nome, plantas);
  const pronto =
    nome.trim() !== "" && arquivo !== null && !problemaNoArquivo && !repetido && !enviando;

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!pronto || !arquivo) return;
    setErro(null);
    setProgresso(0);
    onEnviando(true);
    try {
      const ordem = plantas.reduce((maior, planta) => Math.max(maior, planta.ordem + 1), 0);
      const planta = await onEnviar({ nome: nome.trim(), ordem }, arquivo, setProgresso);
      // A leitura das salas é mais uma chamada: o modal segue sem fechar até
      // a etapa seguinte aparecer, ou a conferência voltaria num modal fechado.
      setLendo(Boolean(planta.le_salas));
      await onEnviado(planta);
      onEnviando(false);
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
      setProgresso(null);
      onEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Enviar planta</DialogTitle>
        <DialogDescription>Uma planta por andar.</DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="planta-andar">Andar</Label>
        <Input
          id="planta-andar"
          value={nome}
          maxLength={60}
          onChange={(evento) => setNome(evento.target.value)}
          placeholder="Ex.: Térreo"
          aria-invalid={repetido}
          aria-describedby={repetido ? "planta-andar-erro" : undefined}
        />
        {repetido && (
          <p id="planta-andar-erro" role="alert" className="text-xs text-destructive">
            Esta unidade já tem a planta {nome.trim()}.
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="planta-arquivo">Arquivo</Label>
        <Input
          id="planta-arquivo"
          type="file"
          accept={ACEITOS}
          onChange={(evento) => setArquivo(evento.target.files?.[0] ?? null)}
          aria-invalid={Boolean(problemaNoArquivo)}
          aria-describedby="planta-arquivo-dica"
        />
        {problemaNoArquivo ? (
          <p id="planta-arquivo-dica" role="alert" className="text-xs text-destructive">
            {problemaNoArquivo}
          </p>
        ) : (
          <p id="planta-arquivo-dica" className="text-xs text-muted-foreground">
            PDF, PNG ou JPG, até 35 MB. Planta do AutoCAD: gere o PDF (Plotar para PDF).
          </p>
        )}
      </div>
      {enviando && (
        <p className="text-[12.5px] text-muted-foreground" aria-live="polite">
          {lendo
            ? "Lendo as salas da planta…"
            : progresso < 1
              ? `Enviando… ${Math.round(progresso * 100)}%`
              : "Preparando a planta…"}
        </p>
      )}
      {erro && (
        <p role="alert" className="text-[12.5px] text-destructive">
          {erro}
        </p>
      )}
      {/* PDF recusado: o padrão que a planta precisa seguir. */}
      {erro && RECUSA_DO_PADRAO.test(erro) && (
        <details className="rounded-md border border-border bg-muted/40 px-3 py-2 text-[12.5px]">
          <summary className="cursor-pointer font-medium">
            Como preparar a planta para o Atlas
          </summary>
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-4 text-muted-foreground">
            {PADRAO_DA_PLANTA.map((regra) => (
              <li key={regra}>{regra}</li>
            ))}
          </ul>
        </details>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onFechar} disabled={enviando}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!pronto}>
          Enviar
        </Button>
      </DialogFooter>
    </form>
  );
}
