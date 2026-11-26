import NextAuth from "next-auth";
import type { Account, Session } from "next-auth";
import type { JWT } from "next-auth/jwt";
import Google from "next-auth/providers/google";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { cabecalhosDaRequisicaoAtual } from "@/lib/cabecalhosDoCliente";
import { construirCsp, gerarNonce } from "@/lib/csp";
import { ROTA_DO_PRESTADOR, rotaDeEntradaDoPrestador } from "@/lib/sessaoDoPrestador";
import { tokenComAccessValido } from "@/lib/renovarTokenBackend";
import type { Usuario } from "@/types";

async function trocarTokenComBackend(idToken: string) {
  // Roda no callback do login com Google (/api/auth/callback/google), uma
  // navegação do próprio navegador: os cabeçalhos dela são os da pessoa que
  // está entrando, e vão para a trilha de auditoria do backend.
  const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/google/`, {
    method: "POST",
    headers: { ...(await cabecalhosDaRequisicaoAtual()), "Content-Type": "application/json" },
    body: JSON.stringify({ id_token: idToken }),
  });

  if (!response.ok) {
    throw new Error("Falha ao autenticar com o backend.");
  }

  return response.json() as Promise<{ access: string; refresh: string; user: Usuario }>;
}

// Exportado só para teste, como callbackJwt.
export async function invalidarRefreshNoBackend(refresh: string) {
  try {
    await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/auth/logout/`, {
      method: "POST",
      headers: { ...(await cabecalhosDaRequisicaoAtual()), "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
  } catch (erro) {
    // Best-effort: se o backend estiver fora do ar nesse instante, o cookie
    // local já foi limpo de qualquer forma -- o usuário não fica preso. O
    // refresh só continua válido até expirar sozinho (7 dias) nesse caso raro.
    console.error("Falha ao invalidar o refresh token no logout:", erro);
  }
}

// Extraído do objeto de config da NextAuth pra dar pra testar em isolamento
// (Vitest chama esta função direto, sem precisar montar toda a
// infraestrutura de middleware/servidor). Achado no code review do Tech
// Lead (STC-239): script-src usava 'unsafe-inline' -- migrado pra nonce,
// gerado aqui (por requisição). O "allow" de antes (return true) virou
// "monta uma NextResponse.next() com o CSP nonce'd e devolve ela" -- a
// árvore de decisão de autorização em si (quem passa, quem é bloqueado,
// quem é redirecionado) não mudou em nada, só o que a rota permitida
// carrega de volta.
export function autorizado({
  auth: sessao,
  request,
}: {
  auth: Session | null;
  request: NextRequest;
}) {
  const caminho = request.nextUrl.pathname;
  // As telas do prestador terceirizado (STC-1045) não usam a sessão do
  // Google: a dele fica num cookie próprio, conferido pelo backend.
  const telaDoPrestador =
    caminho === ROTA_DO_PRESTADOR || caminho.startsWith(`${ROTA_DO_PRESTADOR}/`);
  const emLogin = caminho.startsWith("/login") || telaDoPrestador;

  if (!emLogin) {
    if (sessao?.error === "BackendAuthError") {
      const destino = new URL("/login", request.nextUrl.origin);
      destino.searchParams.set("error", "BackendAuthError");
      const resposta = NextResponse.redirect(destino);
      // Limpa a sessão quebrada (autenticada no Google, mas sem confirmação
      // do backend) pra próxima tentativa de login começar do zero.
      for (const cookie of request.cookies.getAll()) {
        if (cookie.name.endsWith("authjs.session-token")) {
          resposta.cookies.delete(cookie.name);
        }
      }
      return resposta;
    }

    // usuarioId só existe quando o backend confirmou o login (token.backendUser).
    // backendAccessToken não fica na sessão do cliente — ver route.ts do proxy.
    if (!sessao?.user?.usuarioId) {
      // O QR Code da sala aberto sem login: a tela pergunta se é da BR MED
      // (login Google) ou prestador (código e senha).
      const sala = caminho.match(/^\/modulos\/gestao-manutencao\/sala\/([^/]+)\/?$/);
      if (sala) {
        let codigo: string | null = null;
        try {
          codigo = decodeURIComponent(sala[1]);
        } catch {
          // Endereço malformado (ex.: "%E0"): a entrada abre sem a sala.
        }
        return NextResponse.redirect(
          new URL(rotaDeEntradaDoPrestador(codigo), request.nextUrl.origin),
        );
      }
      return false;
    }
  }

  const nonce = gerarNonce();
  const csp = construirCsp(nonce);
  // Nos headers da REQUISIÇÃO (não só da resposta): é assim que o Next.js
  // detecta e aplica o mesmo nonce sozinho nos scripts inline que ele
  // injeta na hidratação -- ver comentário em src/lib/csp.ts. x-nonce à
  // parte, cru: app/layout.tsx lê isso via headers() só pelo efeito
  // colateral de tirar as páginas da renderização estática (obrigatório
  // pra um nonce POR REQUISIÇÃO valer de algo -- uma página pré-renderizada
  // em build time nunca teria o nonce certo no HTML gerado).
  const cabecalhosDaRequisicao = new Headers(request.headers);
  cabecalhosDaRequisicao.set("x-nonce", nonce);
  cabecalhosDaRequisicao.set("Content-Security-Policy", csp);
  const resposta = NextResponse.next({ request: { headers: cabecalhosDaRequisicao } });
  resposta.headers.set("Content-Security-Policy", csp);
  return resposta;
}

// Extraído pelo mesmo motivo de autorizado(): testar sem montar o NextAuth.
export async function callbackJwt({ token, account }: { token: JWT; account?: Account | null }) {
  if (account?.id_token) {
    try {
      const dados = await trocarTokenComBackend(account.id_token);
      token.backendAccessToken = dados.access;
      token.backendRefreshToken = dados.refresh;
      token.backendUser = dados.user;
      delete token.error;
      delete token.backendRefreshRecusado;
    } catch (erro) {
      // Sem isso, timeout/conexão recusada/500 do backend/corpo inválido
      // caem todos no mesmo "BackendAuthError" genérico sem nenhum
      // rastro -- impossível diferenciar uma falha transitória de um
      // problema real sem ver o motivo real no terminal do dev server.
      console.error("Falha ao trocar token com o backend:", erro);
      token.error = "BackendAuthError";
    }
    return token;
  }
  // Este callback roda no /api/auth/session e no middleware, e os dois
  // regravam o cookie de sessão a partir do token devolvido aqui. Com o
  // access vencido, renova antes -- senão uma resposta gerada com o
  // cookie de antes de uma renovação, chegando depois dela, regravaria o
  // refresh já rotacionado. A renovação do dia a dia (401 de uma chamada
  // ao backend) é do navegador: src/lib/renovarSessao.ts.
  return tokenComAccessValido(token);
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async signIn({ profile }) {
      if (!profile?.email_verified) return false;
      if (!profile.email?.endsWith("@grupobrmed.com.br")) return false;
      // hd só vem preenchido em contas Workspace; quando presente, precisa bater
      // com o domínio — o backend reforça a mesma checagem como fonte da verdade.
      if (profile.hd && profile.hd !== "grupobrmed.com.br") return false;
      return true;
    },
    jwt: callbackJwt,
    async session({ session, token }) {
      session.error = token.error;
      if (token.backendUser) {
        const { id: usuarioId, ...dadosUsuario } = token.backendUser;
        session.user = { ...session.user, ...dadosUsuario, usuarioId };
      }
      return session;
    },
    authorized: autorizado,
  },
  events: {
    // Roda server-side toda vez que signOut() é chamado -- cobre tanto o
    // automático (interceptor de 401 em src/lib/api.ts) quanto o botão
    // manual "Sair" (STC-192), sem precisar tocar em nenhum dos dois. Sem
    // isso, o refresh token continuava válido no backend por até 7 dias
    // depois do usuário já ter "saído" da conta no navegador.
    async signOut(mensagem) {
      if ("token" in mensagem && mensagem.token?.backendRefreshToken) {
        await invalidarRefreshNoBackend(mensagem.token.backendRefreshToken);
      }
    },
  },
});
