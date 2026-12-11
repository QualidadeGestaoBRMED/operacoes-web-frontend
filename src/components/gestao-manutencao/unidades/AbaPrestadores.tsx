"use client";

import { useMemo, useState } from "react";
import { Copy, KeyRound, MoreHorizontal, Plus, UserRoundX } from "lucide-react";
import { toast } from "sonner";
import { CabecalhoOrdenavel } from "@/components/CabecalhoOrdenavel";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { usePrestadores } from "@/hooks/useGestaoManutencao";
import { cnpjValido, formatarCnpj } from "@/lib/cnpj";
import { extrairMensagemErro } from "@/lib/erros";
import { ordenarPor, proximaOrdenacao, type Ordenacao } from "@/lib/ordenacao";
import { useAvisoDeEnvio } from "@/hooks/useAvisoDeEnvio";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { cn } from "@/lib/utils";
import type { Prestador, UnidadeManutencaoDetalhe } from "@/types/gestaoManutencao";

type Campo = "nome" | "contato" | "codigo" | "senha" | "situacao";

const COLUNAS: { campo: Campo | null; rotulo: string; largura: string }[] = [
  { campo: "nome", rotulo: "Prestador", largura: "w-[28%]" },
  { campo: "contato", rotulo: "Contato", largura: "w-[20%]" },
  { campo: "codigo", rotulo: "Código de acesso", largura: "w-[16%]" },
  { campo: "senha", rotulo: "Senha", largura: "w-[15%]" },
  { campo: "situacao", rotulo: "Situação", largura: "w-[13%]" },
  { campo: null, rotulo: "Ação", largura: "w-[8%]" },
];

const CLASSE_TH =
  "sticky top-0 border-b border-border bg-muted px-3 py-2.5 text-left text-[13px] font-bold tracking-wide text-muted-foreground uppercase";

// O termo é aceito no primeiro login: com ele, o prestador já entrou.
function textoDaSenha(prestador: Prestador): string {
  if (!prestador.tem_senha) return "Não gerada";
  if (prestador.bloqueado) return "Bloqueada";
  return prestador.termo_aceito_em ? "Gerada · já entrou" : "Gerada · ainda não entrou";
}

const CHAVES = {
  nome: (p: Prestador) => p.nome.toLocaleLowerCase("pt-BR"),
  contato: (p: Prestador) => p.contato || null,
  codigo: (p: Prestador) => p.codigo_acesso,
  senha: (p: Prestador) => textoDaSenha(p),
  situacao: (p: Prestador) => (p.ativo ? 0 : 1),
};

function copiar(texto: string, aviso: string) {
  void navigator.clipboard
    ?.writeText(texto)
    .then(() => toast.success(aviso))
    .catch(() => toast.error("Não foi possível copiar. Anote à mão."));
}

function FormPrestador({
  inicial,
  onSalvar,
  onFechar,
  onEnviando,
}: {
  inicial: Prestador | null;
  onSalvar: (dados: { nome: string; cnpj: string; contato: string }) => Promise<void>;
  onFechar: () => void;
  /** Avisa o modal: ele não fecha durante o envio (STC-1180). */
  onEnviando?: (enviando: boolean) => void;
}) {
  const [nome, setNome] = useState(inicial?.nome ?? "");
  const [cnpj, setCnpj] = useState(() => formatarCnpj(inicial?.cnpj ?? ""));
  const [contato, setContato] = useState(inicial?.contato ?? "");
  const [enviando, setEnviando] = useState(false);
  useAvisoDeEnvio(enviando, onEnviando);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar(evento: React.FormEvent) {
    evento.preventDefault();
    if (cnpj.trim() && !cnpjValido(cnpj)) {
      setErro("CNPJ inválido. Confira os números ou deixe em branco.");
      return;
    }
    setEnviando(true);
    setErro(null);
    try {
      await onSalvar({ nome: nome.trim(), cnpj: cnpj.trim(), contato: contato.trim() });
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={salvar} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="prestador-nome">Nome</Label>
        <Input
          id="prestador-nome"
          value={nome}
          onChange={(evento) => setNome(evento.target.value)}
          maxLength={200}
          required
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="prestador-cnpj">
          CNPJ <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <Input
          id="prestador-cnpj"
          value={cnpj}
          onChange={(evento) => {
            setCnpj(formatarCnpj(evento.target.value));
            setErro(null);
          }}
          maxLength={18}
          inputMode="numeric"
          placeholder="00.000.000/0000-00"
          aria-invalid={erro !== null && cnpj.trim() !== "" && !cnpjValido(cnpj)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="prestador-contato">
          Contato <span className="font-normal text-muted-foreground">(opcional)</span>
        </Label>
        <Input
          id="prestador-contato"
          value={contato}
          onChange={(evento) => setContato(evento.target.value)}
          maxLength={200}
          placeholder="Telefone ou e-mail"
        />
      </div>
      <p role="status" className={cn("text-[12.5px] text-destructive", !erro && "sr-only")}>
        {erro ?? ""}
      </p>
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onFechar} disabled={enviando}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!nome.trim() || enviando}>
          {inicial ? "Salvar" : "Cadastrar"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Gera a senha e a mostra uma única vez, com o código, para passar ao prestador. */
function ModalSenha({
  prestador,
  onGerar,
  onFechar,
}: {
  prestador: Prestador;
  onGerar: (id: number) => Promise<string>;
  onFechar: () => void;
}) {
  const [senha, setSenha] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function gerar() {
    setGerando(true);
    setErro(null);
    try {
      setSenha(await onGerar(prestador.id));
    } catch (falha) {
      setErro(extrairMensagemErro(falha));
    } finally {
      setGerando(false);
    }
  }

  // Com a senha na tela (ou a caminho), só o botão fecha: um toque fora ou
  // o Esc a perderia de vez, e a única saída seria gerar outra.
  const presa = senha !== null || gerando;

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && !presa && onFechar()}>
      <DialogContent className="sm:max-w-md" showCloseButton={!presa}>
        <DialogHeader>
          <DialogTitle>{senha ? "Senha gerada" : "Gerar senha"}</DialogTitle>
          <DialogDescription>{prestador.nome}</DialogDescription>
        </DialogHeader>
        {senha ? (
          <div className="flex flex-col gap-3">
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 rounded-md border border-border bg-muted/40 p-3">
              <dt className="text-[12px] font-semibold text-muted-foreground uppercase">Código</dt>
              <dd className="font-mono text-lg font-semibold tracking-widest">
                {prestador.codigo_acesso}
              </dd>
              <dt className="text-[12px] font-semibold text-muted-foreground uppercase">Senha</dt>
              <dd className="font-mono text-lg font-semibold tracking-widest">{senha}</dd>
            </dl>
            <p className="text-[12.5px] text-muted-foreground">
              Passe o código e a senha ao prestador. A senha não aparece de novo: se ela se perder,
              gere outra.
            </p>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  copiar(
                    `Código de acesso: ${prestador.codigo_acesso}\nSenha: ${senha}`,
                    "Código e senha copiados.",
                  )
                }
              >
                <Copy aria-hidden />
                Copiar código e senha
              </Button>
              <Button type="button" onClick={onFechar}>
                Pronto
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-[13px]">
              {prestador.tem_senha
                ? "A senha atual deixa de valer, e quem estiver usando o Atlas com ela precisa entrar de novo."
                : "O prestador entra pelo QR Code da sala com o código de acesso e esta senha."}
            </p>
            <p role="status" className={cn("text-[12.5px] text-destructive", !erro && "sr-only")}>
              {erro ?? ""}
            </p>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onFechar} disabled={gerando}>
                Cancelar
              </Button>
              <Button type="button" onClick={gerar} disabled={gerando}>
                <KeyRound aria-hidden />
                {prestador.tem_senha ? "Gerar outra senha" : "Gerar senha"}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

type Edicao = { tipo: "novo" } | { tipo: "editar"; prestador: Prestador };

type Confirmacao = { tipo: "desativar" | "tirar"; prestador: Prestador };

// Um telefone no meio do contato (que é texto livre): 8 dígitos reais ou
// mais, e que não seja uma data ("10.12.2026", "10/12/2026").
const TELEFONE = /\+?\(?\d[\d\s().-]{6,}\d/;
const DATA = /^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/;

function telefoneNoContato(contato: string): RegExpExecArray | null {
  const achado = TELEFONE.exec(contato);
  if (!achado) return null;
  const digitos = achado[0].replace(/\D/g, "").length;
  return digitos >= 8 && !DATA.test(achado[0].trim()) ? achado : null;
}

/** O contato com o telefone tocável, para ligar do celular (STC-1276). */
function ContatoComLigar({ contato }: { contato: string }) {
  const achado = telefoneNoContato(contato);
  if (!achado) return <>{contato}</>;
  const numero = achado[0].replace(/[^\d+]/g, "");
  return (
    <>
      {contato.slice(0, achado.index)}
      <a
        href={`tel:${numero}`}
        className="font-medium text-secondary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
      >
        {achado[0]}
      </a>
      {contato.slice(achado.index + achado[0].length)}
    </>
  );
}

/** Prestadores em cartões no celular (STC-1276), com as ações do ⋯. */
function ListaNoCelular({
  prestadores,
  carregando,
  responsavelId,
  vazio,
  menu,
  onGerarSenha,
}: {
  prestadores: Prestador[];
  carregando: boolean;
  responsavelId: number | null;
  vazio: string;
  menu: (prestador: Prestador) => React.ReactNode;
  onGerarSenha: (prestador: Prestador) => void;
}) {
  if (carregando) {
    return (
      <div className="flex flex-col gap-2">
        {Array.from({ length: 2 }, (_, indice) => (
          <Skeleton key={indice} className="h-24 w-full rounded-lg" />
        ))}
      </div>
    );
  }
  if (prestadores.length === 0) {
    return <p className="py-8 text-center text-sm font-medium text-muted-foreground">{vazio}</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {prestadores.map((prestador) => (
        <li
          key={prestador.id}
          className={cn(
            "flex flex-col gap-1 rounded-lg border border-border bg-card px-3 py-2.5",
            !prestador.ativo && "text-muted-foreground",
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[14.5px] font-semibold break-words">{prestador.nome}</p>
              {prestador.id === responsavelId && (
                <span className="inline-flex rounded-full bg-emerald-600/10 px-2 py-0.5 text-[11.5px] font-semibold text-emerald-800">
                  Responsável pela ronda
                </span>
              )}
              {!prestador.ativo && (
                <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-[11.5px] font-semibold">
                  Desativado
                </span>
              )}
            </div>
            <div className="-mt-1 -mr-1 shrink-0">{menu(prestador)}</div>
          </div>
          {prestador.contato && (
            <p className="text-[13px] break-words">
              <ContatoComLigar contato={prestador.contato} />
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted-foreground">
            <button
              type="button"
              onClick={() => copiar(prestador.codigo_acesso, "Código copiado.")}
              aria-label={`Copiar o código ${prestador.codigo_acesso}`}
              className="inline-flex items-center gap-1.5 rounded font-mono text-[13px] font-semibold tracking-wider text-foreground focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
            >
              {prestador.codigo_acesso}
              <Copy aria-hidden className="size-3 opacity-60" />
            </button>
            {!prestador.tem_senha && prestador.ativo ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-[12.5px]"
                onClick={() => onGerarSenha(prestador)}
              >
                <KeyRound aria-hidden />
                Gerar senha
              </Button>
            ) : (
              <span className={cn(prestador.bloqueado && "font-semibold text-destructive")}>
                {textoDaSenha(prestador)}
              </span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * Prestadores terceirizados que atendem a unidade (STC-1045). Quem gere a
 * unidade cadastra, gera a senha e passa ao prestador o código e a senha;
 * no prestador que atende também outra coordenação, a senha e a desativação
 * ficam com o Admin (o servidor recusa, com a mensagem).
 */
export function AbaPrestadores({
  unidade,
  onAbrirPerfil,
}: {
  unidade: UnidadeManutencaoDetalhe;
  onAbrirPerfil: () => void;
}) {
  const { prestadores, isLoading, mensagemErro, recarregar, criar, alterar, gerarSenha } =
    usePrestadores(true);
  const [ordenacao, setOrdenacao] = useState<Ordenacao<Campo> | null>(null);
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  // Sem fechar durante o envio (STC-1180).
  const [enviandoNoModal, setEnviandoNoModal] = useState(false);
  const [senhaDe, setSenhaDe] = useState<Prestador | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const [agindo, setAgindo] = useState(false);
  const [mostrarDesativados, setMostrarDesativados] = useState(false);
  const ehMobile = useMediaQuery("(max-width: 639px)");

  const todosDaUnidade = useMemo(
    () => (prestadores ?? []).filter((p) => p.unidades.includes(unidade.id)),
    [prestadores, unidade.id],
  );
  const desativados = todosDaUnidade.filter((p) => !p.ativo).length;
  const daUnidade = useMemo(
    () =>
      ordenarPor(
        mostrarDesativados ? todosDaUnidade : todosDaUnidade.filter((p) => p.ativo),
        ordenacao ?? { campo: "nome", direcao: "asc" },
        CHAVES,
      ),
    [todosDaUnidade, mostrarDesativados, ordenacao],
  );
  // O prestador só faz a ronda da unidade sendo o responsável do perfil:
  // cadastrado e com senha, sem isso, ele lê o QR e não tem ronda.
  const responsavelId = unidade.perfil?.responsavel_prestador ?? null;
  const ativos = todosDaUnidade.filter((p) => p.ativo);
  const semResponsavelNaLista =
    ativos.length > 0 && !ativos.some((p) => p.id === responsavelId);

  async function mudar(prestador: Prestador, payload: Parameters<typeof alterar>[1], aviso: string) {
    setAgindo(true);
    try {
      await alterar(prestador.id, payload);
      toast.success(aviso);
    } catch (falha) {
      toast.error(extrairMensagemErro(falha));
    } finally {
      setAgindo(false);
      setConfirmacao(null);
    }
  }

  function confirmar() {
    if (!confirmacao) return;
    const { tipo, prestador } = confirmacao;
    void (tipo === "desativar"
      ? mudar(prestador, { ativo: false }, "Prestador desativado.")
      : mudar(
          prestador,
          { unidades: prestador.unidades.filter((id) => id !== unidade.id) },
          `Prestador tirado de ${unidade.nome}.`,
        ));
  }

  const alvo = confirmacao?.prestador;
  // `unidades` traz só as unidades que a pessoa gere: com uma só, ele sai
  // da lista dela.
  const ultimaUnidade = alvo !== undefined && alvo.unidades.length <= 1;

  async function salvar(dados: { nome: string; cnpj: string; contato: string }) {
    if (edicao?.tipo === "editar") {
      await alterar(edicao.prestador.id, dados);
      toast.success("Prestador alterado.");
    } else {
      const criado = await criar({ ...dados, unidades: [unidade.id] });
      toast.success("Prestador cadastrado. Gere a senha para ele entrar.");
      setSenhaDe(criado);
    }
    setEdicao(null);
  }

  function menuDoPrestador(prestador: Prestador) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Ações de ${prestador.nome}`}
          >
            <MoreHorizontal aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setEdicao({ tipo: "editar", prestador })}>
            Editar
          </DropdownMenuItem>
          {prestador.ativo && (
            <DropdownMenuItem onSelect={() => setSenhaDe(prestador)}>
              {prestador.tem_senha ? "Gerar outra senha" : "Gerar senha"}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={() =>
              prestador.ativo
                ? setConfirmacao({ tipo: "desativar", prestador })
                : void mudar(
                    prestador,
                    { ativo: true },
                    "Prestador reativado. Gere uma senha nova para ele entrar.",
                  )
            }
          >
            {prestador.ativo ? "Desativar" : "Reativar"}
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive"
            onSelect={() => setConfirmacao({ tipo: "tirar", prestador })}
          >
            <UserRoundX aria-hidden />
            Tirar desta unidade
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 flex-1 text-[13px] text-muted-foreground">
          {ehMobile
            ? "Entra pelo QR Code da sala com o código e a senha."
            : "O prestador entra pelo QR Code da sala com o código de acesso e a senha. Ele faz a ronda da unidade quando é o responsável no Perfil de manutenção."}
        </p>
        <Button
          type="button"
          size="sm"
          className="shrink-0"
          onClick={() => setEdicao({ tipo: "novo" })}
        >
          <Plus aria-hidden />
          Novo prestador
        </Button>
      </div>

      {semResponsavelNaLista && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-600/25 bg-amber-600/5 px-3 py-2 text-[12.5px]"
        >
          Nenhum prestador desta lista é o responsável pela ronda. Para ele fazer as inspeções,
          escolha-o como responsável no Perfil de manutenção.
          <Button type="button" size="sm" variant="outline" onClick={onAbrirPerfil}>
            Abrir o perfil
          </Button>
        </div>
      )}

      {mensagemErro && !prestadores ? (
        <div className="flex flex-col items-center gap-2 p-6 text-sm text-destructive">
          Não foi possível carregar os prestadores: {mensagemErro}
          <Button type="button" variant="outline" size="sm" onClick={recarregar}>
            Tentar novamente
          </Button>
        </div>
      ) : ehMobile ? (
        <ListaNoCelular
          prestadores={daUnidade}
          carregando={isLoading && !prestadores}
          responsavelId={responsavelId}
          vazio={
            desativados > 0
              ? "Nenhum prestador ativo atende esta unidade."
              : "Nenhum prestador atende esta unidade."
          }
          menu={menuDoPrestador}
          onGerarSenha={setSenhaDe}
        />
      ) : (
        <div className="scrollbar-discreta overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full min-w-[760px] table-fixed border-separate border-spacing-0">
            <thead>
              <tr>
                {COLUNAS.map((coluna) =>
                  coluna.campo ? (
                    <CabecalhoOrdenavel
                      key={coluna.campo}
                      campo={coluna.campo}
                      rotulo={coluna.rotulo}
                      ordenacao={ordenacao}
                      onOrdenar={(campo) => setOrdenacao((atual) => proximaOrdenacao(atual, campo))}
                      className={cn(CLASSE_TH, coluna.largura)}
                    />
                  ) : (
                    <th key="acao" className={cn(CLASSE_TH, coluna.largura)}>
                      <span className="sr-only">Ação</span>
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {isLoading && !prestadores ? (
                Array.from({ length: 3 }, (_, indice) => (
                  <tr key={indice}>
                    {COLUNAS.map((_, posicao) => (
                      <td key={posicao} className="border-b border-border p-3">
                        <Skeleton className="h-4 w-20" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : daUnidade.length === 0 ? (
                <tr>
                  <td colSpan={COLUNAS.length} className="px-4 py-10 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <span className="text-sm font-medium text-muted-foreground">
                        {desativados > 0
                          ? "Nenhum prestador ativo atende esta unidade."
                          : "Nenhum prestador atende esta unidade."}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setEdicao({ tipo: "novo" })}
                      >
                        <Plus aria-hidden />
                        Cadastrar prestador
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : (
                daUnidade.map((prestador) => (
                  <tr
                    key={prestador.id}
                    className={cn(
                      "[&>td]:border-b [&>td]:border-border last:[&>td]:border-b-0",
                      !prestador.ativo && "text-muted-foreground",
                    )}
                  >
                    <td className="px-3 py-2.5">
                      <span className="line-clamp-2 text-[13px] font-semibold break-words">
                        {prestador.nome}
                      </span>
                      {prestador.id === responsavelId && (
                        <span className="mt-1 inline-flex rounded-full bg-emerald-600/10 px-2 py-0.5 text-[11.5px] font-semibold text-emerald-800">
                          Responsável pela ronda
                        </span>
                      )}
                      {prestador.cnpj && (
                        <span className="block text-[12px] text-muted-foreground">
                          CNPJ {prestador.cnpj}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-[13px]">
                      <span className="line-clamp-2 break-words">{prestador.contato || "—"}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => copiar(prestador.codigo_acesso, "Código copiado.")}
                        aria-label={`Copiar o código ${prestador.codigo_acesso}`}
                        className="inline-flex items-center gap-1.5 rounded font-mono text-[13px] font-semibold tracking-wider hover:underline focus-visible:ring-2 focus-visible:ring-secondary focus-visible:outline-none"
                      >
                        {prestador.codigo_acesso}
                        <Copy aria-hidden className="size-3 opacity-60" />
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-[13px]">
                      {!prestador.tem_senha && prestador.ativo ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 text-[12.5px]"
                          onClick={() => setSenhaDe(prestador)}
                        >
                          <KeyRound aria-hidden />
                          Gerar senha
                        </Button>
                      ) : prestador.bloqueado ? (
                        <>
                          <span className="font-semibold text-destructive">Bloqueada</span>
                          <span className="block text-[12px] text-muted-foreground">
                            Gere outra senha para liberar agora.
                          </span>
                        </>
                      ) : (
                        textoDaSenha(prestador)
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-[13px]">
                      {prestador.ativo ? "Ativo" : "Desativado"}
                    </td>
                    <td className="px-3 py-2.5 text-right">{menuDoPrestador(prestador)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {desativados > 0 && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="w-fit text-[12.5px] text-muted-foreground"
          onClick={() => setMostrarDesativados((atual) => !atual)}
        >
          {mostrarDesativados ? "Esconder desativados" : `Mostrar desativados (${desativados})`}
        </Button>
      )}

      <Dialog
        open={edicao !== null}
        onOpenChange={(aberto) => !aberto && !enviandoNoModal && setEdicao(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{edicao?.tipo === "editar" ? "Editar prestador" : "Novo prestador"}</DialogTitle>
            <DialogDescription>
              {edicao?.tipo === "editar"
                ? "Os dados valem em todas as unidades que ele atende."
                : `Atende ${unidade.nome}. O código de acesso é gerado pelo Atlas.`}
            </DialogDescription>
          </DialogHeader>
          {edicao && (
            <FormPrestador
              key={edicao.tipo === "editar" ? edicao.prestador.id : "novo"}
              inicial={edicao.tipo === "editar" ? edicao.prestador : null}
              onSalvar={salvar}
              onFechar={() => setEdicao(null)}
              onEnviando={setEnviandoNoModal}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmacao !== null}
        onOpenChange={(aberto) => !aberto && !agindo && setConfirmacao(null)}
        titulo={
          confirmacao?.tipo === "desativar"
            ? "Desativar o prestador?"
            : `Tirar o prestador de ${unidade.nome}?`
        }
        descricao={
          !alvo ? (
            ""
          ) : confirmacao?.tipo === "desativar" ? (
            <>
              <strong>{alvo.nome}</strong> deixa de entrar no Atlas na hora, mesmo no meio de uma
              ronda. Para voltar, reative e gere uma senha nova.
            </>
          ) : ultimaUnidade ? (
            <>
              <strong>{alvo.nome}</strong> deixa de atender esta unidade e sai da sua lista de
              prestadores. Se ele não vai mais atender a BR MED, desative em vez de tirar.
            </>
          ) : (
            <>
              <strong>{alvo.nome}</strong> deixa de atender esta unidade e não abre mais as salas
              dela.
            </>
          )
        }
        textoConfirmar={confirmacao?.tipo === "desativar" ? "Desativar" : "Tirar da unidade"}
        destrutivo
        isLoading={agindo}
        onConfirmar={confirmar}
      />

      {senhaDe && (
        <ModalSenha prestador={senhaDe} onGerar={gerarSenha} onFechar={() => setSenhaDe(null)} />
      )}
    </div>
  );
}
