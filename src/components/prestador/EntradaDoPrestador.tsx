"use client";

import { useEffect, useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { Building2, HardHat, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PainelDaMarca } from "@/components/layout/PainelDaMarca";
import { ROTA_DO_PRESTADOR, rotaDaSalaDoPrestador } from "@/lib/sessaoDoPrestador";
import { cn } from "@/lib/utils";

const TEXTO_DO_TERMO = [
  "Uso este acesso só para as rondas de manutenção das unidades da BR MED que atendo.",
  "Não passo o meu código de acesso nem a minha senha para outra pessoa.",
  "As respostas, os problemas e as fotos que registro ficam no Atlas com o meu nome.",
];

const MENSAGEM_LIMITE = "Muitas tentativas deste aparelho. Espere um minuto e tente de novo.";

type Etapa = "pergunta" | "codigo";

/** Mesma moldura da tela de login: o painel da marca no computador e o nome
 * do Atlas acima do conteúdo. */
function MolduraDaEntrada({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full">
      <PainelDaMarca />
      <div className="flex flex-1 overflow-y-auto bg-background">
        <div className="m-auto flex w-full flex-col gap-8 p-6 sm:w-[398px]">
          <div className="text-center">
            <p className="text-5xl font-bold tracking-tight text-primary">Atlas</p>
            <p className="mt-2 text-base font-medium text-foreground">
              Plataforma de Operações · <span className="font-semibold">BR MED</span>
            </p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

function mensagemDaRecusa(status: number, dados: Record<string, unknown>): string {
  if (status === 429) return MENSAGEM_LIMITE;
  if (typeof dados.detail === "string") return dados.detail;
  const primeiro = Object.values(dados)[0];
  if (Array.isArray(primeiro) && typeof primeiro[0] === "string") return primeiro[0];
  return "Não foi possível entrar. Tente novamente.";
}

/**
 * Entrada pelo QR Code da sala sem login (STC-1045): quem é da BR MED entra
 * com o Google e volta para a sala; o prestador terceirizado entra com o
 * código de acesso e a senha que recebeu da coordenação, aceitando o termo
 * no primeiro acesso.
 */
export function EntradaDoPrestador({ sala }: { sala: string | null }) {
  const [etapa, setEtapa] = useState<Etapa>("pergunta");
  const [codigo, setCodigo] = useState("");
  const [senha, setSenha] = useState("");
  const [pedeTermo, setPedeTermo] = useState(false);
  const [aceite, setAceite] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  // O botão tocado some ao trocar de etapa: o foco vai para o título da nova,
  // para o leitor de tela e o teclado não ficarem perdidos.
  const titulo = useRef<HTMLHeadingElement>(null);
  const trocouDeEtapa = useRef(false);
  useEffect(() => {
    if (trocouDeEtapa.current) titulo.current?.focus();
    trocouDeEtapa.current = true;
  }, [etapa]);

  function mudarCodigo(valor: string) {
    setCodigo(valor.toUpperCase());
    // O termo pedido era do código anterior.
    setPedeTermo(false);
    setAceite(false);
  }

  async function entrar(evento: React.FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setErro(null);
    try {
      const resposta = await fetch("/api/prestador/entrar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo: codigo.trim(), senha: senha.trim(), aceite_termo: aceite }),
      });
      const dados = await resposta.json().catch(() => ({}));
      if (resposta.ok) {
        window.location.assign(sala ? rotaDaSalaDoPrestador(sala) : ROTA_DO_PRESTADOR);
        return;
      }
      if (resposta.status === 400 && "aceite_termo" in dados) {
        // Primeiro acesso: código e senha certos, falta o termo.
        setPedeTermo(true);
      } else {
        setErro(mensagemDaRecusa(resposta.status, dados));
      }
    } catch {
      setErro("Sem conexão. Confira a internet e tente de novo.");
    }
    setEnviando(false);
  }

  if (etapa === "pergunta") {
    return (
      <MolduraDaEntrada>
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h1 ref={titulo} tabIndex={-1} className="text-xl font-semibold outline-none">
              Você é da BR MED?
            </h1>
            <p className="text-[13px] text-muted-foreground">
              Para abrir a sala, entre com a sua conta.
            </p>
          </div>
          <Button
            type="button"
            className="h-12 w-full text-[15px]"
            onClick={() =>
              void signIn("google", {
                redirectTo: sala ? `/modulos/gestao-manutencao/sala/${sala}` : "/modulos/gestao-manutencao",
              })
            }
          >
            <Building2 aria-hidden />
            Sim, entrar com o Google
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-12 w-full text-[15px]"
            onClick={() => setEtapa("codigo")}
          >
            <HardHat aria-hidden />
            Não, sou prestador de serviço
          </Button>
        </div>
      </MolduraDaEntrada>
    );
  }

  return (
    <MolduraDaEntrada>
      <form onSubmit={entrar} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 ref={titulo} tabIndex={-1} className="text-xl font-semibold outline-none">
            Entrar como prestador
          </h1>
          <p className="text-[13px] text-muted-foreground">
            Use o código de acesso e a senha que a coordenação da unidade passou para você.
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="prestador-codigo">Código de acesso</Label>
          <Input
            id="prestador-codigo"
            value={codigo}
            onChange={(evento) => mudarCodigo(evento.target.value)}
            autoCapitalize="characters"
            autoComplete="username"
            autoCorrect="off"
            spellCheck={false}
            maxLength={20}
            className="h-12 font-mono text-lg tracking-widest"
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="prestador-senha">Senha</Label>
          <Input
            id="prestador-senha"
            type="password"
            value={senha}
            onChange={(evento) => setSenha(evento.target.value.toUpperCase())}
            autoCapitalize="characters"
            autoComplete="current-password"
            autoCorrect="off"
            spellCheck={false}
            maxLength={128}
            className="h-12 font-mono text-lg tracking-widest"
            required
          />
        </div>

        {pedeTermo && (
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
            <p className="text-[13px] font-semibold">Termo de uso (primeiro acesso)</p>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-[13px] text-muted-foreground">
              {TEXTO_DO_TERMO.map((linha) => (
                <li key={linha}>{linha}</li>
              ))}
            </ul>
            <Label htmlFor="prestador-termo" className="flex items-start gap-2 text-[13px] font-medium">
              <Checkbox
                id="prestador-termo"
                checked={aceite}
                onCheckedChange={(valor) => setAceite(valor === true)}
                className="mt-0.5"
              />
              Li e aceito o termo de uso.
            </Label>
          </div>
        )}

        <p
          role="status"
          className={cn(
            "rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-[13px] text-destructive",
            !erro && "sr-only",
          )}
        >
          {erro ?? ""}
        </p>

        <Button
          type="submit"
          className="h-12 w-full text-[15px]"
          disabled={enviando || !codigo.trim() || !senha.trim() || (pedeTermo && !aceite)}
        >
          <KeyRound aria-hidden />
          Entrar
        </Button>
        <Button type="button" variant="ghost" onClick={() => setEtapa("pergunta")}>
          Voltar
        </Button>
      </form>
    </MolduraDaEntrada>
  );
}
