# Planejamento Técnico — Frontend
## Plataforma Web de Operações · Módulo Gestão de Demandas

**Stack:** Next.js 15 (App Router) · React · TypeScript · Tailwind CSS · shadcn/ui · NextAuth
**Repositório:** `QualidadeGestaoBRMED/operacoes-web-frontend`
**Início:** 08/07/2026 · **Entrega:** 05/08/2026

---

## Visão Geral da Estrutura de Diretórios

```
frontend/
└── src/
    ├── app/
    │   ├── (auth)/
    │   │   └── login/
    │   │       └── page.tsx            → Tela de login Google
    │   ├── hub/
    │   │   └── page.tsx                → Hub de Módulos
    │   ├── modulos/
    │   │   └── gestao-demandas/
    │   │       └── page.tsx            → Kanban
    │   ├── api/
    │   │   └── auth/[...nextauth]/
    │   │       └── route.ts            → Handler do NextAuth
    │   ├── layout.tsx                  → Layout raiz com Providers
    │   └── middleware.ts               → Proteção de rotas autenticadas
    ├── components/
    │   ├── ui/                         → Componentes base shadcn/ui (Button, Input, Badge, Dialog, Select, Tooltip, Skeleton)
    │   ├── layout/                     → Sidebar, Topbar, NotificacaoBadge
    │   ├── kanban/
    │   │   ├── KanbanBoard.tsx
    │   │   ├── KanbanColumn.tsx
    │   │   └── DemandaCard.tsx
    │   └── demanda/
    │       ├── FormNovaDemanda.tsx     → Modal de criação
    │       ├── DetalheCard.tsx         → Modal de detalhe
    │       ├── ComentarioFeed.tsx      → Aba Comentários
    │       ├── AnexoList.tsx           → Aba Anexos
    │       └── HistoricoTimeline.tsx   → Aba Histórico
    ├── lib/
    │   └── api.ts                      → Axios client com interceptors de auth
    ├── hooks/
    │   ├── useAuth.ts
    │   ├── useDemandas.ts
    │   ├── useComentarios.ts
    │   ├── useAnexos.ts
    │   └── useNotificacoes.ts
    └── types/
        └── index.ts                    → Interfaces TypeScript para todas as entidades
```

> ✅ **Correções à árvore acima, conforme implementado na STC-163:**
> - `middleware.ts` fica em `src/middleware.ts` (irmão de `app/`), não dentro de `app/`.
> - `src/auth.ts` (novo, não estava na árvore): config do NextAuth. `app/api/auth/[...nextauth]/route.ts` só reexporta os handlers dele.
> - `src/app/providers.tsx` (novo): wrapper Client Component do `SessionProvider`, usado em `layout.tsx`.
> - `src/types/next-auth.d.ts` (novo): augmentation de tipos do NextAuth.
> - `src/app/hub/page.tsx` e `src/app/modulos/gestao-demandas/page.tsx` já existem desde a STC-162 (placeholders); ainda não são o Hub/Kanban finais.

> ✅ **Correções à árvore acima, conforme implementado na STC-165/STC-166 (estado em 17/07/2026):**
> - `src/app/(app)/` é um route group (não aparece na URL) — `hub/` e `modulos/` ficam dentro dele, ao lado de um `layout.tsx` próprio que monta o `AppShell`. `src/app/(auth)/login/` segue o mesmo padrão pro login.
> - `src/app/(app)/hub/page.tsx` hoje só redireciona pra `/modulos/gestao-demandas` — conteúdo real preservado em `HubContent.tsx`, ao lado (ver 4.2).
> - `src/components/kanban/` ganhou `KanbanFiltros.tsx` e `ResumoCards.tsx`, além dos 3 já previstos.
> - `src/components/demanda/` (formulário, modal de detalhe, abas) **ainda não existe** — Pacotes 4.5/5, não iniciados.
> - `src/lib/` tem mais arquivos que só `api.ts`: `demandas.ts` (chamadas HTTP do módulo), `erros.ts` (parser de erro do DRF), `plataforma.ts` (unidades), `kanban.ts` (lógica de negócio pura do board, testável), `utils.ts` (`cn`, `nomeExibicao`, `iniciaisDe`).
> - `src/hooks/` tem mais que os 5 previstos: `useDemandas.ts`, `useDemandaMutations.ts`, `useResumoDemandas.ts`, `useUnidades.ts`, `useCategorias.ts`. `useComentarios`/`useAnexos`/`useNotificacoes` ainda não existem (Pacote 5).
> - `src/config/` (novo, não estava na árvore): `modulos-futuros.ts` e `paginas.ts` — fontes únicas de verdade consumidas por mais de uma tela (Sidebar/Hub/Topbar), pra não duplicar a mesma lista em vários lugares.
> - `public/brand/` (novo): logo real da marca (`logo-brmed.webp`).
> - `vitest.config.ts`/`vitest.setup.ts` (novos, raiz do projeto): infraestrutura de teste — ver 6.2.

> ✅ **Correções à árvore acima, estado em 28/07/2026 (Pacote 7, STC-186):**
> - `src/components/ui/` ganhou `popover.tsx` (wrapper do `Popover` do pacote `radix-ui`, mesmo padrão de `dialog.tsx`/`dropdown-menu.tsx` — sem dependência nova).
> - `src/hooks/` ganhou `useMediaQuery.ts` — hook genérico (`matchMedia` + listener de `change`, `useLayoutEffect` isomorfo pra evitar flash de layout errado no 1º paint), usado hoje só por `KanbanFiltros.tsx` mas escrito pra ser reaproveitável.
> - `src/test-utils/fixtures.ts` (novo, STC-171 — ver 6.2): fixtures de `Demanda`/`DemandaResponsavel` compartilhadas entre `kanban.test.ts` e os testes de componente novos.

---

## Pacote 1 — Infraestrutura e Configuração de Ambiente
**Datas:** 08/07 – 09/07 · 2 dias úteis
**Status:** ✅ Concluído (STC-162)

### 1.1 Inicialização do Projeto

```bash
npx create-next-app@latest . \
  --typescript --tailwind --app --src-dir \
  --import-alias "@/*"
```

- Criar estrutura de diretórios conforme acima
- Configurar `tsconfig.json` com path aliases: `@/components`, `@/lib`, `@/hooks`, `@/types`
- Configurar `tailwind.config.ts` com tokens de design BR MED:
  ```js
  colors: {
    brmed: {
      primary:   '#193B4F',
      secondary: '#007891',
      card:      '#F3F3F3',
      border:    '#BFC3C6',
    },
    prio: {
      urgente: '#C0392B',
      alta:    '#D4600A',
      media:   '#9A7300',
      baixa:   '#2CAD6E',
    }
  }
  ```
- Configurar `shadcn/ui` como base de componentes do frontend
- Manter componentes gerados em `src/components/ui`
- Instalar componentes iniciais do `shadcn/ui`:
  - `button`
  - `input`
  - `textarea`
  - `badge`
  - `card`
  - `dialog`
  - `dropdown-menu`
  - `tabs`
  - `tooltip`
  - `select`
  - `separator`
  - `skeleton`
- Ajustar tokens de tema para seguir a identidade BR MED/Atlas
- Instalar dependências:
  - `next-auth` — **adiado de propósito para a STC-163** (fundação não deve trazer autenticação); instalado lá como `next-auth@beta` (v5)
  - `axios`
  - `swr` (ou `@tanstack/react-query`)
  - `react-hook-form`
  - `zod`
  - `@hookform/resolvers`
  - `@dnd-kit/core` `@dnd-kit/sortable` `@dnd-kit/utilities` — **ainda adiado**, só entra na STC-166 (Kanban)
  - `lucide-react`
  - dependências geradas pelo `shadcn/ui`

### 1.2 Deploy na Vercel

- Criar projeto na Vercel apontando para o repositório `operacoes-web-frontend`
- Framework preset: Next.js
- Build command: `npm run build`
- Output/Start: padrão da Vercel para Next.js
- Configurar variáveis de ambiente: `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXT_PUBLIC_API_URL`

> ⚠️ **Pendente.** Projeto ainda não foi criado na Vercel — o frontend só rodou localmente até agora.

---

## Pacote 2 — Autenticação e Controle de Acesso
**Datas:** 10/07 – 14/07 · 3 dias úteis
**Status:** ✅ Concluído — STC-163 **aprovada e mergeada em `main`**. Backend (STC-155, entidades compartilhadas) com PR aberto, aguardando review do Tech Lead, mas não bloqueia nada aqui.

### 2.1 NextAuth com Google Provider

```typescript
// src/app/api/auth/[...nextauth]/route.ts
import NextAuth from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    })
  ],
  callbacks: {
    signIn({ profile }) {
      // Restrição de domínio
      return profile?.email?.endsWith('@grupobrmed.com.br') ?? false
    },
    session({ session, token }) {
      // Adicionar perfil do backend na sessão
      session.user.perfil = token.perfil as string
      return session
    },
  }
})
```

> ✅ **Implementado com adaptações (STC-163).** Código real em `src/auth.ts` (não direto no route handler — `src/app/api/auth/[...nextauth]/route.ts` só faz `export const { GET, POST } = handlers`). Diferenças:
> - `perfil` **não é string** (`'admin_qg'`) — é o objeto `Perfil` completo vindo do backend, com `nivel` numérico (1–4). O exemplo acima está desatualizado nesse ponto.
> - O callback `jwt` (não só `session`) é quem faz a troca do `id_token` pelo JWT do Django, chamando `POST /api/auth/google/` e guardando `backendAccessToken`, `backendRefreshToken` e os dados do usuário no token.
> - Em caso de falha na troca com o backend, o token guarda `error: "BackendAuthError"`, propagado pra sessão — permite mostrar erro na UI sem quebrar o fluxo do NextAuth.
> - Callback `authorized` adicional (usado pelo middleware — ver 2.2), liberando sempre `/login` e exigindo sessão pra tudo o mais.
> - **Mesmo app OAuth do Google (Client ID + Secret) do backend** é reutilizado aqui — não são credenciais separadas.
> - `SessionProvider` precisa de um wrapper Client Component (`src/app/providers.tsx`) porque `src/app/layout.tsx` é Server Component.

### 2.2 Middleware de Proteção de Rotas

```typescript
// src/middleware.ts
import { auth } from '@/app/api/auth/[...nextauth]/route'

export default auth((req) => {
  if (!req.auth && !req.nextUrl.pathname.startsWith('/login')) {
    return Response.redirect(new URL('/login', req.nextUrl))
  }
})

export const config = { matcher: ['/((?!api|_next|favicon).*)'] }
```

> ✅ **Implementado de forma mais simples (STC-163).** Em vez do `if` manual, usa o padrão idiomático do NextAuth v5: `export { auth as middleware } from "@/auth"`, delegando a decisão pro callback `authorized` definido em `src/auth.ts` (seção 2.1). Testado: `GET /hub` sem sessão → `307` para `/login?callbackUrl=...`.

### 2.3 Hook `useAuth`

```typescript
// src/hooks/useAuth.ts
export function useAuth() {
  const { data: session, status } = useSession()
  return {
    user: session?.user,
    perfil: session?.user?.perfil,
    isLoading: status === 'loading',
    isAdminQG: session?.user?.perfil === 'admin_qg',
    isAdminOps: ['admin_qg', 'admin_ops'].includes(session?.user?.perfil ?? ''),
  }
}
```

> ✅ **Implementado com a correção de contrato (STC-163).** `perfil` é numérico (`nivel`), não string — o exemplo acima nunca teria funcionado contra o backend real:
> ```typescript
> const NIVEL_ADMIN_QG = 1
> const NIVEL_ADMIN_OPERACOES = 2
> const nivel = session?.user?.perfil?.nivel
> // isAdminQG: nivel === NIVEL_ADMIN_QG
> // isAdminOps: nivel !== undefined && nivel <= NIVEL_ADMIN_OPERACOES
> ```
> Bate exatamente com `accounts/permissions.py` do backend.

### 2.4 API Client com Autenticação

```typescript
// src/lib/api.ts
import axios from 'axios'
import { getSession } from 'next-auth/react'

const api = axios.create({ baseURL: process.env.NEXT_PUBLIC_API_URL })

api.interceptors.request.use(async (config) => {
  const session = await getSession()
  if (session?.backendAccessToken) {
    config.headers.Authorization = `Bearer ${session.backendAccessToken}`
  }
  return config
})

export default api
```

> ✅ **Implementado, mais um interceptor (STC-163).** Igual ao exemplo, mais um interceptor de **response**: em qualquer `401`, chama `signOut({ redirectTo: "/login" })`. Não há renovação silenciosa de token via refresh — ver nota sobre isso no `PLANEJAMENTO.md` do backend (seção 2.2).

### 2.5 Contrato de Rotas Consumidas

Padrão oficial da API:
- Autenticação: `/api/auth/...`
- Recursos compartilhados do hub: `/api/plataforma/...`
- Recursos exclusivos de módulos: `/api/modulos/{codigo-do-modulo}/...`
- Para Gestão de Demandas: `/api/modulos/gestao-demandas/...`
- Todas as rotas DRF usam barra final (`/`)
- Nomes compostos usam kebab-case, exemplo: `/api/plataforma/permissoes-usuario/`

Rotas principais consumidas pelo frontend:
- `POST /api/auth/google/`
- `GET /api/auth/me/`
- `POST /api/auth/logout/` — faltava nessa lista; implementado na STC-154, já consumido pelo interceptor de 401 (seção 2.4)
- `GET /api/plataforma/unidades/`
- `GET /api/plataforma/setores/`
- `GET/POST /api/plataforma/permissoes-usuario/`
- `GET /api/plataforma/notificacoes/`
- `PATCH /api/plataforma/notificacoes/{id}/marcar-lida/`
- `GET/POST /api/modulos/gestao-demandas/demandas/`
- `GET/PATCH/DELETE /api/modulos/gestao-demandas/demandas/{id}/`
- `PATCH /api/modulos/gestao-demandas/demandas/{id}/status/`
- `GET/POST /api/modulos/gestao-demandas/demandas/{id}/comentarios/` — ✅ backend pronto (STC-159)
- `GET/POST /api/modulos/gestao-demandas/demandas/{id}/anexos/`
- `GET /api/modulos/gestao-demandas/demandas/{id}/anexos/{anexo_id}/presigned-url/`
- `GET /api/modulos/gestao-demandas/demandas/{id}/historico/` — ✅ backend pronto (STC-159)
- `GET /api/modulos/gestao-demandas/demandas/{id}/timeline/` — ✅ backend pronto (STC-159), **não previsto neste plano**: junta `historico` + `comentarios` num feed só, ordenado por `created_at` (mais antigo primeiro). Cada item vem com `tipo` ("historico" ou "comentario") e `chave` (string única pro item, tipo+id — os dois models têm sequências de id independentes, então um `HistoricoAlteracao` e um `Comentario` podem ter o mesmo `id` numérico)

### 2.6 Tipos TypeScript

```typescript
// src/types/index.ts
export interface Perfil { id: number; nome: string; nivel: number }
export interface Unidade { id: number; nome: string; codigo: string; cidade: string }
export interface Setor { id: number; nome: string; codigo: string; modulo_id: number }
export interface Usuario { id: number; nome: string; email: string; perfil: Perfil; unidade?: Unidade; setor?: Setor }

export type Prioridade = 'baixa' | 'media' | 'alta' | 'urgente'
export type Status = 'backlog' | 'em_andamento' | 'em_revisao' | 'concluido' | 'lixeira'

export interface Demanda {
  id: number
  titulo: string
  descricao: string
  tipo_operacao: string
  prioridade: Prioridade
  status: Status
  unidade: Unidade
  setor?: Setor
  solicitante: Usuario
  aprovador?: Usuario
  responsaveis: DemandaResponsavel[]
  etiquetas: Etiqueta[]
  categoria?: Categoria
  data_prevista: string
  data_conclusao?: string
  confidencial: boolean
  pode_editar: boolean
  created_at: string
}

export interface DemandaResponsavel { usuario: Usuario; tipo: 'principal' | 'colaborador' }
export interface Categoria { id: number; nome: string; modulo_id: number }
export interface Etiqueta { id: number; nome: string; cor: string }
export interface Comentario { id: number; autor: Usuario; conteudo: string; created_at: string }
export interface Anexo { id: number; nome_arquivo: string; tipo_mime: string; enviado_por: Usuario; created_at: string }
export interface HistoricoAlteracao { id: number; usuario: Usuario; campo_alterado: string; valor_anterior: string; valor_novo: string; created_at: string }
export interface Notificacao { id: number; tipo: string; titulo: string; lida: boolean; created_at: string }
```

> ✅ **Só `Usuario`/`Perfil` criados por enquanto (STC-163)**, e com campos batendo com o `UsuarioSerializer` real do backend (`username`, `first_name`/`last_name` em vez de `nome`, `unidade_id`/`setor_id` em vez de objetos aninhados). O resto (`Demanda`, `Comentario`, `Anexo`, `HistoricoAlteracao`, `Notificacao`, `Unidade`, `Setor`) fica pra **STC-165**, quando o módulo de Demandas existir no backend — tipar contra uma API que não existe ainda não faz sentido.
>
> Também foi preciso criar `src/types/next-auth.d.ts` (não estava nesse plano) pra estender `Session`/`JWT` do NextAuth com `backendAccessToken` e afins. **Pegadinha da v5 beta:** a augmentation tem que ser em `declare module "@auth/core/types"` e `"@auth/core/jwt"` — `"next-auth"` e `"next-auth/jwt"` não funcionam pra isso nessa versão (são só reexport, a interface de verdade mora em `@auth/core`). E o `id` do `Usuario` do Django é exposto como `session.user.usuarioId`, não `session.user.id` — esse já é o `sub` (string) do Google, tipos incompatíveis (`number` vs `string`).

---

## Pacote 3 — Módulo de Demandas (Backend)
**Datas:** 15/07 – 21/07 · 5 dias úteis

> Pacote predominantemente backend. Ver `PLANEJAMENTO.md` do backend.
> No frontend: preparar o hook `useDemandas` e os tipos para que o Pacote 4 
> (Kanban) possa começar integrado desde o início.

> ✅ **Backend concluído (STC-156)** — `demandas` app completo: models, serializers, ViewSets com RBAC, transições do Kanban, e `GET /api/modulos/gestao-demandas/resumo/` no formato exato que a Hub (STC-164) já espera. Mergeado em `main`.
>
> ✅ **Frontend concluído (STC-165)** — tipos/serviços/hooks de Gestão de Demandas, verificados campo a campo contra o contrato real do backend (não contra este documento, que já estava desatualizado em alguns pontos — ver 2.6). `src/types/index.ts` ganhou `Unidade`, `Setor`, `TipoGestao`, `Categoria`, `Etiqueta`, `Demanda`, `DemandaPayload`, `DemandaStatusPayload`, `DemandaFiltros`, `ResumoDemandas`. `src/lib/erros.ts` (novo) normaliza os 3 formatos de erro do DRF numa string exibível. `src/lib/demandas.ts` (novo) concentra as chamadas HTTP do módulo; `src/hooks/useDemandas.ts`/`useDemandaMutations.ts` (novos) envolvem isso em SWR. PR aberto (`origin/STC-165-...`).
>
> **Bug de backend achado durante a STC-165, corrigido à parte (STC-177):** `?search=`/`?ordering=` no `DemandaViewSet` eram aceitos e ignorados silenciosamente — `filter_backends` declarado na view substitui por completo o `DEFAULT_FILTER_BACKENDS` global em vez de somar a ele, e faltava `SearchFilter`/`OrderingFilter` na lista. Branch própria off `main`, mergeada.

### 3.1 Hook `useDemandas`

```typescript
// src/hooks/useDemandas.ts
import useSWR from 'swr'
import api from '@/lib/api'

export function useDemandas(filters?: Record<string, string>) {
  const params = new URLSearchParams(filters)
  const { data, error, mutate } = useSWR(
    `/modulos/gestao-demandas/demandas/?${params}`,
    (url) => api.get(url).then(r => r.data)
  )
  return { demandas: data ?? [], isLoading: !error && !data, mutate }
}

export async function criarDemanda(payload: Partial<Demanda>) {
  const res = await api.post('/modulos/gestao-demandas/demandas/', payload)
  return res.data
}

export async function atualizarStatus(id: number, status: Status, extra?: object) {
  const res = await api.patch(`/modulos/gestao-demandas/demandas/${id}/status/`, { status, ...extra })
  return res.data
}
```

---

## Pacote 4 — Interface Kanban e Formulários
**Datas:** 22/07 – 27/07 · 4 dias úteis

### 4.1 Layout Base

Componentes em `src/components/layout/`:
- `Sidebar.tsx`: logo BR MED, links de módulos, avatar do usuário logado
- `Topbar.tsx`: título da página, botão "Nova Demanda", badge de notificações
- `NotificacaoBadge.tsx`: círculo vermelho com contagem de não lidas

Layout em `src/app/layout.tsx`:
```tsx
<SessionProvider>
  <div className="flex h-screen">
    <Sidebar />
    <main className="flex-1 overflow-y-auto bg-gray-50">
      <Topbar />
      {children}
    </main>
  </div>
</SessionProvider>
```

> ✅ **Adiantado e implementado (STC-164, antes do prazo do Pacote 4).** `Sidebar.tsx`/`Topbar.tsx` em `src/components/layout/`, mas o layout real usa `AppShell.tsx` (client component) em vez do `<SessionProvider>` direto no `layout.tsx` — precisa de estado (`useState`) pra sidebar recolhível, que só funciona em client component. Fica em `src/app/(app)/layout.tsx`, aplicado via route group (não afeta a URL). `NotificacaoBadge.tsx` ainda não existe — o sino no Topbar é só visual por enquanto.
>
> **Bug achado e corrigido depois do merge com a STC-163:** a STC-164 foi criada antes da STC-163 (autenticação) existir, então `AppShell` nunca tinha sido conectado à sessão real — `Topbar` sempre recebia `usuario=undefined`, mostrando avatar "?" e "Não autenticado" pra qualquer usuário logado de verdade. Corrigido: `AppShell` agora chama `useAuth()` e deriva nome/iniciais da sessão real.
>
> **Reestruturado de novo durante a STC-166**, comparando lado a lado com as telas reais do ProntuAI (outro produto BR MED, mesma identidade visual): a logo (`public/brand/logo-brmed.webp`) voltou pra dentro da `Sidebar` (não fica mais numa faixa de topo separada — inspecionar o DOM real do ProntuAI mostrou que a "costura visual" entre header e sidebar é só as duas cores baterem, não um componente único); `Topbar` virou uma faixa escura (`bg-sidebar`) com título de página dinâmico (`src/config/paginas.ts`, mesmo padrão de fonte única já usado em `modulos-futuros.ts`) em vez do bloco claro com busca global original; a busca global foi removida (cada módulo/tela decide se precisa de busca própria — o Kanban tem a sua, escopada); `main` ganhou cantos arredondados do lado esquerdo (`rounded-tl-3xl rounded-bl-3xl`, só com a sidebar visível) e a sidebar passou a animar largura ao invés de montar/desmontar (`AppShell.tsx`).
>
> **Pegadinha de layout achada e corrigida duas vezes:** dar a `main` `overflow-hidden` (pra impedir que o scroll dela "roubasse" o scroll por coluna do Kanban) causava um corte sem nenhum jeito de alcançar o conteúdo em telas baixas (celular em paisagem, janela pequena) quando o cabeçalho do Kanban não cabia. Resolvido restaurando `overflow-y-auto`, mas com segurança desta vez: a cadeia `min-h-0` completa (`KanbanBoard` → fileira de colunas → lista de cards) garante que no caso normal nada extravasa `main`, então esse scroll fica dormente e cada coluna continua rolando por conta própria — só entra em ação no caso extremo.
>
> ✅ **STC-192 — Logout e foto de perfil na Topbar (Pacote 7, pós-planejamento original).** Não existia nenhum jeito de sair da conta pela interface — o único `signOut` do projeto era automático, disparado só em resposta a um 401 (`src/lib/api.ts`). Avatar+nome na Topbar virou o trigger de um `DropdownMenu` (shadcn/radix, já existia em `components/ui`) com um item "Sair". `AvatarUsuario` (novo) usa a foto real da conta Google quando existe (`session.user.image`, já preenchido pelo Auth.js antes do callback `session()` rodar — nenhuma mudança de tipo necessária), com fallback automático pro círculo de iniciais se não houver foto ou ela falhar ao carregar (`onError`); `referrerPolicy="no-referrer"` porque o Google recusa servir a imagem sem isso. Mergeada em `main`.
>
> **STC-208 — Renovação automática do token de acesso (Pacote 7).** Fecha a lacuna registrada desde a STC-163 (seção 2.4): access token expirado (1h) forçava logout completo mesmo com o refresh (7 dias, backend STC-194) ainda válido. Renovação silenciosa fica no **proxy BFF** (`src/app/api/backend/[...path]/route.ts`), reativa a um `401` — decisão de arquitetura: não dá pra fazer no callback `jwt` de `src/auth.ts`, porque `getToken()` (usado pelo proxy) não dispara esse callback, e o `middleware.ts` (que dispara) exclui `/api` do matcher. Fluxo: encaminha com o access atual; em `401`, renova via `POST /api/auth/refresh/`, reenvia a requisição original (corpo já bufferizado) e reescreve o cookie de sessão. Dedupe de renovação concorrente via `Map` em memória (chave = refresh antigo) — limitação documentada: só evita corrida dentro do mesmo processo Node, não é lock distribuído entre instâncias serverless. `events.signOut` do NextAuth passou a invalidar o refresh no backend (`POST /api/auth/logout/`) — nem o `signOut` automático (401) nem o botão manual da STC-192 faziam isso, deixando o refresh válido por até 7 dias após o usuário já ter "saído". Achado próprio: `encode()` que reescreve o cookie sem try/catch derrubava com 500 uma resposta que já tinha renovado certo. Mergeada em `main`.
>
> **STC-611 — Renovação passa para o navegador (substitui o desenho da STC-208 acima).** Renovar no proxy, com o refresh do cookie que veio na requisição que falhou, deslogava quem voltava para a aba depois que o access expirava: o SWR revalida tudo de uma vez, e as requisições que chegam logo depois da primeira renovação ainda carregam a cópia antiga do cookie, renovando com um refresh que a rotação acabou de revogar (diagnóstico e teste comparativo na STC-609). Agora, no modelo do `lib/auth-fetch.ts` do ProntuAI: os proxies (`api/backend/[...path]` e `api/media/evidencia-vigente`) só encaminham e devolvem `401`; `POST /api/sessao/renovar` renova a partir do cookie **atual** e devolve `200` (cookie regravado), `503` com `Retry-After` (outra renovação do mesmo refresh em andamento no backend, janela de tolerância da STC-610) ou `401`; `src/lib/renovarSessao.ts` faz uma renovação por vez na aba, espera o `Retry-After` no `503` (até 3 tentativas), e `encerrarSessao()` chama `signOut` uma vez só; o interceptor do `api.ts` renova e repete a requisição uma vez antes de levar ao login, e o preview de PDF usa `fetchComRenovacao()`. O cookie de sessão tem outros escritores além da rota de renovação (o `/api/auth/session` e o middleware do NextAuth regravam o cookie inteiro a partir da cópia recebida), então o callback `jwt` também renova um access vencido (`tokenComAccessValido`): um `/session` que sai com o cookie antigo está em andamento justo na renovação, cai na janela do backend e recebe o mesmo par, e todos os escritores convergem. A rota de renovação não rotaciona um par cujo access ainda vale mais de 60s (alguém já renovou), para nenhum escritor regravar um refresh revogado com access válido. No navegador, requisição que saiu antes da última renovação terminar só é repetida, sem renovar de novo. Coberto por `e2e/renovacao-sessao.spec.ts` (access já expirado ao abrir; voltar para a aba depois de expirar; duas abas voltando juntas; renovação concorrente lenta com `503`; sessão inválida com um único `signOut`; "Sair" revogando no backend); o caso do `/session` lento (mesmo nome de cookie, só reproduzível fora da build de produção sobre HTTP) foi validado à parte com o harness da STC-609.
>
> **STC-210 — Página de login redesenhada, split-screen (Pacote 7).** Painel esquerdo decorativo inspirado no ProntuAI (outro produto BR MED). Achado no review: `background-image` via CSS perdia a otimização do `next/image` (formato automático, srcset responsivo) — trocado por `<Image fill>` com wrapper `relative z-10` no conteúdo (sem isso, o `Image` de fundo, `position:absolute`, pintava por cima do conteúdo estático — regra de stacking do CSS: elemento posicionado pinta depois do conteúdo em fluxo normal, mesmo vindo antes no DOM). Sem achado crítico no review do Tech Lead. Mergeada em `main`.

### 4.2 Hub de Módulos

`src/app/hub/page.tsx` — cards de módulos:
- **Gestão de Demandas** (ativo — link para `/modulos/gestao-demandas`)
- Legalização, Gestão RH, Manutenção, Indicadores (badges "Em breve", desabilitados)

> ✅ **Adiantado e implementado (STC-164), com escopo maior que o descrito aqui.** Fica em `src/app/(app)/hub/page.tsx`. Diferenças:
> - Grade uniforme (todos os cards do mesmo tamanho, não um destaque maior), scrollável — mais módulos entram como novas linhas, sem redesenhar o layout.
> - Lista de módulos maior e ajustada: Gestão de Demandas, Legalização, Gestão RH, Arquitetura, Diário de Bordo, Gestão de Calibração de Equipamentos (substituindo "Manutenção"/"Indicadores" do exemplo original).
> - Card do módulo ativo mostra **estatísticas com cor de urgência** (ex.: "14 atrasadas" em âmbar), não só um número positivo — decisão tomada depois de comparar com a referência de "central de operações" que a gerente pediu.
> - Painel **"Ocorrências que precisam de decisão hoje"** no topo da página (`src/components/hub/OcorrenciasPanel.tsx`), cruzando os módulos ativos — não estava neste plano original.
> - Hoje tudo roda com dado mockado. O contrato real (`GET /api/modulos/{codigo}/resumo/`, por módulo — nunca centralizado) está documentado no Plano de Ação (seção 4) e no `PLANEJAMENTO.md` do backend (Pacote 3, seção 3.6). **O backend já existe (STC-156, concluído)** — trocar o mock pela chamada real fica para o Pacote 4, quando a branch for mergeada.
>
> **⚠️ Hub desativado da navegação (decisão pós-implementação, ainda na STC-164).** Com um módulo só ativo (Gestão de Demandas), um painel agregador cross-módulo não tem o que agregar ainda — só deixaria a tela mais confusa pro piloto. Mudanças: "Hub" virou item bloqueado "em breve" na `Sidebar` (mesmo tratamento visual dos outros módulos futuros); `src/app/page.tsx` (raiz) e o fallback de `redirectTo` no botão de login (`src/app/(auth)/login/page.tsx`) apontam pra `/modulos/gestao-demandas` em vez de `/hub`. **Nada foi apagado** — página, rota e componentes do Hub continuam intactos em `src/app/(app)/hub/`, só sem porta de entrada pela navegação. Reativar: mover "Hub" de volta pro topo da `Sidebar` como `SidebarLink` e trocar os dois redirects de volta pra `/hub`.

### 4.3 Kanban Board

**`KanbanBoard.tsx`**:
```tsx
const COLUNAS: { key: Status; label: string }[] = [
  { key: 'backlog',      label: 'Backlog' },
  { key: 'em_andamento', label: 'Em Andamento' },
  { key: 'em_revisao',   label: 'Em Revisão' },
  { key: 'concluido',    label: 'Concluído' },
  { key: 'lixeira',      label: 'Lixeira' },
]
```

- Usar `@dnd-kit` para drag-and-drop entre colunas
- Ao soltar em nova coluna: identificar transições que exigem dados extras, abrir modal quando necessário e chamar `atualizarStatus(id, novoStatus, extra)`
- Backend é a fonte de verdade: se `PATCH /api/modulos/gestao-demandas/demandas/{id}/status/` retornar `400` ou `403`, desfazer o movimento visual, chamar `mutate()` e exibir a mensagem retornada pela API
- Transições com aprovador, responsável, justificativa ou permissão administrativa: abrir modal de confirmação antes de chamar a API
- Não esconder a coluna como forma de segurança; permissões reais e bloqueios de transição ficam no backend
- Animação: `transform` CSS na coluna que recebe o card (highlight de 300ms)

**`KanbanColumn.tsx`**:
- Header: nome da coluna + badge com contagem de cards
- Lista de `DemandaCard` com scroll interno
- Estado vazio: ícone + mensagem "Nenhuma demanda aqui"

**`DemandaCard.tsx`**:
```tsx
// Chip de prioridade colorido conforme design tokens
const PRIO_COLORS = {
  urgente: 'bg-red-600 text-white',
  alta:    'bg-orange-600 text-white',
  media:   'bg-yellow-700 text-white',
  baixa:   'bg-green-600 text-white',
}
```

Campos visíveis no card: chip de prioridade, título (max 2 linhas), unidade, avatar do responsável principal, data prevista (vermelho se atrasado), contadores de comentários e anexos.

Ao clicar no card → abre `DetalheCard` modal.

> ✅ **Concluído (STC-166).** `src/components/kanban/{KanbanBoard,KanbanColumn,DemandaCard,KanbanFiltros,ResumoCards}.tsx` + lógica pura extraída pra `src/lib/kanban.ts` (testável, ver 6.2). Implementado como no mockup de referência (`docs/mockup_kanban_gestao_demandas.html`) com diferenças importantes em relação a este plano:
>
> - **Sem modal de confirmação pra transições que exigem dado extra** (aprovador, justificativa) — essa é a rota "completa", ainda não construída. Em vez disso, o board já sabe de antemão quais transições vão falhar (aprovador_id/justificativa não são coletados pelo drag) e bloqueia ANTES de tentar, com uma mensagem de erro (toast) explicando o motivo — evita o floop visual de mover o card e desfazer segundos depois. Backend continua sendo a fonte de verdade pra tudo o mais (permissão administrativa, responsável principal ausente).
> - **Drag-and-drop acessível por teclado**, não previsto neste plano original: `@dnd-kit`'s `KeyboardSensor` com `coordinateGetter` customizado (Tab até o card, espaço pega, setas trocam de coluna uma por vez, espaço solta, esc cancela) + anúncios de leitor de tela localizados em português. `@dnd-kit/sortable` (citado na seção 1.1) acabou não sendo necessário — não há reordenação manual dentro de uma coluna, só `@dnd-kit/core`.
> - **Destaque da coluna-alvo é durante o arraste** (`ring` na coluna sob o cursor via `isOver` do `useDroppable`), não uma animação de "flash" de 300ms pós-solta como descrito aqui.
> - **Cartão sendo arrastado usa `DragOverlay`** (portalado pro `document.body`) em vez do `transform` aplicado no lugar — necessário porque um card transformado dentro de um container com `overflow` conta pra área de scroll do ancestral e ficava atrás das colunas vizinhas.
> - **Ordenação dentro da coluna**: prazo mais próximo primeiro, desempatado por prioridade — não estava definido neste plano (o padrão do backend, `-created_at`, ficaria "mais recente primeiro", menos operacional).
> - **Etiquetas** (`Demanda.etiquetas`) aparecem no card ao lado da tag de unidade. **Contadores de comentários/anexos implementados depois** (junto com o filtro de Setor da 4.4, sem issue própria — ver nota no fim desta seção): ícone de mensagem + `comentarios_count` e clipe + `anexos_count` no rodapé do card, ao lado do avatar. Backend anota os dois via `Subquery` (não `Count()` direto — inflaria com o `JOIN` de `responsaveis` que a queryset RBAC já faz pra usuário não-admin).
> - **Cards de KPI acima do board** (`ResumoCards.tsx`, "Atrasadas"/"Sem responsável"), não previstos neste plano — inspirados nas telas do ProntuAI, reaproveitando o `/resumo/` que já existia pra Hub. Clicáveis: funcionam como atalho de filtro rápido do board (client-side, sem endpoint novo). Respeitam os mesmos filtros do board (unidade/prioridade/categoria/busca) — achado e corrigido à parte (ver nota de bug abaixo). **Condensados numa linha compacta em mobile depois (Pacote 7, STC-186)**: `grid-cols-2` sempre (nunca empilha, mesmo em 375px), com padding/ícone/fonte menores por padrão, restaurados ao tamanho original a partir de `sm:` — os 2 cards, empilhados, tomavam uma tela inteira de altura antes do usuário ver qualquer demanda.
> - **Clicar no card não abre nenhum modal ainda** — `selecionarDemanda` é um no-op de propósito, aguardando a STC-168 (ver Pacote 5).
>
> **3 bugs de backend pré-existentes, achados durante o trabalho manual/visual e corrigidos em branches próprias (fora do escopo da STC-166):**
> - **STC-178**: não existia nenhum jeito de listar demandas na lixeira — `DemandaViewSet.get_queryset()` sempre excluía soft-deletadas, mesmo com `?status=lixeira`. Corrigido no backend.
> - **STC-179**: `getToken()` do proxy BFF (`src/app/api/backend/[...path]/route.ts`) não detectava o secret sozinho, lançando `MissingSecret` em qualquer request real (nunca exercitado ponta a ponta localmente até então). Corrigido passando o secret explicitamente.
> - **Middleware bloqueava assets estáticos**: o matcher de `src/middleware.ts` só excluía `/api`, `/_next` e `/favicon.ico` — qualquer outro arquivo de `public/` (como a logo) passava pelo middleware de auth antes de chegar no arquivo, quebrando o self-fetch interno do `next/image`. Matcher agora exclui qualquer caminho com extensão de arquivo.
> - **`/resumo/` ignorava os filtros do board**: os cards de KPI sempre mostravam a contagem global, mesmo com o board filtrado — `ResumoView` é um `APIView` puro (sem a maquinaria de filtro de `GenericAPIView`), corrigido aplicando `DjangoFilterBackend` manualmente. Frontend (`buscarResumoDemandas`/`useResumoDemandas`) atualizado em conjunto.
>
> **Code review final (multi-ângulo) encontrou e corrigiu 6 problemas reais** antes de considerar a STC-166 pronta: navegação por teclado entre colunas só alcançava 1 passo de distância da origem (o `coordinateGetter` recalculava sempre a partir da coluna original, não da posição virtual atual); erro da busca da Lixeira sendo descartado podia travar o board inteiro em "carregando"; corrida de closure obsoleta no debounce da busca podia reverter um filtro recém-escolhido; campo de busca não ressincronizava com navegação do navegador; campo de busca sem rótulo acessível; conteúdo do board podia cortar sem scroll em telas baixas (ver nota na 4.1).
>
> **Pendências conhecidas, não tratadas nesta issue:** ~~filtro por `tipo_gestao` (o board hoje só enxerga demandas do único tipo cadastrado, "Operacional" — cadastrar outros tipos e construir o seletor viraram 2 issues separadas, uma de decisão de negócio + cadastro, outra de engenharia de frontend)~~ **fechada — ver STC-181 (backend, cadastro real de "Operacional"/"Unidades") e STC-182 (frontend, abas de seleção acima da barra de filtros) logo abaixo**; ~~auditoria de responsividade/toque dedicada (issue separada, ainda não iniciada)~~ **fechada — ver STC-186 logo abaixo**; otimização de performance (memoização do agrupamento de colunas já feita; `React.memo` nos cards fica pra quando o volume de dados justificar).
>
> ✅ **STC-182 — Seletor de tipo de gestão no Kanban (Pacote 7, pós-planejamento original).** Abas acima da barra de filtros, uma por `TipoGestao` cadastrado — diferente de Unidade/Setor/Prioridade (que combinam com "E" e têm opção "todas"), aqui a troca é exclusiva e sempre há exatamente 1 tipo selecionado, já que `tipo_gestao` reformula o board inteiro. O primeiro tipo (por `ordem`) vira padrão ao carregar, gravado na URL como os demais filtros; some sozinho com 1 tipo só cadastrado (mesmo critério do filtro de Categoria). Mergeado em `main`, com 2 fixes de review: "Limpar filtros" zerava `tipo_gestao` junto com os outros (devia preservar, já que não é bem um "filtro" removível); `useSetores()` derivava o módulo da posição no array (`tiposGestao[0]?.modulo`) em vez do tipo realmente ativo.
>
> ✅ **STC-203 — Drag-and-drop bloqueado abre o modal na seção certa (Pacote 7).** Antes, um drop bloqueado (falta aprovador/justificativa) só mostrava um toast de erro, deixando o usuário refazer tudo manualmente pelo modal. Reaproveita o `TransicaoStatusSection` que já existia (STC-195, seção 5.1) — `moverDemanda` (`KanbanBoard.tsx`) passa a abrir o `DetalheCard` já com a seção "Mudar status" pré-selecionada e o status-alvo preenchido, em vez de só um toast. 2 achados de review próprio: `window.confirm()` nativo trocado por `ConfirmDialog` (shadcn `AlertDialog`, já usado em outro lugar do app); texto de notificação quase ilegível no hover. Mergeada em `main`.
>
> ✅ **STC-197 — Etiquetas: criar e associar a demandas (Pacote 7).** Fecha a lacuna registrada desde a STC-166/167: `Etiqueta` existia desde a STC-156, sem nenhum fluxo de uso. Consome o backend STC-196 (`DemandaWriteSerializer.etiquetas`). `SeletorEtiquetas` no `FormNovaDemanda.tsx` (seção 4.5) recebe o `modulo` da demanda via `useWatch({control, name: "tipo_gestao"})` — antes usava só `tiposGestao[0]?.modulo` (funcionava por coincidência enquanto só existia 1 tipo cadastrado por módulo; STC-181 já tinha 2). Trocar `tipo_gestao` limpa a seleção de etiquetas (`setValue("etiquetas", [])`). 2 achados de review próprio corrigidos. Mergeada em `main`.
>
> ✅ **STC-186 — Auditoria de responsividade do Kanban (Pacote 7).** Primeira passada dedicada de telas estreitas e toque desde a STC-166 — tudo antes só tinha sido verificado em desktop. Testado com Playwright + sessão forjada + toque emulado (CDP) em 3 larguras (~375/768/1440px), não só DevTools visual. 4 achados reais corrigidos:
> - **Coluna Backlog parcialmente inacessível por scroll**: `justify-center` comum, com as 5 colunas não cabendo mais (basta a sidebar estar aberta num notebook comum — acontecia já em 1440px), deixava a 1ª coluna fora da área de scroll sem jeito de alcançar (`scrollLeft` não vai abaixo de 0). Trocado por `[justify-content:safe_center]` — centraliza quando cabe, cai pra alinhamento ao início quando não cabe, sem nunca cortar conteúdo.
> - **Overflow horizontal real da página em 375px**: a saudação do usuário na Topbar (seção 4.1) sem limite de largura empurrava a página inteira pra fora da viewport — confirmado medindo `scrollWidth` > `clientWidth`, não só "parecia apertado". Texto escondido abaixo de `sm`, mantendo avatar + `aria-label`.
> - **Drag-and-drop por toque**: 2 rodadas até acertar. `touch-action: none` no card ativava o drag mas quebrava o scroll da coluna por completo (qualquer toque num card virava tentativa de drag, `scrollTop` nunca mudava — confirmado com um card cheio de itens). Correção final: `touch-pan-y` (não `touch-none`) — deixa o navegador decidir pela **direção** do gesto (não por tempo, como um `activationConstraint` de delay faria): vertical vira scroll nativo sempre, horizontal/diagonal fica livre pro `PointerSensor` de sempre (voltou a ser um único sensor, sem precisar separar mouse de toque).
> - **Modal de detalhe cortava conteúdo em mobile**: grid fixo `270px+1fr` sem variante responsiva (`DetalheCard.tsx`, seção 5.1) deixava a coluna de abas com ~70px úteis num dialog de ~340px em 375px — texto/input de comentário cortados de verdade. Empilha em `flex-col` abaixo de `sm` (metadados com scroll próprio limitado a `35vh`, abas ocupando o resto); desktop sem nenhuma mudança.
>
> **Melhoria de UX mobile adicional, mesma branch** (avaliação visual pós-auditoria, não pedida no ticket original — decisão do responsável do projeto de manter na mesma PR): os 2 cards de KPI (`ResumoCards.tsx`) e a barra de filtros (`KanbanFiltros.tsx`, seção 4.4) empilhados tomavam uma tela inteira antes do usuário ver qualquer card — ver seção 4.4 e nota de UX mobile logo abaixo. Achado na autochecagem: `useMediaQuery` (novo hook, ver árvore de diretórios) corrigia o layout só depois do 1º paint (`useEffect` roda depois do navegador já ter pintado a tela) — todo carregamento em mobile piscava um frame com o layout desktop antes de reajustar. Trocado por `useLayoutEffect` isomorfo.
>
> Branch com 10 commits, push feito, texto de PR entregue — aguardando o responsável do projeto abrir o PR.

### 4.4 Barra de Filtros

```tsx
// src/app/modulos/gestao-demandas/page.tsx
const [filters, setFilters] = useSearchParams()  // Next.js useSearchParams

// Controles: Select Unidade, Select Setor, Select Prioridade, DateRange
// Busca textual com debounce de 300ms
// Limpar filtros: botão "Limpar"
```

- Persistir filtros na URL: `?unidade=1&prioridade=urgente`
- Revalidar dados ao mudar filtros (SWR re-fetch automático)

> ✅ **Concluído (STC-166), em `KanbanFiltros.tsx`.** Controles reais: Unidade, Prioridade, Categoria (só aparece com mais de 1 cadastrada — hoje só existe 1, então fica escondido) e busca textual — **sem Setor nem DateRange** na entrega original, que não estavam no mockup de referência e não foram pedidos. Filtros persistem na URL como planejado; `useDemandas`/`useResumoDemandas` usam `keepPreviousData` do SWR pra trocar de filtro sem o board inteiro sumir e reaparecer (achado nesta sessão: `isLoading` do SWR é por chave de cache, não é afetado por `keepPreviousData` — o critério certo pra saber se já existe dado pra mostrar é o retorno bruto ainda ser `undefined`, não `isLoading`).
>
> **Filtro por Setor adicionado depois** (sem issue própria, pedido direto): backend já aceitava (`DEMANDA_FILTERSET_FIELDS` inclui `setor`), só faltava o controle. Reaproveita `useSetores()` escopado por módulo (mesmo critério do formulário de Nova Demanda, 4.5 — Setor não é module-scoped por URL como tipos-gestao/categorias, então o hook recebe o id do módulo derivado de `TipoGestao.modulo`).
>
> Botão "Nova Demanda" existe na barra e agora abre o formulário de verdade — ver 4.5.
>
> **Filtros colapsáveis em mobile (Pacote 7, STC-186 — avaliação de UX pós-auditoria, mesma branch).** Busca + 4 selects + "Limpar filtros" + "Nova Demanda", tudo empilhado abaixo de 640px (cada select quase full-width numa linha própria), virava uma tela inteira de "moldura" antes do usuário ver qualquer card do board. Busca continua sempre visível (controle mais usado); os selects de Unidade/Setor/Prioridade/Categoria + "Limpar filtros" somem abaixo de `sm` e viram um `Popover` (novo em `components/ui`) atrás de um botão "Filtros" com `Badge` de contagem. `useMediaQuery("(max-width: 639px)")` decide qual das duas árvores monta — não dá pra resolver só com CSS/`flex-wrap`, já que os mesmos campos precisam aparecer inline no desktop e dentro de um painel flutuante no mobile (reposicionamento estrutural, não só visibilidade; CSS puro exigiria duplicar `<Select>`/`<label htmlFor>` no DOM, gerando id repetido). Os 4 selects ficam numa função local (`camposDeFiltro()`), reaproveitada nos dois branches. Acima de 640px, layout idêntico ao de sempre.

### 4.5 Formulário de Nova Demanda (`FormNovaDemanda.tsx`)

Modal em 3 seções (conforme mockup já existente):

**Seção 1 — Identificação:**
- Título (obrigatório, max 329 chars)
- Chips de Prioridade: Urgente / Alta / Média / Baixa

**Seção 2 — Informações:**
- Unidade (Select, obrigatório para AdminQG/AdminOps; auto-preenchido para Unidade/Setor)
- Setor (Select, opcional)
- Prazo (DatePicker, obrigatório)
- Responsável (multi-select de usuários)

**Seção 3 — Detalhes:**
- Tipo de Operação (Select)
- Descrição (Textarea, obrigatório)
- Categoria (Select)
- Etiquetas (multi-select com chips coloridos)
- Anexos (drag-and-drop ou clique)

Schema de validação `zod`:
```typescript
const schema = z.object({
  titulo:        z.string().min(3).max(329),
  prioridade:    z.enum(['baixa','media','alta','urgente']),
  data_prevista: z.string().min(1, 'Data prevista é obrigatória'),
  descricao:     z.string().min(10, 'Descrição é obrigatória'),
  tipo_operacao: z.string().min(1),
})
```

Submit: `POST /api/modulos/gestao-demandas/demandas/` → fechar modal → `mutate()` do board.

> ✅ **Implementado (STC-167), com escopo menor que o descrito aqui — 2 seções removidas de propósito, não esquecidas:**
> - **Sem Responsável no formulário.** `GET /api/plataforma/usuarios/` é restrito a `IsAdminOperacoes` — a maioria dos usuários (nível Unidade/Setor) tomaria 403 tentando listar pessoas pro multi-select. Atribuir responsável continua disponível depois, no modal de detalhe (`DetalheCard`, seção 5.1).
> - **Sem upload de Anexos no formulário.** O endpoint (`POST .../demandas/{id}/anexos/`) exige uma demanda já existente — não dá pra anexar antes de criar. Anexar continua no modal de detalhe, logo após criar.
> - **Sem Etiquetas** (multi-select) — não pedido, `Etiqueta` já existe no model mas não tem fluxo de atribuição em lugar nenhum ainda (nem no modal de detalhe).
> - Campos reais: Título, Prioridade (chips reaproveitando `COR_PRIORIDADE`/`LABEL_PRIORIDADE` de `lib/kanban.ts`), Unidade, Setor (opcional), **Tipo de Gestão** (obrigatório — não estava neste plano, mas o backend exige; só existe "Operacional" cadastrado hoje), Categoria (mesmo critério condicional da 4.4), Prazo, Descrição, Confidencial (checkbox).
> - **Primeiro uso de `react-hook-form` + `zod` no projeto** (instalados desde o Pacote 1, nunca usados até aqui) — `zodResolver`, com o cuidado de separar tipo de entrada/saída do schema (`z.input`/`z.output`) por causa de `z.coerce.number()` nos selects, que o TypeScript não casa sozinho com o `Resolver` do `zodResolver`.
> - Usa `useCriarDemanda` (STC-165), que já invalida o cache da lista via matcher (achado do Tech Lead na própria STC-165).
>
> **4 achados de review corrigidos antes do push, nenhum do Tech Lead ainda (autochecagem própria):**
> - Campos coeridos (Unidade/Tipo de Gestão) vazios mostravam o erro cru do zod ("Invalid input: expected number, received NaN") em vez da mensagem em português — a mensagem customizada estava presa no `.positive()` em vez do `z.coerce.number()` base, que falha primeiro na coerção.
> - `--input` (cor de borda de `Input`/`Select`/`Textarea`/`Checkbox` via `border-input`) era idêntico a `--background`/`--card` (`#F3F3F3`) no tema claro — borda existia no CSS mas ficava invisível, só o `shadow-xs` dava algum indício do contorno do campo. Trocado pra reaproveitar `--border` (`#BFC3C6`) — correção de token **global**, afeta todo campo de formulário do app, não só este.
> - Modal só limitava a largura a partir do breakpoint `sm:` (≥640px) — numa janela não maximizada, caía no fallback padrão do Dialog (quase edge-to-edge). Trocado pra `max-w-[min(32rem,calc(100%-2rem))]`, sempre com margem.
> - "Tipo de gestão" sozinho numa grid de 2 colunas (quando Categoria não aparece) deixava um vão vazio do lado direito — grid vira 1 coluna nesse caso.
>
> **Nota de processo:** esta issue acabou mergeada em `main` sem passar por PR/review do Tech Lead — uma branch menor (contadores de comentário/anexo + filtro de Setor, sem issue própria) foi criada em cima da branch da STC-167 pra reaproveitar hooks já prontos, e o merge dessa branch menor arrastou os 5 commits da STC-167 junto. Decisão consciente do responsável do projeto ao ser avisado (não desfazer o já pushado), mas registrado aqui pra próximas issues numeradas sempre abrirem PR próprio, mesmo quando outra coisa pequena depender delas.

---

## Pacote 5 — Colaboração, Anexos e Auditoria
**Datas:** 28/07 – 30/07 · 3 dias úteis

> ✅ **Modal de detalhe concluído (STC-168)** — clicar num card do Kanban abre `DetalheCard` com as 3 abas reais (Comentários/Anexos/Histórico). `DemandaCard` ganhou os contadores depois, junto com o filtro de Setor (ver 4.3/4.4). Só falta o **Badge de Notificações (5.5)** — não iniciado, depende do backend de Notificações (5.4 do `PLANEJAMENTO.md` do backend), também não iniciado.
>
> ✅ **Backend de Comentários, Anexos e Histórico pronto (STC-159/STC-160).** `Comentario`/`Anexo`/`HistoricoAlteracao` existem, com `GET/POST .../comentarios/`, `GET/POST/DELETE .../anexos/`, `GET .../historico/` e `GET .../timeline/` (combina histórico+comentários, não previsto neste plano — ver seção 2.5). Histórico cobre criação/edição/status/responsável/anexo, tanto pela API quanto pelo Django admin.

### 5.1 Modal de Detalhe (`DetalheCard.tsx`)

Layout em duas colunas:
- **Esquerda (2/3):** header (título, prioridade, status), stepper de status, abas (Comentários / Anexos / Histórico)
- **Direita (1/3):** metadados (unidade, setor, solicitante, responsáveis, data prevista, categoria, etiquetas, confidencial)

Header do modal:
- Título editável inline (double-click)
- Chip de prioridade editável
- Botões de ação: Editar, Mover status, Rejeitar (se em revisão)

**Stepper de Status:**
```
Backlog → Em Andamento → Em Revisão → Concluído
```
- Etapa atual destacada
- Clique em etapa posterior/anterior → coleta dados extras quando necessário → chama `atualizarStatus()` → respeita resposta do backend
- Se a API negar a transição, manter o status anterior e exibir o erro retornado
- Se `em_andamento → em_revisao`: modal pedindo seleção do aprovador
- Se `em_revisao → em_andamento` (rejeitar): modal pedindo justificativa
- Se `em_andamento → backlog`: modal pedindo justificativa
- Se `concluido → em_andamento` ou `concluido → backlog`: apenas admins, modal pedindo justificativa

> ✅ **Implementado (STC-168), com diferenças em relação ao planejado:**
> - **Sem título editável inline, sem stepper de status clicável.** O modal ficou focado em leitura + colaboração (comentar/anexar) — mudar status continua só pelo drag-and-drop do board. Header mostra badge de status (não editável) ao lado da prioridade, não um stepper de 4 etapas. ~~Mudar status continua só pelo drag-and-drop~~ **fechado pela STC-195 (Pacote 7) — ver nota abaixo.**
> - Layout 2 colunas como planejado, mas proporção diferente: esquerda fixa (270px, metadados), direita ocupa o resto (abas).
> - **2 falhas críticas achadas em review próprio antes do push:** comentário/anexo/histórico de um autor com conta excluída (`usuario` é `SET_NULL` de propósito nesses 3 models, mas os tipos TypeScript declaravam `Usuario` não-nulável) causava crash real da página inteira — confirmado simulando o cenário (criar usuário, gerar registro, excluir a conta) antes de corrigir com `nomeOuRemovido()`; e o modal ficava preso em "carregando" pra sempre em caso de erro real (`isLoading || !demanda` engolia o branch de erro).
> - **Achado testando upload de anexo num navegador real:** o proxy BFF (`route.ts`) forçava `Content-Type: application/json` e lia o corpo via `.text()` em toda requisição não-GET — quebrava upload multipart. Corrigido repassando o `Content-Type` original e bufferizando via `arrayBuffer()` (uma tentativa inicial com o corpo como stream parecia certa no código mas esvaziava a requisição silenciosamente — só descoberto testando de ponta a ponta, não só lendo o código).
>
> ✅ **STC-193 — Atribuir responsáveis à demanda (Pacote 7, pós-planejamento original).** O endpoint (`GET/POST/DELETE /demandas/{id}/responsaveis/`) já existia desde a STC-156, mas não havia nenhuma UI que o usasse — sem isso, nenhuma demanda saía do Backlog (a transição pra "Em Andamento" exige responsável principal). `ResponsavelSection` substitui a exibição somente-leitura por adicionar/remover de verdade, com seletor de usuário escopado à unidade da demanda (mesmo critério que o backend aplica em `validate_usuario_id`) + seletor de tipo (Principal/Colaborador). 4 achados de review (Tech Lead + próprio): admin sem `unidade_id` sumia do seletor (filtro no cliente não replicava a regra real do backend, que permite explicitamente um admin sem unidade como responsável de qualquer demanda); promover um colaborador já atribuído a principal não era possível (candidatos de "trocar" excluíam todo mundo já em `responsaveis` — separado em `candidatosParaAdicionar`/`candidatosParaTrocarPrincipal`); os 2 formulários (trocar/adicionar) abriam juntos, empilhados na coluna. Dependência de backend, sem issue própria: o backend passou a recusar remover o único responsável principal de uma demanda (guard novo), então o botão de remover virou "Trocar" quando a pessoa é a única principal — adiciona o novo primeiro, remove o antigo depois. Mergeada em `main`.
>
> ✅ **STC-195 — Modal de transição de status com aprovador/justificativa (Pacote 7, pós-planejamento original).** Fecha a lacuna deixada de propósito na STC-166/168: a única forma de mudar status era o drag-and-drop, que não tem como coletar `aprovador_id`/`justificativa` — essas transições só eram bloqueadas no cliente antes de tentar, sem nenhuma forma de completar de verdade. `TransicaoStatusSection` embute o formulário dentro do próprio `DetalheCard` (sem `Dialog` novo, mesmo padrão inline-expansível do `ResponsavelSection`): botão "Mudar status" abre um seletor mostrando só as opções que o usuário atual pode de fato executar (esconde admin-only/só-aprovador-ou-admin pra quem não é admin nem o aprovador designado, mesmo padrão já usado em `AnexoList.tsx`); Select de aprovador (candidatos = Admin Q&G/Admin Operações) e Textarea de justificativa aparecem só quando a transição exige. `DetalheCard` ganha um `CampoMeta` "Aprovador" (só quando definido). 100% frontend — `atualizarStatusDemanda`/`useAtualizarStatusDemanda` já existiam prontos. 2 achados de review próprio (`TransicaoStatusSection`/`ResponsavelSection` abertos ao mesmo tempo — unificados num único estado "qual seção está aberta" no `DetalheCard`, reaproveitado depois pela STC-205; comparação de aprovador vulnerável a `undefined === undefined` durante o carregamento da sessão, não explorável na prática hoje mas corrigido). Achado do Tech Lead: `useAtualizarStatusDemanda` não invalidava `["demanda", id, "historico"]` — justificativa e novo evento só apareciam após refresh manual. Mergeada em `main`.

### 5.2 Aba Comentários (`ComentarioFeed.tsx`)

```tsx
// Feed com overflow-y-auto; altura fixa para não crescer o modal
<div className="flex flex-col h-full">
  <div className="flex-1 overflow-y-auto space-y-3 p-4">
    {comentarios.map(c => <ComentarioItem key={c.id} comentario={c} />)}
  </div>
  <div className="border-t p-3 flex gap-2">
    <textarea placeholder="Adicionar comentário..." />
    <button onClick={handleSubmit}>Enviar</button>
  </div>
</div>
```

`ComentarioItem`: avatar (iniciais), nome em negrito, data/hora relativa (ex: "há 2h"), texto do comentário.

> ✅ **Implementado (STC-168).** Data/hora **absoluta** (`dd/mm/aaaa · hh:mm`), não relativa como planejado — mais previsível numa timeline de auditoria. Enter envia, Shift+Enter quebra linha.
>
> **Achado do Tech Lead:** a `<div>` que renderiza o texto do comentário não tinha `whitespace-pre-wrap` — como o textarea aceita Shift+Enter, um comentário multilinha enviado aparecia tudo numa linha só pra quem lê (CSS padrão colapsa `\n` em espaço). Corrigido.

### 5.3 Aba Anexos (`AnexoList.tsx`)

- Lista de arquivos: ícone por tipo (PDF, DOC, IMG), nome, tamanho, data, botão download
- Download: `GET /api/modulos/gestao-demandas/demandas/{id}/anexos/{anexo_id}/presigned-url/` → `window.open(url)`
- Upload: dropzone (`input type="file"` estilizado) + preview da fila
  - Tipos aceitos: PDF, DOC, DOCX, PNG, JPG, JPEG (máx 35 MB)
  - Submit: `POST /api/modulos/gestao-demandas/demandas/{id}/anexos/` multipart/form-data

> ✅ **Implementado (STC-168), com remoção adicionada depois** (sem issue própria, pedido direto): botão de excluir, visível só pra quem enviou o anexo ou é admin (mesma regra do backend), com `window.confirm()` nativo antes de excluir — irreversível de verdade (arquivo some do storage), diferente do soft delete de Demanda, mas não justificou construir um `AlertDialog` novo só pra isso ainda. `urlAbsolutaDoAnexo()` normaliza a URL do arquivo: relativa em dev local (`FileSystemStorage`, sem host) e absoluta em produção (R2, já vem completa).

### 5.4 Aba Histórico (`HistoricoTimeline.tsx`)

Timeline vertical com separador por dia:
```
● 01/07/2026 — Felipe Claudino alterou "status": Backlog → Em Andamento
● 01/07/2026 — Felipe Claudino alterou "prioridade": Média → Alta
```

Campos humanos para `campo_alterado`:
```typescript
const CAMPO_LABELS: Record<string, string> = {
  status:        'status',
  prioridade:    'prioridade',
  aprovador:     'aprovador',
  data_prevista: 'prazo',
}
```

> ✅ **Implementado (STC-168).** Frases completas em português por tipo de evento (`criacao`/`status`/`responsavel`/`anexo`/campo editado), não só rótulo de campo + valores brutos — ex.: "Felipe Claudino moveu de Backlog para Em Andamento", "Felipe Claudino anexou \"laudo.pdf\"". Ícone + cor por tipo de evento (verde criação, azul mudança de status, âmbar o resto). Sem separador por dia — lista corrida, mais recente primeiro (`HistoricoAlteracao.Meta.ordering`).

### 5.5 Badge de Notificações

`NotificacaoBadge.tsx` na Topbar:
- Poll de `GET /api/plataforma/notificacoes/?lida=false` a cada 60s (SWR `refreshInterval`)
- Dropdown ao clicar: lista das últimas 10 notificações
- Cada item: ícone de tipo, título, tempo relativo, indicador se não lida
- Ao clicar no item: marcar como lida + navegar para a demanda

> ✅ **Implementado (STC-169), consumindo os gatilhos do STC-161 (backend).** `NotificacoesMenu` (não `NotificacaoBadge`) substitui o sino estático que já existia na Topbar (ícone sem função) por um dropdown de verdade. Diferenças: contagem de não lidas vem de uma chave SWR **separada** (`?lida=false`), não de filtrar a lista local — `Notificacao` é o único recurso paginado de `plataforma` (20/página), então derivar a contagem só da lista visível subcontaria a partir de 20 acumuladas; marcar como lida/todas como lidas usa atualização otimista (local antes do round-trip) com revalidação das duas chaves ao final; poll reduzido depois pra 10s junto com o resto do polling do STC-206 (Pacote 7). Clicar numa notificação marca como lida e navega pro link genérico que o STC-161 passou a gravar (`Notificacao.link`).
>
> **Achado testando no navegador:** o clique já navegava a URL pra `?demanda=<id>`, mas nada no `KanbanBoard` lia esse parâmetro — o modal não abria. Corrigido; a limpeza do parâmetro fica só no fechamento do modal (não na abertura), porque um `router.replace()` disparado na mesma janela do `router.push()` que trouxe o parâmetro não "pegava" — a URL ficava presa em `?demanda=X`, reabrindo o modal sozinho num F5 depois de fechar. Achado do Tech Lead, depois: essa mesma limpeza deixava a URL como `"?"` sozinho quando não sobrava nenhum outro parâmetro — corrigido montando a partir de `usePathname()`. Fix de acessibilidade: o número de não lidas era anunciado 2x pro leitor de tela (`aria-label` do botão já dizia "Notificações (N não lidas)", faltava `aria-hidden` no `Badge`). Mergeada em `main`. **Fecha o Pacote 5 por completo.**

---

## Pacote 6 — Testes, Correções e Homologação
**Datas:** 31/07 – 05/08 · 4 dias úteis

### 6.1 Verificação Visual e Funcional

Checklist por tela:

**Login:**
- [ ] Botão "Entrar com Google" redireciona para OAuth
- [ ] E-mail fora de `@grupobrmed.com.br` é bloqueado com mensagem clara
- [ ] Após login bem-sucedido: redirect para `/hub`

**Hub:**
- [ ] Módulo Gestão de Demandas aparece como ativo
- [ ] Outros módulos aparecem como "Em breve"

**Kanban:**
- [ ] Cards aparecem na coluna correta
- [ ] Chips de prioridade com cores corretas
- [ ] Drag-and-drop funciona entre colunas
- [ ] Transição `backlog → em_andamento` sem responsável mostra erro
- [ ] Filtros e busca retornam resultados corretos
- [ ] Cards confidenciais ocultos para perfis sem permissão

**Formulário de Nova Demanda:**
- [ ] Botão "Criar Demanda" só habilita com campos obrigatórios preenchidos
- [ ] Submit cria a demanda e atualiza o board sem reload de página
- [ ] Validação de campos mostra mensagens de erro inline

**Modal de Detalhe:**
- [ ] Abas (Comentários / Anexos / Histórico) alternam corretamente
- [ ] Comentários enviados aparecem sem reload do modal
- [ ] Upload de anexo funciona e aparece na lista
- [ ] Download via presigned URL abre o arquivo corretamente
- [ ] Histórico de alterações aparece cronologicamente

**Mobile (≤ 480px):**
- [x] Kanban rola horizontalmente entre colunas — auditado na STC-186 (seção 4.3): scroll das colunas confirmado sem cortar nada verticalmente
- [x] Modal de detalhe mantém ações essenciais visíveis — STC-186 corrigiu o grid fixo que cortava conteúdo em 375px (seção 5.1)
- [x] Board utilizável sem overflow horizontal de página, drag-and-drop funcional por toque, filtros/KPIs sem tomar a tela inteira — auditoria dedicada, STC-186 (seções 4.3/4.4), testada em 375/768/1440px via Playwright + toque emulado
- [ ] Formulário de nova demanda em mobile — não incluído no escopo da STC-186 (auditoria focou no board/Kanban), ainda não auditado dedicadamente

### 6.2 Testes Automatizados (Playwright)

> ✅ **Testes unitários/de lógica adicionados adiantado, na STC-166 (não estava previsto para o Pacote 4).** Frontend não tinha nenhuma infraestrutura de teste até então. Adicionado **Vitest** + Testing Library + jsdom, com resolução de path alias via `vite-tsconfig-paths`. `npm run test` / `npm run test:watch`.
>
> A lógica de negócio pura do Kanban (`compararDemandas`, `mensagemBloqueioConhecido`, `passaNoFoco`, `filtrosDaUrl`) foi extraída de `KanbanBoard.tsx` pra `src/lib/kanban.ts` especificamente pra ficar testável. 31 testes cobrindo essa lógica, o parser de erro do DRF (`extrairMensagemErro`) e os helpers de nome/iniciais (`nomeExibicao`/`iniciaisDe`).
>
> ✅ **Primeira suíte de teste de componente (STC-171, mergeada — seção 7.4).** `HubContent.test.tsx`, `KanbanBoard.test.tsx`, `FormNovaDemanda.test.tsx` + `src/test-utils/fixtures.ts`, 6 gaps reais de infraestrutura jsdom/RTL/SWR/Radix corrigidos em `vitest.setup.ts`. Continua sendo Vitest — testes de componente, mockando as chamadas HTTP, não E2E contra backend real.

✅ **STC-216 — Suíte E2E automatizada com Playwright, mergeada.** Fecha de vez o item que ficava "planejamento, não implementação" desde o início do Pacote 6: até aqui o fluxo de ponta a ponta só era validado manualmente, sempre com um script Playwright descartável (sessão forjada + navegador real) nunca versionado.

**Decisão de escopo (era um ponto em aberto do próprio ticket): suíte roda contra backend local, não um ambiente de staging dedicado.** Não existe hoje nenhum ambiente de staging — `docs/custos-necessarios-hoje-atlas.md` (29/07) já deixou claro que a infra atual mal cobre um ambiente de produção único; um segundo ambiente só pra testes não se paga agora. É também o único jeito de bater o critério de aceite "roda localmente sem configuração manual prévia" sem depender de infra externa.

**Arquitetura:**
- Backend: `core/settings/e2e.py` (novo) — SQLite em arquivo dedicado (`db.e2e.sqlite3`, não `:memory:` como `core/settings/test.py`, porque aqui precisa de um `runserver` real de pé pro Playwright bater via HTTP) + `FileSystemStorage` forçado (nunca toca o bucket R2 real). `accounts/management/commands/seed_e2e_usuario.py` (novo) — comando idempotente que garante um usuário Admin Q&G de teste e imprime em stdout o mesmo par de tokens JWT + dado de usuário que `GoogleLoginView` devolveria num login real (via `RefreshToken.for_user()`, SimpleJWT) — a suíte nunca depende do Google OAuth de verdade.
- `playwright.config.ts` (raiz do frontend): dois `webServer` (backend na porta 8001, frontend na 3100 — portas dedicadas, `reuseExistingServer:false`, nunca reaproveita/colide com um ambiente de dev manual aberto em paralelo). Projeto `setup` (`e2e/auth.setup.ts`) roda a `seed_e2e_usuario`, monta o cookie de sessão do NextAuth com `encode()` (mesma receita usada manualmente a sessão inteira) e grava em `playwright/.auth/user.json` via `storageState` — só depois disso o projeto principal (`e2e/fluxo-principal.spec.ts`) roda, com a sessão pronta.
- **Frontend roda como build de produção (`next build && next start`), não `next dev`.** Achado rodando a suíte pela 1ª vez: em dev/Turbopack, a compilação sob demanda de uma rota ainda não visitada (ex.: `/api/auth/[...nextauth]`, acionada pelo primeiro `GET /api/auth/session`) dispara um Fast Refresh no cliente mesmo sem nenhum arquivo mudar — se isso cai bem no instante de um clique, o remount descarta o estado React local (ex.: o `open` do modal de Nova Demanda), e o clique some sem erro nenhum no console. `next build` elimina compilação sob demanda em runtime. `next.config.ts` ganhou um `distDir` condicional (`.next-e2e` via env `PLAYWRIGHT_E2E=1`, só durante a suíte) — sem isso, um `npm run dev` manual aberto em paralelo corrompe o manifest do Turbopack (mesmo bug de 2 processos escrevendo no mesmo `.next/` já visto antes nesta sessão, em outro contexto).
- **Achado de segurança de cookie, específico da combinação "build de produção + HTTP" (só acontece em E2E, nunca em ambiente real):** `NODE_ENV` é `"production"` de verdade sob `next start`, então o proxy BFF (`route.ts`, heurística `NODE_ENV==="production"`) passa a exigir o cookie `__Secure-authjs.session-token`. Mas o `auth()` do middleware autodetecta `secureCookie` pelo protocolo da requisição — e a suíte roda em HTTP puro (`localhost:3100`, sem TLS), então ele continua esperando o cookie **sem** prefixo. As duas heurísticas só concordam nos ambientes reais (Vercel prod = sempre HTTPS; dev local = sempre HTTP+`development`); a suíte é a primeira situação onde divergem. `auth.setup.ts` contorna gravando os dois cookies (mesmo payload, dois `encode()` com `salt` diferente cada um) em vez de tentar forçar `NODE_ENV`, que o `next start` já sobrescreve sozinho.
- **Drag-and-drop real via `page.mouse`** (não HTML5 drag) — dnd-kit usa `PointerSensor` com `activationConstraint:{distance:6}` (`KanbanBoard.tsx`). Pausas curtas (`waitForTimeout`) entre os passos do movimento são necessárias: sem elas, o sensor às vezes não termina de "armar" o drag antes do salto até a coluna de destino, e o gesto inteiro degenera num clique comum.
- **Achado de cache real, não relacionado a teste (bug de produto):** `useResponsaveis.ts` (`useAdicionarResponsavel`/`useRemoverResponsavel`) invalidava só `["demanda", id, "historico"]`, nunca a chave de lista (`ehChaveDeListaDemandas`, já usada por `useAtualizarDemanda`/`useAtualizarStatusDemanda` desde achados anteriores). Resultado: o board (`KanbanBoard`) continuava com o dado velho — "sem responsável" — até o próximo poll de 10s (STC-206). Como sair do Backlog exige responsável principal, validado no cliente contra esse mesmo dado da lista antes de chamar o backend, um usuário real que atribuísse responsável e tentasse mover o card **na sequência** via drag-and-drop via o movimento "bloqueado" silenciosamente por até 10s — achado direto pela suíte E2E (o teste falhava de forma intermitente exatamente nesse ponto), não por inspeção manual. Corrigido replicando o mesmo `mutate(ehChaveDeListaDemandas)` já usado nos outros hooks de mutação.

**Fluxo coberto** (`e2e/fluxo-principal.spec.ts`, sessão já autenticada, sem passar por `/login`): criar demanda (`FormNovaDemanda`, campos obrigatórios) → atribuir responsável principal (`ResponsavelSection`) → mover Backlog→Em Andamento via drag real → comentar (`ComentarioFeed`) → mudar status até Concluído via `TransicaoStatusSection` (com aprovador quando exigido). Um único usuário Admin Q&G cobre solicitante/responsável/aprovador ao mesmo tempo (nível 1 passa em todos os gates de permissão do fluxo).

**Como rodar:** `npx playwright test` — sobe os dois servidores sozinho, sem nenhuma configuração manual prévia (critério de aceite do ticket). `vitest.config.ts` ganhou `exclude: ["e2e/**"]` pra não colidir com o `test()` global do Playwright.

### 6.3 Ajustes Pós-Homologação

- Priorizar por impacto: crítico (bloqueia uso) → médio (prejudica UX) → baixo (cosmético)
- Re-testar após cada correção
- Documentar issues que ficam em aberto para pós-entrega

---

## Pacote 7 — Extensões Pós-Planejamento Original

Não estava no planejamento original (SRS/Plano de Pacotes) — pacote criado depois que o Pacote 5 fechou adiantado, pra agrupar trabalho que foi surgindo por dogfooding e pedido direto do responsável do projeto. Detalhe cronológico completo em `Plano de Ação - Gestão de Demandas.md` (§8/§11); aqui só o que é tecnicamente relevante pro frontend.

**Já coberto nas seções acima** (por fecharem lacunas de issues já documentadas): STC-181/182 (tipo de gestão — 4.3), STC-192/208/210 (logout/avatar, refresh automático, login split-screen — 4.1), STC-193/195/203/196/197 (responsáveis, transição de status, drag bloqueado, etiquetas — 4.3/4.5), STC-186 — filtros/KPIs colapsáveis em mobile (4.4), STC-169 (notificações — 5.5).

### 7.1 STC-206 — Polling pra manter dados atualizados entre usuários

✅ **Mergeada em `main`.** Decisão de produto: polling via SWR `refreshInterval`, não WebSockets — complexidade menor, e o app não precisa de latência sub-segundo. `refreshInterval` de 10s em: comentários/anexos/histórico/demanda aberta (só com o modal aberto), board/KPIs (`useDemandas`/`useResumoDemandas`, pausado durante o arraste **e** durante a mutação do drop em si — achado próprio, `movimentoPendente`: o estado visual de arraste terminava antes da mutação assíncrona começar, deixando uma janela de corrida onde um poll podia disparar no meio do `PATCH .../status/`); notificações (reduzido de 30s pra 10s, mesmo padrão).

**Achado do próprio usuário testando ao vivo:** o board/KPIs piscavam cinza (`opacity-60`) a cada 10s, mesmo sem nenhuma mudança visível — causa raiz é `isValidating` do SWR não distinguir revalidação por polling silencioso de uma troca de filtro real. Corrigido com um hook novo, `useValidandoPorTrocaDeChave(chave, isValidating)`: só reporta "carregando" quando a chave de cache settled é diferente da atual (ajusta o "settled" via `useState` durante a própria renderização, não em `useEffect`, pra não introduzir 1 frame de atraso) — sem tocar em nenhum componente consumidor.

### 7.2 STC-204/STC-205 — Editar campos gerais da demanda

Até aqui, só título/descrição/prazo/prioridade/setor/categoria/confidencial eram definidos na criação (`FormNovaDemanda`) e nunca mais editáveis. **STC-204 (backend)**: `PodeEditarDemanda`, nova permission de objeto — solicitante, qualquer responsável ou admin (nível ≤2); aprovador sozinho fica de fora de propósito (papel dele é decidir a revisão, não editar conteúdo). Plugada só em `update`/`partial_update` do `DemandaViewSet`. Mergeada em `main` (achado do Tech Lead: ignorava `PermissaoUsuario` individual ativa, corrigido).

**STC-205 (frontend)**: um único formulário "Editar demanda" (não campo-a-campo) — `EditarDemandaSection.tsx`, novo — no topo do painel esquerdo do `DetalheCard`. Originalmente, sua visibilidade era inferida no cliente via `useAuth()`. Após a integração da STC-266, `DetalheCard` passou a usar exclusivamente `demanda.pode_editar`, capacidade devolvida pelo backend pela mesma regra que protege o `PATCH`; assim, uma permissão individual temporária de edição é reconhecida sem duplicar no navegador a lógica de escopo e vigência. Reaproveita o padrão `react-hook-form`+`zod` da `FormNovaDemanda.tsx`. Fix de cache reaproveitado: `useAtualizarDemanda` não invalidava `["demanda", id, "historico"]` — 3ª vez que esse mesmo bug aparece no projeto (depois de `useResponsaveis`/`useAtualizarStatusDemanda`).

2 achados de review próprio, corrigidos antes do push:
- **Select de Setor/Categoria não voltava visualmente pra "Nenhum"** depois de escolher, mesmo com o dado real já correto por baixo (confirmado via inspeção de rede + teste direto contra o backend). Causa: `value` do Radix Select derivado por ternário (`field.value ? String(...) : SEM_SELECAO`) a cada render é instável. Corrigido mantendo o campo do formulário como `string` sempre (sentinela `"__nenhum__"` ou id-como-string), `value`/`onValueChange` ligados direto no field sem nenhuma derivação; a sentinela só vira `null`/número no submit, nunca é tratada como valor de negócio real (não pode virar, por exemplo, um "tipo de setor" de verdade).
- **Formulário aberto não resincronizava se a demanda mudasse por baixo dele** via polling do STC-206 (outra pessoa editando ao mesmo tempo) — um `Salvar` sobrescreveria essa mudança concorrente com um retrato desatualizado. Corrigido com um `useEffect` adicional que resincroniza só se o usuário ainda não tiver mexido em nada (`!isDirty`), sem descartar edição em andamento.

Implementado e verificado (`tsc`/lint/vitest/build); commitado em partes. Mergeada em `main`.

### 7.3 Ajustes de UI/infra ad hoc (sem issue própria)

- Logo da BR MED alinhada com os ícones dos módulos na Sidebar; remoção do ícone do módulo do título na Topbar (redundante com o já visível na Sidebar).
- Mensagem técnica crua do SimpleJWT (`token_not_valid` + `detail`+`code`+`messages` concatenados por `extrairMensagemErro`) aparecendo por um instante antes do logout automático em qualquer 401 — trocada por uma mensagem amigável fixa (403 não precisou de mudança, já usa a mensagem real do backend).
- Proxy BFF nunca achava a sessão em produção (HTTPS): `getToken()` não autodetecta `secureCookie` a partir do protocolo — sem o sinal explícito (`NODE_ENV === "production"`), todo request virava 401 mesmo logado. Só apareceu ao testar com login Google real pela primeira vez (sessões forjadas em dev sempre mascararam isso).
- Build de produção com `--turbopack` ignorava o `matcher` customizado do middleware, caindo no padrão genérico e bloqueando até asset estático (`_next/static/**`) — página sem nenhum estilo em produção. `next build` (produção) não usa mais `--turbopack`; o dev mantém.
- Favicon padrão do `create-next-app` (nunca trocado desde a fundação) substituído pelo símbolo da marca BR MED (recorte quadrado da marca vertical oficial, sem o texto — ilegível no tamanho de favicon); título da aba trocado de "Atlas — Plataforma de Operações" pra "Atlas - BR MED".

### 7.4 STC-171 — Testes automatizados do fluxo principal

✅ **Mergeada em `main`.** Primeira suíte de **teste de componente** do projeto (Vitest + Testing Library) — até aqui só existiam os 3 arquivos de função pura citados na seção 6.2 (`kanban.test.ts`, `erros.test.ts`, `utils.test.ts`). 3 arquivos novos: `HubContent.test.tsx` (renderiza o componente direto, não a rota — `hub/page.tsx` só redireciona, seção 4.2), `KanbanBoard.test.tsx` (render/loading/vazio/erro/abrir modal/mover card) e `FormNovaDemanda.test.tsx` (criar/validação/erro) + `src/test-utils/fixtures.ts` compartilhado (ver árvore de diretórios).

6 gaps reais de infraestrutura jsdom/RTL/SWR/Radix descobertos empiricamente (não teorizados) e corrigidos de forma geral em `vitest.setup.ts`, não caso a caso: falta de `afterEach(cleanup())` (RTL não limpa sozinho entre testes sem `test.globals` no config); `ResizeObserver`/Pointer Events/`scrollIntoView` ausentes no jsdom (Radix `Select` precisa até pra montar); cache global do SWR vazando entre testes do mesmo arquivo (resolvido com `SWRConfig` de cache novo por `render()`); side-effects do Radix `Dialog` (`data-scroll-locked`) sobrevivendo a um unmount abrupto entre testes. Mover card testado mockando só `DndContext` de `@dnd-kit/core` (não o pacote inteiro) — geometria real de drag não é confiável em jsdom (`getBoundingClientRect()` sempre zero), então captura o `onDragEnd` real e invoca com um evento sintético, exercitando a lógica de verdade do `moverDemanda` (update otimista, mock de API, rollback em erro). 2 achados de autochecagem: teste com `getByText` não-escopado (provava só que o texto existe em algum lugar do documento, não na coluna certa — corrigido com `within()`); `clearAllMocks()` trocado por `resetAllMocks()` (risco latente de mock-implementation vazando entre testes).

Depois de mergeada junto com a STC-186 (nunca tinham sido testadas juntas antes), 2 bugs de infraestrutura de teste pré-existentes apareceram — ver STC-215 (7.6) abaixo.

### 7.5 STC-216 — Suíte de testes E2E com Playwright

✅ **Mergeada em `main`.** Formaliza como suíte committada o que até aqui só existia como script Playwright descartável (sessão forjada, nunca versionado). Detalhe técnico completo na seção 6.2. Resumo: roda contra backend local (sem staging — decisão registrada em 6.2), build de produção (`next build`/`next start`, não dev — evita um Fast Refresh espúrio que quebrava cliques em testes), sessão via `RefreshToken.for_user()` + `encode()` do NextAuth (sem Google OAuth real), cobrindo criar → atribuir responsável → mover (drag real) → comentar → concluir. Achou e corrigiu um bug de cache real (não de teste): `useResponsaveis.ts` não invalidava a lista do board, deixando o Kanban com dado velho por até 10s depois de atribuir responsável.

### 7.6 STC-215 — Corrigir labels dos Selects sem associação técnica

✅ **Mergeada em `main`.** Achado dos reviews de acessibilidade da STC-171/STC-186: vários `Select` (Radix) não tinham nome acessível estável — ou dependiam só do `placeholder` do `SelectValue` (que some do DOM assim que um valor é selecionado) ou não tinham nenhum `<Label>` associado tecnicamente ao campo. `htmlFor`/`id` (`Label`↔`SelectTrigger`) em `FormNovaDemanda`/`EditarDemandaSection`; `aria-label` direto no `SelectTrigger` em `KanbanFiltros`/`TransicaoStatusSection`/`ResponsavelSection` (sem `<Label>` visível nesses).

Autochecagem própria achou e corrigiu 2 bugs de infraestrutura de teste pré-existentes em `main`, sem relação direta com o escopo da issue mas necessários pra suíte voltar a passar — só visíveis porque STC-171 e STC-186 nunca tinham sido testadas juntas antes de mergear: `window.matchMedia` ausente no jsdom (`useMediaQuery` da STC-186 quebrava qualquer teste que renderizasse `KanbanBoard`/`KanbanFiltros`) e `KanbanBoard.test.tsx` sem mock de `@/lib/plataforma` (vazava chamada de rede real). Checagem crítica própria descartou um risco hipotético de ambiguidade de nome acessível entre o Select "Unidade" do modal `FormNovaDemanda` e o do filtro de fundo (`KanbanFiltros`) — verificado ao vivo via Playwright que o Radix `Dialog` já aplica `aria-hidden` no fundo enquanto aberto, sem necessidade de nenhuma mudança.

### 7.7 Fechadas nesta rodada (já cobertas nas seções acima)

STC-192/STC-208/STC-210 (4.1), STC-203/STC-196/STC-197 (4.3), STC-186 — filtros/KPIs mobile (4.4), STC-204/STC-205 (7.2), STC-206 (7.1), STC-171 (7.4), STC-216 (7.5), STC-215 (7.6) — todas mergeadas em `main`. Nenhum item "rascunhado, não iniciado" sobrando no momento.

### 7.8 STC-266 — Tela de administração para conceder/gerenciar permissões individuais

✅ **Mergeada em `main`** (PR #25 + 3 commits de review depois). Nova tela `/admin/permissoes` (link na Sidebar, visível só pra Admin Q&G/Admin Operações), com duas seções independentes: "Perfil, unidade e setor" (`GerenciarUsuarios.tsx`) — edita `perfil_id`/`unidade_id`/`setor_id` de cada pessoa via `PATCH /plataforma/usuarios/{id}/`, nunca lista nem oferece nível admin (nível ≤2) como opção, mesmo o backend aceitando mais que isso via API (ver achado de review abaixo) — e "Permissões individuais" (`PermissoesAdmin.tsx` + `FormNovaPermissao.tsx`) — CRUD de `PermissaoUsuario` (`/plataforma/permissoes-usuario/`), concessão/revogação com escopo (global/unidade/setor/próprio) e período opcional. `hooks/usePermissoes.ts`, `usePerfis.ts`, `useModulos.ts` novos; `useUsuarios.ts` ganhou `useAtualizarUsuario`; `lib/plataforma.ts` estendido (mesmo app Django que já hospedava Unidade/Setor).

Decisões de UI notáveis: `PermissaoUsuario` possui uma ação por registro, então
o formulário também permite uma única escolha (`Visualizar` ou `Editar`) e
faz somente uma chamada de criação. `Editar` já implica leitura no backend.
Cada registro da API permanece uma linha independente na tabela e a revogação
usa apenas seu ID real; timestamps não são usados como identidade de lote.
Filtros (Status/Pessoa/Ação numa seção, Perfil/Unidade na outra) seguem o padrão já estabelecido em `KanbanFiltros` (STC-186): inline no desktop, Popover+Badge atrás de um ícone abaixo de 640px. Altura das duas seções é proporcional ao número de linhas de cada uma (`pesoSecao`, com piso mínimo pra nenhuma sumir), cada uma com scroll próprio — `useAlturaSemLinhaCortada.ts` (novo hook genérico, mesmo espírito de `useMediaQuery.ts`) mede a altura real de uma linha em runtime e trava a tabela num múltiplo exato, garantindo que a última linha visível nunca apareça cortada pela metade.

Sidebar/AppShell: o menu lateral em mobile deixou de "empurrar" o conteúdo (`width` 0↔16rem) e virou overlay flutuante (`position: fixed`, backdrop, trava de scroll do body) — achado direto do responsável do projeto ("a página principal não pode ser impactada pela presença do menu lateral").

**Backend companion de notificações** (branch separada,
`STC-266-backend-notificacoes-perfil-e-permissao`, ainda não mergeada):
`plataforma/notificacoes.py` (mesmo padrão de `demandas/notificacoes.py`)
notifica o usuário quando o próprio perfil muda ou uma permissão é
concedida/revogada. Esse companion não bloqueia o CRUD nem a aplicação das
permissões da tela; enquanto não for integrado, fica ausente somente o envio
dessas notificações.

**Correção de contrato após revisão:** o formulário do recurso
`gestao-demandas.kanban` oferece uma escolha entre `Visualizar` e `Editar`,
que são as ações realmente consumidas pelo backend. `Editar` inclui leitura
sem criar um segundo registro `Visualizar`; lixeira, aprovação e configurações permanecem regidas pelas
regras administrativas próprias, sem criar permissões individuais sem efeito.
As respostas de demanda trazem `pode_editar: boolean`, calculado pelo backend
com a mesma regra que autoriza a atualização. O valor é `true` para
administradores, solicitante, responsáveis e usuários cobertos por uma
permissão individual `Editar` vigente e dentro do escopo; é `false` para
permissões apenas de visualização, revogadas, agendadas, expiradas, fora do
escopo ou quando a demanda está na lixeira. `DetalheCard` apenas repassa esse
valor para `EditarDemandaSection`: não tenta reconstruir autorização com perfil,
vínculos ou datas no navegador. A proteção efetiva continua no backend; ocultar
o formulário é somente a representação correta dessa capacidade na interface.

**Achados da autorevisão de segurança/estrutura** (feita depois de fechar o pacote, sem issue própria):
- Corrigido: `statusPermissao()` calculava "hoje" no fuso do navegador (`getFullYear()/getMonth()/getDate()` de `new Date()`), podendo divergir do critério real do backend (`PermissaoUsuarioManager.ativas()`, fuso fixo `America/Sao_Paulo`) pra quem acessa de outro fuso — a badge Ativa/Agendada/Expirada podia mostrar um estado que o backend não concordava. Trocado pelo utilitário já existente `hojeNoFusoDoServidor()` (`lib/kanban.ts`), em vez de duplicar a lógica.
- **Corrigido no backend (`main`, commit `aa7fce9`):** a validação em
  `accounts/serializers.py` passou a tratar Admin Q&G e Admin Operações como
  níveis administrativos protegidos. Admin Operações não pode promover outra
  pessoa (nem a própria conta) a Admin Operações, alterar outro usuário desse
  nível ou contornar pela API o filtro aplicado pela tela. Os cenários de
  criação, promoção, alteração e tentativa de autoelevação possuem cobertura
  automatizada no backend.
- Cosmético, tentado e revertido: as duas tabelas usam `<thead>` com `position: sticky`, o que faz a scrollbar nativa (vertical) passar visualmente por cima do cabeçalho ao rolar. Uma tentativa de separar `<thead>`/`<tbody>` em containers de scroll independentes (técnica de "block display hack") introduziu regressões piores em telas pequenas (scroll duplo, seção inteira empurrando a página) sem forma de validação visual direta a cada iteração — revertida por completo. Fica registrado como problema cosmético conhecido, não como algo a reabrir sem uma forma de testar visualmente antes de cada tentativa.

Validação final da branch: `tsc --noEmit`, ESLint, build de produção e suíte
completa do Vitest passando (13 arquivos, 108 testes), incluindo o contrato de
`pode_editar` no `DetalheCard`. O deploy de preview da Vercel para o commit
`8d6835d` também concluiu com sucesso. Durante o desenvolvimento, 15 permissões
de exemplo foram semeadas apenas no ambiente local (Django shell) para
dogfooding visual; elas não fazem parte do código nem dos dados de produção.

### 7.9 Concluir demanda sem revisão (pedido direto do responsável do projeto, sem issue própria)

✅ **Mergeada em `main`.** Pedido direto: nem toda demanda tem um revisor disponível — faltava um jeito de fechar essas sem forçar a passagem por Em Revisão. Em vez de um pseudo-valor "Sem Revisão" dentro da coluna Em Revisão (ambíguo — o card ficaria sentado numa coluna que significa "esperando revisor" sem ter nenhum), a transição direta **Em Andamento → Concluído** foi liberada, restrita a Admin Q&G/Admin Operações (mesmo par de níveis já usado nas outras transições admin-only). `TRANSICOES_PERMITIDAS`/`TRANSICOES_ADMIN_ONLY` (`lib/kanban.ts`) espelham a liberação equivalente do backend (`demandas/views.py`) — `TransicaoStatusSection.tsx` não precisou de nenhuma mudança, já é inteiramente orientado pelos dados desses dois mapas.

**Achado em autorevisão, corrigido na mesma leva:** `bloqueioDetalhado` (usado tanto pelo toast quanto pelo drag-and-drop do `KanbanBoard`) checava permissão de QUEM pode fazer uma transição, mas nunca se ela EXISTE — um par fora de `TRANSICOES_PERMITIDAS` (ex.: Backlog → Concluído, "pula tudo") não estava em nenhum dos sets de permissão, então passava sem bloqueio nenhum nessa função. O Select de "Mudar status" nunca teve esse problema (já filtra por `proximosStatusValidos`), mas o drag-and-drop chamava `bloqueioDetalhado` direto — um drag pra uma coluna não-adjacente só falhava depois, na resposta 400 do backend, sem feedback imediato. Corrigido com uma checagem de validade antes da checagem de permissão; "lixeira" fica de fora de propósito (mover pra lá é soft-delete via `excluirDemanda`, nunca uma transição de status de verdade).

**Achado no backend na mesma revisão (sem alteração de frontend):** `EM_REVISAO → EM_ANDAMENTO` (rejeição) nunca limpava o campo `aprovador` — uma demanda que já tinha passado por um ciclo de revisão rejeitado chegava em Em Andamento com um aprovador residual, e "concluir sem revisão" sem tratar isso deixaria a demanda concluída exibindo esse aprovador antigo (o campo é sempre serializado pro frontend, sem condicionar ao status). Corrigido no backend, limpando `aprovador` explicitamente nesse caminho.

### 7.10 STC-423 — Sidebar lê o status do módulo pela API

✅ **Implementado e mergeado em `main`.** `MODULOS_FUTUROS` (`config/modulos-futuros.ts`) era um array hardcoded consumido pela Sidebar e pela Hub -- Legalização permanecia nele como "em breve" mesmo já tendo rotas reais e funcionais, porque ninguém editava o array. Ativar ou bloquear um módulo exigia um pull request de frontend, embora `Modulo.status` já existisse no banco (STC-420, `choices` fechados: `ativo`/`em_breve`/`inativo`) e não fosse consultado.

- `ModuloFuturo` ganha `codigo`/`rota` opcionais -- só os módulos que já têm página construída no frontend (hoje, só Legalização) recebem os dois; os demais (Gestão RH, Arquitetura, Diário de Bordo, Calibração de Equipamentos) continuam sem, e por isso ficam bloqueados pra sempre, não importa o que `Modulo.status` diga. É o mapeamento "código → rota, ícone" que a issue pede pra manter em código, nunca vindo do backend.
- Novo hook `useModulosNavegacao()` (`hooks/useModulosNavegacao.ts`) cruza `MODULOS_FUTUROS` com o `Modulo[]` real (`useModulos()`, já existente): `ativo = !!rota && moduloReal?.status === "ativo"`. Exige as duas coisas -- rota configurada no frontend E status "ativo" no banco.
- `Sidebar.tsx`: módulos com `ativo=true` viram `SidebarLink` de verdade (com estado ativo calculado por `pathname.startsWith(rota)`, mesmo critério já usado pra Gestão de Demandas); o resto continua como `SidebarLinkBloqueado` ("em breve"). "Hub" continua sempre bloqueado e sempre primeiro na lista -- não é um `Modulo` real do backend, fica de fora do cruzamento.
- Critério de aceite direto: com `Modulo(codigo="legalizacao").status == "em_breve"` (ou nenhum `Modulo` ainda cadastrado), a Sidebar mostra Legalização bloqueada; com `status == "ativo"`, mostra o link real pra `/modulos/legalizacao`, sem precisar de deploy de frontend.

**Decisão consciente de escopo, não implementada**: a Hub (`HubContent.tsx`, rota `/hub`) não foi tocada. A rota `/hub` já é código morto por decisão anterior (`page.tsx` só redireciona pra `/modulos/gestao-demandas`, comentário "código morto de propósito", STC-171) -- `HubContent.tsx` não tem nenhum hook de dado hoje, é testado direto com dados 100% mockados. Fazer a Hub também reagir ao status exigiria decidir como seria um `ModuleTileAtivo` de Legalização ali (que estatísticas mostrar -- não existe endpoint agregado pra isso ainda), trabalho de desenho de produto fora do que esta issue pede (o critério de aceite descrito nela só fala da Sidebar). Fica registrado pra quando a Hub for reativada de verdade.

**Achado em análise própria, decidido e não corrigido**: no primeiro carregamento da página, antes do `useModulos()` (SWR) resolver, todo módulo nasce bloqueado por padrão (`modulos` começa como `[]`) -- mesmo um módulo já `ativo` no banco aparece bloqueado por uma fração de segundo até o fetch responder, depois "pula" pra link real. Mesmo padrão que toda outra tela do Atlas já aceita com SWR (nenhuma tem skeleton/estado de loading dedicado pra essa janela curta) -- não tratado aqui por consistência com o resto do app, não por descuido.

Suíte completa do frontend em 406 testes, `tsc --noEmit`/`eslint` limpos.

### 7.11 STC-422 — Recurso de permissão dinâmico em Conceder permissão

✅ **Implementado.** `RECURSOS` em `FormNovaPermissao.tsx` (§7.8 acima) era um array hardcoded -- cada recurso novo exigia um pull request de frontend, embora o backend já tivesse um catálogo consultável (`RecursoPermissao`, STC-421, aninhado em `Modulo.recursos_permissao`). Achado ao usar o próprio Admin depois de criar a primeira permissão de Legalização: a tabela "Permissões individuais" (`PermissoesAdmin.tsx`) nunca mostrava qual recurso/módulo cada permissão cobre -- fazia sentido enquanto só existia um recurso no sistema inteiro, deixou de fazer com um segundo módulo em uso.

- Novo hook `useRecursosPermissao()` (`hooks/useModulos.ts`), reaproveitando `useModulos()` por baixo (mesma chave SWR, sem fetch novo): achata `Modulo.recursos_permissao` numa lista só, carregando `moduloId`/`moduloCodigo`/`moduloNome` junto em cada item.
- `FormNovaPermissao.tsx`: Select de Recurso passa a vir do catálogo (`"<módulo> -- <rótulo>"`); `aoSubmeter` resolve `modulo` direto do item achatado, sem mais inferir pelo prefixo de `recurso` antes do `.`. Ação (`visualizar`/`editar`) passa a ser a interseção entre o teto que este formulário sabe conceder (`ACOES_KANBAN`) e `recurso.acoes_suportadas` do recurso escolhido -- trocar de recurso que deixa a ação já escolhida inválida reseta pra a primeira disponível.
- `PermissoesAdmin.tsx`: nova coluna "Recurso" na tabela, resolvendo `permissao.recurso` pro rótulo do catálogo; cai pra chave crua se o recurso não estiver (mais) no catálogo, pra não sumir a linha nem quebrar o render.
- **Achados em análise própria de falhas críticas, todos corrigidos antes do push**: (1) `useRecursosPermissao` fazia `modulo.recursos_permissao.map(...)` sem guarda -- um `Modulo` que chegasse sem esse campo (contrato quebrado em runtime, já que TypeScript não valida resposta de API) derrubava a página inteira de Administração com `TypeError`, não só o catálogo de permissões; corrigido com `?? []`. (2) O `useEffect` que reseta uma Ação inválida ao trocar de recurso só dependia de `recursoSelecionado` -- no fluxo "Renovar" (abre pré-preenchido a partir de uma permissão existente), se o catálogo ainda estivesse carregando quando `reset()` já tivesse preenchido os campos, uma ação incompatível pré-existente nunca era revalidada; corrigido incluindo `recursos` (agora memoizado via `useMemo`, ver achado 3) nas deps do efeito. (3) O achatamento do catálogo (`flatMap`) rodava em todo render, sem `useMemo` -- além do custo à toa, dava um array de referência nova a cada vez, o que também tornava o achado 2 impossível de resolver de forma limpa via dependências de efeito; corrigido memoizando por `modulos`. (4) `Renovar` numa permissão cujo `recurso` saiu do catálogo depois deixava o Select em branco (nem placeholder, nem o valor real) -- corrigido injetando um item desabilitado mostrando a chave órfã, em vez de escondê-la. Esse achado (4) só corrigia a aparência, não o submit -- ver achado do code review abaixo.
- **Decisão inicial revista pelo code review**: a versão original deste PR deixava conscientemente sem tratamento o caso de um recurso sem nenhuma interseção entre `acoes_suportadas` e `ACOES_KANBAN` (ex.: só `["configurar"]`), por não existir ainda um recurso real nesse caso. O code review apontou que isso é exatamente o cenário central da issue ("recurso novo cadastrado no backend, sem PR de frontend") -- o Select de Ação ficava vazio, mas o valor padrão ("visualizar") sobrevivia por baixo e ia pro submit sem aviso, gerando uma permissão com uma ação que o próprio catálogo diz não suportar. Corrigido: `acaoIndisponivel` bloqueia o botão de submit e mostra uma mensagem explícita quando o recurso escolhido cai nesse caso, com uma segunda checagem em `aoSubmeter` (mesmo padrão do achado de `catalogoCarregando`).
- Lógica de "achar recurso pelo `chave`" extraída pra `encontrarRecursoPorChave()` (`hooks/useModulos.ts`), compartilhada entre `FormNovaPermissao.tsx` e `PermissoesAdmin.tsx` -- achado em code review: as duas telas reimplementavam o mesmo `.find()`.
- **Achado no code review automático do PR**: o achado (4) acima resolvia só a exibição -- `aoSubmeter` continuava resolvendo `modulo` exclusivamente via `encontrarRecursoPorChave(recursos, valores.recurso)`, que só acha o módulo se aquele recurso específico ainda estiver listado no catálogo atual. Reativar/renovar uma permissão cujo recurso saiu do catálogo, sem tocar no campo Recurso (o próprio caso de uso do botão "Reativar"), enviava `modulo: null`, mesmo o módulo dono daquele recurso continuando a existir -- só o recurso específico é que não está mais no catálogo, não o módulo. Corrigido com um fallback em `aoSubmeter`: se o recurso não for achado no catálogo achatado, busca o `Modulo` pelo prefixo de `recurso` antes do `.` contra `Modulo.codigo` (mesmo mecanismo que existia antes desta issue trocar a fonte de dados, mantido só como rede de segurança pra esse caminho específico). Teste novo cobrindo o payload de `criarPermissao` nesse cenário (o teste anterior só verificava a exibição, nunca o valor enviado).
- **Achado numa 3ª rodada de code review**: `recursos=[]` durante o carregamento do catálogo (`useRecursosPermissao()`/`useModulos()` ainda sem resposta) é visualmente idêntico a "recurso de fato removido" -- sem distinguir os dois estados, `recursoOrfao` acendia o aviso "não está mais no catálogo" pra um recurso perfeitamente válido (ex. `gestao-demandas.kanban`) só porque o fetch ainda não tinha voltado, e submeter nessa janela reintroduzia o mesmo `modulo: null` do achado anterior -- agora por timing, não por remoção real (o fallback por prefixo também falha enquanto `modulos` está vazio). Corrigido com `catalogoCarregando` (`isLoading` de `useModulos()`): `recursoOrfao` só é considerado órfão quando o catálogo já carregou, o botão de submit fica desabilitado enquanto carrega, e `aoSubmeter` tem uma segunda checagem (defesa em profundidade, caso o form seja submetido de outro jeito antes do React re-renderizar o botão). Teste novo com uma Promise controlada manualmente pra simular a janela de carregamento.
- **Achado numa 5ª rodada de code review**: a correção acima (3ª rodada) só olhava `isLoading`, não `error` -- os dois vêm de `useModulos()`, mas quando o fetch de módulos falha (timeout, 5xx), o SWR volta `isLoading: false` com `data` undefined, deixando `recursos`/`modulos` em `[]` de forma *permanente* (não só numa janela curta), o mesmo estado que o código tratava como "carregado com sucesso e vazio". Corrigido combinando os dois em `catalogoIndisponivel` (`catalogoCarregando || !!catalogoComErro`), usado em todo lugar que antes só checava `catalogoCarregando`: `recursoOrfao`, o guard de `aoSubmeter` (com mensagem distinta pra erro vs. carregando) e o `disabled` do botão de submit. Teste novo mockando `listarModulos` rejeitado.
- **Achado numa 6ª rodada de code review**: `acoesDisponiveis` acessava `recursoAtual.acoes_suportadas.includes(...)` sem guarda -- `acoes_suportadas` é obrigatório só pro TypeScript, `listarModulos()` faz cast direto da resposta do axios, sem validação em runtime. Um recurso vindo de uma resposta com contrato quebrado (backend antigo, cache de cliente durante rollout) sem esse campo derrubava a página inteira de Administração com `TypeError` -- exatamente o que a mesma defesa (`?? []`) já evita hoje pro campo irmão, `recursos_permissao` (achado (1) acima). Corrigido com o mesmo `?? []`. Teste novo simulando o recurso com `acoes_suportadas: undefined` e selecionando-o.

Suíte completa do frontend em 417 testes, `tsc --noEmit`/`eslint` limpos.

### 7.12 STC-506 — Rota dev-only pra logar sem o Google OAuth localmente

✅ **Implementado e mergeado em `main` (PR #54).** Nova rota `GET /api/dev-login?email=...`, ativa só quando `NODE_ENV=development` -- existe porque testar pelo celular via IP da rede local esbarra no Google Console recusando IP cru como redirect URI, e testar via navegador automatizado não tem sessão Google real disponível.

- Reaproveita a mesma receita já provada em `e2e/auth.setup.ts` (forja o cookie de sessão do NextAuth com `encode()`/`AUTH_SECRET`), mas busca os tokens de um usuário já existente no backend de dev em tempo real (`DevLoginView`, backend STC-507) em vez de rodar offline via management command.
- Dupla trava: `NODE_ENV !== "development"` devolve 404 (não 403 -- não dá nenhum sinal de que a rota existe fora de dev), e o backend (`settings.DEBUG`) recusa de qualquer jeito mesmo se a rota vazasse pra produção por engano.
- **Achado em análise de falhas críticas**: um GET com efeito colateral (loga sozinho ao ser visitado) podia ser disparado às cegas por uma página de terceiro (`<img src="http://localhost:3000/api/dev-login?...">` já bastava) enquanto o servidor de dev estivesse de pé. Bloqueado verificando o header `Sec-Fetch-Site` -- só o valor explícito `"cross-site"` bloqueia (403); navegação direta (digitar a URL, favorito) ou link interno passam.
- Testado ao vivo pelo celular, sem esbarrar no bloqueio do Google Console.

### 7.13 STC-505 — Tabelas da Administração ilegíveis no mobile

✅ **Implementado e mergeado em `main` (PR #55).** Coluna "Pessoa"/"Nome" fixa (`sticky left-0`) nas 3 tabelas de Administração (`GerenciarUsuarios`, Permissões individuais, Tipos de documento) -- mesmo espírito do `sticky top-0` já usado no cabeçalho, agora também no eixo horizontal, pra não perder o contexto de qual linha é qual ao rolar. Testado ao vivo em celular real (Poco X7 Pro), não só emulador/headless.

- Fallback de rolagem vertical que faltava na aba "Usuários" (diferente de Catálogo de Legalização, que já tinha) -- as duas tabelas travavam a própria altura mesmo no mobile, sem scroll de página pra compensar.
- `AppShell.tsx`: `h-screen` (100vh) → `h-svh` -- achado real, sem relação direta com as tabelas: 100vh não desconta a barra de navegação do Android, cortando o rodapé de qualquer tela atrás dela; `h-dvh` corrigia o corte mas quebrava o gesto de rolar (recalcula em tempo real durante o scroll); `h-svh` resolve os dois. Mesmo fix em `app/docs/api/page.tsx`.
- **Ciclo fix → revert → refix, tudo no mesmo PR**: uma 1ª correção pro corte residual (listas maiores ainda cortavam por dentro) partiu de `overflow-y: visible` explícito -- não resolveu (o motor do navegador recomputa `overflow-y` de "visible" pra "auto" por especificação assim que `overflow-x: auto` está presente, CSS Overflow Module Level 3 §3.3, independente do valor declarado), então foi revertida. A correção de verdade: `flex-1` → `shrink-0` nas tabelas de "Perfil, unidade e setor" e "Permissões individuais" -- sem `flex-1`, a div deixa de ter altura definida pela cadeia flex (que virava scroll container vertical implícito, cortando a tabela dentro dela mesma com listas grandes, reproduzido injetando 30 linhas via DOM: `scrollHeight` 2547px preso a um `clientHeight` de 178px), tornando `overflow: auto` inofensivo. `TabelaTiposDocumento.tsx` não muda -- mobile ali mantém scroll interno de propósito (pedido explícito do usuário testando esta issue).
- **2 achados de code review automático, corrigidos com testes novos**: (1) nenhum teste das 3 tabelas mockava `useMediaQuery` pra cobrir o ramo mobile introduzido pelo fix -- nenhuma asserção quebraria se alguém reintroduzisse o `maxHeight`/`overflow-y-auto` incondicional que causou o bug original; corrigido nos 3 arquivos de teste. (2) os testes de regressão cobriam só o efeito colateral (altura não trava mais no mobile), nenhum cobria o fix central (coluna sticky) -- um teste por tabela checa `sticky`/`left-0` no cabeçalho e numa célula da coluna âncora.
- Removido o mecanismo de "sobra de altura" (`sobraPerfil`/`onSobraAltura`, `bonusPx` em `useAlturaSemLinhaCortada`) -- existia só pro modo mobile, mas com o fix acima deixando de aplicar `maxHeight` no mobile, o valor calculado nunca mais chegava a afetar o DOM em nenhum modo. Código morto removido.

### 7.14 STC-510 — Filtros/Selects de Unidade respeitam a rede OPEX vs. normal

✅ **Implementado e mergeado em `main` (PR #57).** Depende da STC-509 (backend): `Unidade` ganhou o campo `rede` (`"padrao"`/`"opex"`) e `/plataforma/unidades/` passou a aceitar `?rede=`.

- `useUnidades()`/`listarUnidades()` ganham parâmetro opcional `rede`, incluído na chave do SWR (mesmo padrão de `useSetores`) pra não colidir com a variante sem filtro no cache. Os 11 lugares que listam unidades passam a pedir `"padrao"` explicitamente -- comportamento de hoje preservado (nada muda visualmente até existir uma unidade `"opex"` cadastrada), só deixa de vazar unidades de Operações Especiais pras telas normais quando essas unidades passarem a existir. `PermissoesAdmin.tsx` continua sem filtro de propósito (só resolve nome de qualquer unidade que uma permissão aponte).
- **`KanbanFiltros.tsx`/`FormNovaDemanda.tsx` são exceção ao "sempre padrao"**: os dois já sabem qual Tipo de Gestão está ativo/selecionado, então a rede pedida acompanha esse tipo (`visibilidade_padrao` `"opex"` → unidades `"opex"`, senão `"padrao"`) -- achado testando ao vivo a aba "OPEX" do Kanban, que mostrava as filiais normais no filtro em vez das unidades de Operações Especiais.
- `VisibilidadePadrao` (frontend) ganha o valor `"opex"`, que faltava desde a STC-509 (só existia no backend).
- **Achado no code review**: `KanbanFiltros.tsx` e `FormNovaDemanda.tsx` implementam a mesma lógica, mas só o Kanban tinha teste de regressão -- o formulário é o caminho com mais risco (fica aberto enquanto o usuário troca de tipo de gestão, diferente da aba do Kanban, já fixada). Teste novo mocka `listarUnidades` devolvendo listas DIFERENTES por rede, provando que o Select de Unidade reflete de verdade a rede pedida ao trocar de tipo de gestão dentro do form.

### 7.15 STC-727 — Suíte do Vitest mais rápida e sem falhas por tempo

✅ **Implementado e mergeado em `main` (PR #110).** Com todos os arquivos em paralelo, os formulários pesados de Legalização (vários Select do Radix por teste) chegavam a dobrar de duração e algum teste passava do limite padrão de 5 s, falhando sem relação com o código alterado. Rodados isolados, passavam sempre.

- `vitest.config.ts`: `pool: "threads"` (o padrão era `forks`) e `testTimeout: 15_000`.
- Medição de 16/10/2026 (71 arquivos, 1038 testes, 12 núcleos, com o `next dev` no ar): antes, 87,6 s e 4 testes por tempo; depois, 78,8 s, 87,3 s (1 falha, não identificada) e 76,0 s nas três primeiras execuções, e 7 execuções seguidas sem falha depois disso.
- **Fuso dos testes (achado na análise de falhas):** o `ProcessoRenovacaoModal.test.tsx` trocava `process.env.TZ` no próprio arquivo, o que não tem efeito dentro do worker (nem em processo, nem em thread): o teste só passava porque a máquina já estava em São Paulo, e falhava em UTC. O fuso agora é fixado em `America/Sao_Paulo` no `vitest.config.ts`, antes de os workers nascerem. Conferido: suíte inteira com `TZ=UTC` passa (1038 testes, 68 s).
- **Configuração final (threads, 15 s e fuso fixo), depois do code review:** 3 execuções seguidas limpas (70,5 s, 103,7 s e 90,5 s, 1038 passaram), `tsc --noEmit` limpo e `eslint src vitest.config.ts vitest.setup.ts` limpo. O `npm run lint` na raiz acusa 853 erros, todos da pasta gerada `.next-e2e` (build do E2E, fora do repositório).
- **Comparação nas mesmas condições** (máquina em uso, carga entre 12 e 16 em 12 núcleos), rodadas alternadas: modo antigo (`forks`, 5 s) com 98,1 s e 1 falha por tempo, e 85,7 s e 3 falhas por tempo; modo novo com 85,9 s e 78,8 s, sem falha. Somando todas as execuções do modo novo depois do fuso fixo: 10 rodadas, 9 limpas e 1 falha não identificada (a de carga mais alta, 107 s, sem a saída completa guardada).
- **Resumo das medições (2ª rodada de code review):** o tempo absoluto nesta máquina varia com o uso (Chrome, Discord, VS Code; carga de 8 a 16 em 12 núcleos), então a referência fixa de 87,6 s não serve sozinha. O critério de aceite passou a ser comparar os dois modos nas mesmas condições.

  | Modo | Rodadas | Mediana | Rodadas com falha |
  | -- | -- | -- | -- |
  | Antigo (`forks`, 5 s) | 3 | 87,6 s | 3 de 3 (1, 4 e 3 falhas por tempo) |
  | Novo (`threads`, 15 s, fuso fixo) | 10 | 81,9 s | 1 de 10 (não identificada) |

  A falha não identificada fica como risco conhecido: se voltar, guardar a saída completa (`npx vitest run > saida.log 2>&1`) e abrir issue com o teste que falhou.
- Fora de escopo: reescrever os testes de Legalização para menos interações; trocar o `jsdom`. O backend tem issue própria.

### 7.16 STC-747 — Menu, botões de Admin e Administração pelos cargos novos (STC-742)

✅ **Implementado e mergeado em `main` (PR #111).** Frontend das STC-745 e STC-762: o que decidia "é Admin?" pelo nível (≤ 2) passa a decidir pelas redes administradas. Sobe em produção junto com a STC-762.

- **Regras centrais** (`src/lib/redes.ts`): espelham o backend (`REDES_ADMINISTRADAS`, `QUEM_ATRIBUI`, rede do usuário pela unidade ou pelo cargo, cargo × rede da unidade). `redesAdministradas` usa o `redes_administradas` da API e, em sessão aberta antes do campo existir (os dados do usuário só são gravados no login), deriva do cargo: ninguém perde os botões de Admin no deploy.
- **`useAuth`:** `isAdminOps` passa a ser "Admin de alguma rede" (o nome ficou para não tocar em ~110 usos nos testes); novos `redesAdministradas`, `administraRedePadrao` e `administraAsDuasRedes`. Os botões de Admin dos módulos conferem a rede do item: transições e anexos pela rede da demanda, excluir documento pela rede do documento, Gestão RH por `administraRedePadrao` (o módulo é da rede padrão). Assim, item de outra rede visto por permissão individual não oferece ação que o backend recusaria.
- **Menu:** Legalização e Gestão RH (e os atalhos do Catálogo e dos Parâmetros) para quem administra a rede padrão; o Admin Operações Especiais não os vê e, pela URL, volta para o Kanban (`ModuloDaRedePadrao` no layout dos dois módulos; o módulo só monta depois de a sessão carregar). O link é "Administração" para todo Admin. A documentação da API abre para todo Admin de rede, como o schema no backend (`IsAdminDeRede`).
- **Administração:** abas pela rede (Admin Operações Especiais só com Usuários; aberta pela URL de uma aba fora do acesso, a URL passa para a primeira aba permitida). Usuários: só quem o Admin gerencia (sem a própria conta), cargos que ele pode atribuir (Gestão de Operações oferece os Admins de rede), unidades da rede do cargo de cada linha, setor só para quem administra a rede padrão; trocar para cargo de outra rede tira a unidade na mesma chamada (senão o backend recusa a combinação), inclusive unidade desativada, de rede desconhecida; a lista só sai com usuários, unidades e cargos carregados (a rede de cada pessoa vem da unidade; os cargos de cada linha, de quem edita), com aviso próprio para carregando, erro e lista vazia. Cada cargo da lista mostra o que ele faz (`descricaoDoCargo` em `lib/redes.ts`; a descrição cadastrada no Perfil vale no lugar), também para leitor de tela (`aria-describedby`). Permissão individual: pessoas e unidades da rede do Admin (campos esperam o carregamento e avisam a falha), escopo por setor só na rede padrão, e a rede no escopo global (escolha para quem administra as duas), mostrada na lista e mantida ao renovar.
- **Kanban:** aprovador e responsável sugeridos pela rede da demanda (Operacional: quem administra a rede padrão), sem o Admin Q&G; criar etiqueta só para quem administra a rede padrão. Os filtros de unidade já seguiam a rede do tipo de gestão; os da Legalização e do Gestão RH são da rede padrão, a dos dois módulos.
- **Conferência visual** (banco local, um usuário por cargo): Admin Operações Especiais sem Legalização e Gestão RH no menu, Administração só com Usuários e Kanban só com o OPEX; Gestão de Operações oferece os Admins de rede e não Q&G nem o próprio cargo; Admin Operações sem a aba OPEX no Kanban. Sem erro no console.
- **Cargo novo aparece sem sair e entrar:** ver 7.17.
- Testes: 1041 → 1089 (regras centrais, menu, Administração, usuários por cargo, permissão global por rede, responsáveis pela rede, botões de Admin por rede, descrição dos cargos, filtros da Legalização, abas do Admin Operações Especiais, guarda de rota dos módulos da rede padrão); `tsc` e ESLint limpos.

### 7.17 STC-763 — Cargo e redes atualizados na tela sem sair e entrar de novo (STC-742)

✅ **Implementado e mergeado em `main` (PR #112).** A sessão guarda os dados do usuário do login (`token.backendUser` em `src/auth.ts`); o backend já usa o cargo atual a cada requisição, mas menu, abas e botões seguiam o cargo do login.

- **`useAuth`** busca `GET /api/auth/me/` (`obterUsuarioLogado`, SWR com chave `["usuario-logado", usuarioId]`, uma chamada compartilhada por todos os componentes) e usa cargo, redes, unidade e setor de lá. Revalida ao montar uma tela e ao voltar para a aba (padrão do SWR).
- **Reserva:** enquanto a resposta não chega, se ela falhar, ou se vier de outra conta (troca de conta em outra aba), vale a sessão. `id` e `usuarioId` continuam os da sessão.
- **Redirecionamento por cargo** (Administração, troca de aba fora do acesso, documentação da API e `ModuloDaRedePadrao` da Legalização e do Gestão RH) espera os dados atuais (`confirmandoCargo`): quem acabou de virar Admin, ou passou a administrar a rede padrão, e abre a página direto não é mandado embora pelo cargo do login. Na guarda dos módulos, só espera quem a sessão diz ser Admin Operações Especiais. Na Administração, aberta pela URL de uma aba que a sessão não libera, a tela espera o cargo atual em vez de mostrar outra aba. O `isLoading` geral não espera, para não atrasar a abertura do Atlas.
- **Conferência** (banco local, `:3000`): com a sessão aberta, trocar o cargo de Admin Operações Especiais para Admin Operações faz Legalização e Gestão RH aparecerem no menu na troca de página seguinte, e voltar o cargo os esconde de novo. Sem erro no console.
- Testes: 1089 → 1099 (dados da API, sessão enquanto carrega, sessão em erro, cargo retirado, resposta de outra conta, sem login, redirecionamento esperando o cargo, guarda dos módulos esperando o cargo, aba da Administração esperando o cargo); suíte, `tsc` e ESLint limpos.

### 7.18 STC-786 — Atlas instalável como app no celular (PWA)

✅ **Implementado e mergeado em `main` (PR #116).** Primeira parte do "Atlas como WebApp" (a navegação inferior é a STC-787).

- **Manifesto** (`src/app/manifest.ts`, servido em `/manifest.webmanifest`): "Atlas - BR MED", nome curto "Atlas", `display: standalone` (tela cheia, sem a barra do navegador), `start_url` e `scope` em `/`, cor do tema e da tela de abertura no azul da marca (`COR_DA_MARCA` em `src/lib/marca.ts`, o mesmo `--sidebar`).
- **Ícones** (`public/icons/`): o símbolo da BR MED (os quatro blocos do logo, recortados de `public/brand/logo-brmed.webp`) em branco sobre o azul, em 192 e 512 px, e um de 512 recortável (`maskable`), com o símbolo dentro do círculo central de 80% que o Android mostra. No iPhone, `src/app/apple-icon.png` (180 px, sem transparência; o sistema arredonda os cantos).
- **Metadados** (`app/layout.tsx`): `viewport.themeColor` (barra do sistema e do navegador), `applicationName` e `appleWebApp` (tela cheia no iPhone, título "Atlas", barra de status preta: a translúcida passaria o relógio por cima do topo do Atlas).
- **Sem service worker:** o Atlas não funciona sem internet, e o Chrome instala sem ele. Push fica para issue própria.
- **Acesso sem login:** o manifesto e os ícones têm extensão, então o `middleware` não os redireciona para o login; a CSP (`default-src 'self'`) já cobre o manifesto.
- **Conferência:** o Chromium não aponta nenhum erro de instalação nem de manifesto (`Page.getInstallabilityErrors` e `Page.getAppManifest`, em `/login` local).
- **App instalado no Chrome do computador** (19/10/2026, `localhost:3000`, mesmo motor do Chrome do Android): instalação em janela própria, sem a barra do navegador; login com Google de dentro do app (depois de sair) voltou para a janela do app já logado; o detalhe do documento e a lista de evidências funcionam no app; o download da evidência abre o PDF numa aba do navegador, porque o arquivo vem de outro endereço (backend local; o armazenamento R2 em produção) e um app instalado abre fora da janela o que não é do Atlas. É o comportamento padrão, e o arquivo abre inteiro. O envio e o download de anexo de demanda não foram testados (o banco local não tem anexo); o caminho do arquivo é o mesmo da evidência.
- **Limitação registrada, iPhone e Android reais:** o login com Google e os arquivos no app instalado só podem ser conferidos com o domínio de produção, porque o Google não aceita o IP da rede local nem os endereços de pré-visualização do Vercel como retorno. O iPhone é o ponto de risco (Safari em modo app: o login pode abrir fora do app, e PDF e download costumam ter problemas). A conferência depois do merge fica numa issue própria. Se o login não voltar ao app no iPhone, o contorno é entrar pelo Safari antes de abrir o app, ou tirar o `display: standalone` só no iPhone.
- Testes: manifesto (tela cheia, nome, cores) e ícones citados existindo em `public/`.

### 7.19 STC-787 — Navegação inferior no celular, no lugar do menu lateral

✅ **Implementado e mergeado em `main` (PR #117).** Segunda parte do "Atlas como WebApp" (o app instalável é a STC-786).

- **Uma regra de navegação só** (`src/hooks/useNavegacao.ts`): módulos pelo cargo (Legalização e Gestão RH só para quem administra a rede padrão, STC-747), subitens com os atalhos do Catálogo e dos Parâmetros, Administração e Django Admin. O menu lateral (`Sidebar.tsx`) e a barra inferior leem daqui; `subitemAtivo` (prefixo mais longo) e `moduloAtivo` (pela rota do módulo ou por um subitem, já que o Catálogo e os Parâmetros ficam em `/admin/permissoes/...`) também. Gestão de Demandas entrou como primeiro módulo do hook, no lugar do link fixo do `Sidebar`.
- **Só no celular** (`QUERY_MOBILE` de `useMediaQuery.ts`, até 767 px): sem menu lateral, sem o botão dele no topo; no computador, nada muda.
- **Barra inferior** (`BarraInferior.tsx`): até 4 módulos (rótulo curto: "Demandas", "Legalização", "Gestão RH") e "Mais", com os módulos que não couberem, Administração, Admin Q&G (Django), **Recarregar** (no app instalado não há botão de recarregar do navegador, STC-786) e Sair. Item ativo pelo módulo da rota (`aria-current`); na Administração ou num módulo que foi para o "Mais", o "Mais" fica ativo (também com `aria-current`), e o módulo aparece como atual dentro dele. Fora dos módulos e da Administração (uma página que não existe), nada fica ativo. Faz parte da coluna do layout (topo, conteúdo, barra), não flutua: o conteúdo termina onde a barra começa, sem compensação por tela. Área segura do iPhone com `env(safe-area-inset-bottom)`. Teclado por cima da página (`interactiveWidget: "resizes-visual"` no `viewport` de `app/layout.tsx`, o padrão do Chrome e do Safari, explícito para os demais): a barra fica sob o teclado em vez de subir junto e ocupar a área dos formulários. Notificações e perfil continuam no topo, que segue no celular.
- **Avisos (Sonner) acima da barra** (`components/ui/sonner.tsx`): no celular o aviso ocupa a largura toda no rodapé e cobriria a barra. Sobe a altura dela mais a área segura, pelo `mobileOffset` (o Sonner só o usa até 600 px) e pelo `offset` quando `QUERY_MOBILE` bate (de 601 a 767 px a barra existe e o Sonner usa o offset de computador). Conferido com um aviso de erro (escritas respondidas com 500 no navegador de teste) em 390, 700 e 1280 px: termina 15 px acima da barra; no computador, no lugar de sempre.
- **Abas do módulo** (`AbasDoModulo.tsx`): no celular, as seções do módulo viram abas abaixo do topo, com rótulo curto (`curto` nos subitens: Matriz, Biblioteca, Catálogo; Absenteísmo, Horas Extras, Parâmetros), rolando de lado se não couberem. Só para módulo com mais de uma seção.
- **Conferência** (banco local, 390 × 844, Admin Q&G): Kanban, Gestão RH, Legalização e Administração com a barra; o fim do conteúdo coincide com o começo da barra nas três telas medidas, sem rolagem lateral e sem erro no console. Computador sem mudança.
- Testes: barra por cargo (Admin Q&G, Gestão de Operações, Admin Operações, Admin Operações Especiais, coordenação), "Mais" com Administração, Admin Q&G, Recarregar e Sair, item ativo pela rota, módulos além de 4 no "Mais" e o "Mais" ativo na rota de um deles, abas por cargo e rota, e o `AppShell` com barra no celular e menu lateral no computador.

### 7.20 STC-746 — Tela de Acessos em Administração

✅ **Implementado e mergeado em `main` (PR #118).** Frontend da STC-741 (histórico de acesso dos usuários); o backend é a STC-744 (`GET /api/plataforma/acessos/`, um uso por pessoa por dia, só de quem o Admin administra).

- **Seção "Acessos"** no Select de Administração (`AcessosAdmin.tsx`, rota `/admin/permissoes/acessos`, com a `page.tsx` vazia como as outras seções): para todo Admin, inclusive o Admin Operações Especiais (a API já devolve só as pessoas da rede dele). Busca só na primeira visita à seção, como os Parâmetros de Gestão RH.
- **Lista** na ordem da API (quem nunca entrou, depois quem está há mais tempo sem entrar): foto do Google, pessoa e e-mail, dias sem entrar, último uso ("Hoje", "Ontem" ou a data), dias com uso no período ("16 de 30"), perfil e unidade (ou setor, sem unidade). Os dias sem entrar vêm logo depois da pessoa, para caber no celular sem rolar de lado.
- **Ordenação por coluna** em todas as colunas, com o cabeçalho compartilhado `CabecalhoOrdenavel` (`src/components/CabecalhoOrdenavel.tsx`: ↑↓, ↑ e ↓, com `aria-sort`) e o ciclo do clique `proximaOrdenacao` (`lib/ordenacao.ts`: crescente, decrescente, ordem padrão). Sem coluna escolhida, vale a ordem da API. Quem nunca entrou conta como o maior tempo sem entrar e o uso mais antigo. As tabelas que já ordenam (Matriz, Absenteísmo, Horas Extras e Férias) e as demais da Administração passam a usar o mesmo cabeçalho na STC-794.
- **Foto do Google** ao lado do nome (`AvatarUsuario`, `src/components/AvatarUsuario.tsx`, o mesmo do topo): vem da lista de usuários (`useUsuarios`, a mesma da seção Usuários, em cache), cruzada pelo id, porque a rota de acessos não a traz. Sem foto, ou se ela não carregar, as iniciais.
- **Destaque** (selo âmbar, `emDestaque` em `lib/acessos.ts`): quem nunca entrou ou está há 3 dias ou mais sem entrar (`DIAS_SEM_ENTRAR_EM_DESTAQUE`). Contagem "N pessoas · M em destaque" ao lado dos filtros.
- **Filtros:** período (últimos 30 dias, 90 dias ou 12 meses; o início é calculado no fuso do servidor e o fim é hoje), perfil e unidade. Perfil e unidade são aplicados na tela, com as opções tiradas das próprias linhas. No celular, perfil e unidade vão para o Popover, como em Usuários.
- **Troca de período** sem esvaziar a tela (`keepPreviousData`): a tabela anterior fica esmaecida (`aria-busy`) até a resposta nova chegar, como no Painel de Absenteísmo.
- **Erro ao carregar:** mensagem com o botão "Tentar de novo" (além da nova tentativa automática do SWR). Com dados já na tela, a tabela continua e o aviso fica acima dela, dizendo qual período ela mostra (o Select já está no período que falhou).
- **Leitor de tela:** o selo de destaque e os dias do calendário (com uso, sem uso, fora do período) têm texto, não só cor.
- **Detalhe:** o nome abre um diálogo com os dias de uso no período, num calendário por mês (`mesesDoPeriodo`), dias usados em destaque.
- **Conferência** (banco local com usos de teste, Admin Q&G): 1440 × 900 e 390 × 844, lista, destaque, detalhe em 30 e 90 dias; sem rolagem lateral da página e sem erro no console.
- Testes: lista e ordem, foto ou iniciais, ordenação por coluna (ciclo e quem nunca entrou), `proximaOrdenacao`, destaque (nunca entrou, 3 dias ou mais), filtros de perfil e unidade com "Limpar filtros", troca de período, detalhe com os dias certos, erro ao carregar com "Tentar de novo", troca de período sem esvaziar, erro com dados na tela, rede sem ninguém, textos para leitor de tela; funções de `lib/acessos.ts` (período, rótulos, calendário virando o ano); seção no Select (Admin Operações Especiais com Usuários e Acessos) e busca só na primeira visita.

### 7.21 STC-794 — Ordenação por coluna em todas as tabelas

✅ **Implementado e mergeado em `main` (PR #119).** Toda tabela de lista ordena pela coluna, com o cabeçalho compartilhado da STC-746 (`CabecalhoOrdenavel`, ↑↓, ↑ e ↓, com `aria-sort`) e o ciclo do clique `proximaOrdenacao` (crescente, decrescente, ordem padrão). Valores vazios ficam no fim nas duas direções (`ordenarPor`).

- **Tabelas que já ordenavam** (Matriz de Conformidade, Absenteísmo, Horas Extras e Férias) trocaram a cópia manual do cabeçalho e do ciclo pelo componente, sem mudar o comportamento (os testes delas passam sem alteração). Cada tabela passa a quebra de linha do rótulo no `className` do `<th>`: Absenteísmo e Horas Extras sem quebra, Matriz e Férias com.
- **Cabeçalho:** a última palavra do rótulo fica presa ao ícone. Se o rótulo quebra linha ("Turno variável", "Área responsável"), o ícone vem junto da última palavra, não solto na lateral da coluna nem sozinho na linha de baixo.
- **Tabelas novas com ordenação** (sem coluna escolhida, vale a ordem de hoje):
  - Usuários (Perfil, unidade e setor): pessoa, perfil, unidade, setor;
  - Permissões individuais: todas menos a de ações. "Concedido" ordena pela data da concessão; "Status", na ordem dos status (Ativa, Agendada, Expirada, Revogada), não alfabética. Sem coluna escolhida, continua status e depois a concessão mais recente;
  - Catálogo de Legalização: nome, categoria (na ordem da Matriz), área responsável e status (ativos primeiro); Exigências e Ações não ordenam;
  - Equipes: todas as colunas (turno variável: as que têm primeiro). "Colaboradores" e "Turno variável" ficaram com `w-40` (o rótulo com o ícone não cabia em `w-36`) e a tabela com `min-w-[900px]`, para a coluna Equipe não perder largura no celular;
  - Importação: o histórico e a lista de linhas rejeitadas. As rejeitadas são ordenadas antes do corte das 500 primeiras: as que aparecem são as primeiras da ordem escolhida. Cada lote abre as rejeitadas na ordem da API (o modal tem `key` com o id do lote), não na ordem escolhida no lote anterior.
- **Edição em tabela ordenada** (Usuários, Equipes): ao mudar o valor da coluna que ordena, a linha muda de lugar, como em qualquer tabela ordenada.
- **Fora:** Mapa da Legalização (grade), Absenteísmo mês a mês (colunas fixas por mês) e as tabelas da documentação da API.
- **Conferência** (banco local, Admin Q&G): 1440 × 900 e 390 × 844 em Usuários e Permissões, Catálogo, Equipes, Importação, Matriz e Absenteísmo, com uma coluna ordenada em cada; sem erro no console.
- Testes: em cada tabela nova, o ciclo crescente, decrescente e ordem padrão com `aria-sort`, com dados em que as três ordens diferem; valores vazios no fim; Status na ordem dos status; colunas que não ordenam sem botão; rejeitadas ordenadas antes do corte; outro lote abre as rejeitadas sem a ordem do anterior.

### 7.22 STC-795 — Foto do Google nos responsáveis e comentários

✅ **Implementado e mergeado em `main` (PR #120).** A foto de perfil do Google (`Usuario.foto_url`, gravada no login e já enviada pelo backend nos usuários aninhados) passa a aparecer onde só havia as iniciais:

- Gestão de Demandas, detalhe do card: Responsáveis (`ResponsavelSection.tsx`) e Comentários (`ComentarioFeed.tsx`);
- Legalização: coluna Responsável da Matriz (`MatrizTable.tsx`) e Responsável operacional no detalhe do documento (`DetalheDocumentoModal.tsx`, a visualização com "Editar"; o modo de edição mostra etiquetas só com o nome).

Os quatro usam o avatar compartilhado `AvatarUsuario` (STC-746): foto quando existe, iniciais sem ela ou se a imagem não carregar, com o tamanho e as cores de antes. Comentário de conta excluída continua com as iniciais de "Usuário removido". O card do Kanban também passou a usar o `AvatarUsuario` (antes tinha um avatar próprio, já com foto), com o "—" de quando não há responsável. O avatar guarda qual foto falhou, não só que falhou: se a mesma posição passa a mostrar outra pessoa (responsável trocado na Matriz ou no documento), a foto nova é tentada. Os colaboradores das tabelas de Gestão RH vêm do VR, não são usuários do Atlas e ficam com as iniciais.

- **Conferência** (banco local, 1440 × 900; o navegador de teste preenchia a foto dos usuários sem foto, sem mexer no banco): comentários, responsáveis do card, Matriz e detalhe do documento com a foto; sem erro no console.
- Testes: `AvatarUsuario` (foto sem Referer, iniciais sem foto, volta às iniciais se a imagem falha, foto de outra pessoa tentada depois de uma falha); foto e iniciais em Comentários (com conta excluída), Responsáveis e na Matriz.

### 7.23 STC-790 — "Ver como" na Administração e faixa de simulação (STC-788)

✅ **Implementado e mergeado em `main` (PR #122).** O Admin Q&G vê o Atlas como outra pessoa, só para leitura, para conferir permissões e entender reclamações. O backend (STC-789) responde cada requisição como a pessoa quando ela leva o id da sessão no cabeçalho `X-Ver-Como`; o frontend só manda o cabeçalho, mostra a faixa e trava a escrita.

- **Sessão nesta aba** (`src/lib/verComo.ts`): fica no `sessionStorage` (outra aba aberta do zero abre como o Admin, sem a faixa), e sessão vencida some ao ser lida. `useVerComo()` lê na tela; começar e sair recarregam a página, sem nada em cache de quem estava antes.
- **Começar:** Administração › Usuários, botão "Ver como" na linha (só para o Admin Q&G, e só para quem tem cargo, está ativo e não é Admin Q&G; o backend recusa os mesmos casos). Nome acessível "Ver como {nome}", com o texto visível do botão. Enquanto abre, todos os "Ver como" ficam travados (o clicado mostra "Abrindo..."); se falhar, destravam. Abre a Gestão de Demandas já como a pessoa. Se a aba não deixar guardar a sessão (sem `sessionStorage`), encerra no backend, avisa e não navega.
- **Cliente da API** (`src/lib/api.ts`): leitura vai com `X-Ver-Como`; escrita nem sai, com a mesma recusa que o backend daria (403, `ver_como_somente_leitura`), e `extrairMensagemErro` mostra só a mensagem (o `codigo` do "ver como" não vai para a tela). Começar e sair vão sem o cabeçalho (`_semVerComo` na config do axios). Se o backend disser que a sessão não vale mais (`ver_como_encerrado`/`ver_como_invalido`), sai do "ver como" e avisa na próxima tela. Menos nas chamadas como o Admin (`_semVerComo`, começar e sair), que cuidam do próprio resultado e não disparam outra navegação. O proxy (`/api/backend`) repassa o `X-Ver-Como` só se for um UUID.
- **`useAuth`:** em "ver como", os dados atuais (`/auth/me/`) são os da pessoa e valem quando o Admin real dela é quem está logado: cargo, menu, botões, nome e foto do topo passam a ser dela. Até a resposta chegar, `isLoading` (a tela não mostra o menu do Admin). `verComo` expõe a sessão.
- **Faixa** (`FaixaVerComo.tsx`, no topo do `AppShell`, acima de tudo e em todas as telas): "Vendo como {nome} (somente leitura) · até HH:MM · Sair". Sair encerra no backend e volta para Administração › Usuários (mesmo se encerrar falhar: a aba deixa de mandar o cabeçalho e a sessão vence sozinha). O encerramento no backend tem limite de 5 s (`encerrarVerComo`): rede pendurada não prende o Sair nem o Sair da conta. Ao vencer com a tela aberta, sai sozinha; o aviso de quando o "ver como" terminou sozinho aparece uma vez na tela seguinte.
- **Ações travadas na tela:** "Nova Demanda" desabilitada com a dica (no `title` e, para o leitor de tela, no `aria-describedby`), card do Kanban sem arrastar, detalhe do card sem edição, comentário e anexo. Notificações (`NotificacoesMenu`): abrir uma só navega, sem marcá-la como lida, e "Marcar todas como lidas" fica escondido (sem aviso de erro nem contador piscando a cada clique). O resto das ações cai na recusa do cliente da API, com a mensagem de somente leitura. O alerta persistente da Legalização fecha sem gravar ("Ver depois" é local) e não prende o Admin.
- **Sem a pessoa, espera:** se o `/auth/me/` falhar em "ver como", o `useAuth` continua em `isLoading` (sem cair na sessão do Admin, que mostraria o menu dele com os dados da pessoa), o SWR tenta de novo, e a faixa usa a sessão desta aba enquanto isso, sem sumir. Com a busca falhando, a faixa avisa "Não foi possível abrir o Atlas como esta pessoa" e oferece "Tentar de novo" (`falhaAoAbrirVerComo`, `recarregarUsuario` no `useAuth`), ao lado do Sair. Vale o mesmo para uma resposta sem a marca de "ver como" (ou de outro Admin) com a aba em "ver como": a tela não é a da pessoa, então espera e avisa, em vez de mostrar o Admin com a faixa por cima.
- **Sair da conta** (`sairDaConta`, Topbar e barra inferior): em "ver como", encerra a sessão no backend (a trilha fica com o fim) e a tira da aba antes de deslogar; a sessão expirada (`encerrarSessao`) também a tira da aba. Quem entrar em seguida na mesma aba não herda o cabeçalho de outra pessoa.
- **Fora:** o download de evidência (`/api/media/evidencia-vigente`) é um link do navegador, sem o cabeçalho: baixa como o Admin, que vê todas.
- **Conferência** (banco local, Admin Q&G vendo como a coordenação de Niterói): faixa com o nome e a hora, topo com o nome e a foto dela, sem Administração no menu, só as demandas de Niterói, "Nova Demanda" desabilitada; 23 leituras com o cabeçalho e nenhuma escrita além de começar e sair; Sair volta a Usuários sem a faixa; sem erro no console.
- Testes: sessão na aba (vencida, estragada, sair com aviso); cliente da API (cabeçalho na leitura, escrita recusada sem sair, começar e sair sem o cabeçalho, sessão encerrada no backend); proxy (repassa só UUID); `useAuth` (pessoa simulada, espera sem mostrar o Admin, resposta de outro Admin não vale); faixa (nome, Sair, Sair com falha, aviso); botão em Usuários (só Admin Q&G, nunca para outro Admin Q&G nem sem cargo, começa e abre; travado enquanto abre); Nova Demanda, arrasto do card e detalhe do card travados; aba sem onde guardar a sessão; notificações sem marcar como lida em ver como; sair da conta em ver como (com e sem rede) e fora dele; `/auth/me/` que falha mantém a espera e a faixa avisa com "Tentar de novo"; faixa com a sessão da aba; sessão expirada limpa o ver como.

### 7.24 STC-796 — Renovação dos documentos de profissional sem depender da movimentação

✅ **Implementado e mergeado em `main` (PR #121).** Pedido do time de Legalização: o CNES (e os outros tipos rastreados por movimentação de profissional: Dosimetria, Registro CREMERJ e Registro COREN, `CODIGOS_MOVIMENTACAO_PROFISSIONAL`) também é renovado sem que ninguém entre ou saia da unidade. Antes, o detalhe do documento escondia "Registrar renovação" para esses tipos, e um documento vencido só se resolvia reportando a entrada de um profissional.

- `podeRegistrarRenovacao` (`DetalheDocumentoModal.tsx`) deixa de excluir esses tipos: o botão aparece nas mesmas condições dos outros documentos (não com processo em andamento ou protocolado, nem em Não aplicável ou Unidade em encerramento). "Reportar Movimentação" continua igual.
- A trava era só na tela: o backend já aceitava abrir o processo de renovação para esses tipos. O tratamento especial dele fica só na movimentação (a entrada atualiza o profissional do documento; a Dosimetria exige antecedência), e uma entrada com processo já aberto reaproveita o mesmo processo.
- **Conferência** (banco local, Admin Q&G): CNES vencido de Angra dos Reis com "Registrar renovação" e "Reportar Movimentação"; sem erro no console.
- Testes: CNES (regular e vencido), Dosimetria, CREMERJ e COREN com os dois botões; CNES em andamento e protocolado sem "Registrar renovação". Os dois testes que garantiam o comportamento antigo saíram.

### 7.25 STC-797 — Página rolando para uma área vazia em Acessos e Parâmetros de Gestão RH

✅ **Implementado e mergeado em `main` (PR #123).** Com a lista maior que a tela, a página inteira rolava para uma área branca abaixo do Atlas. Causa: elementos de posição absoluta dentro de um contêiner que rola, sem um ancestral posicionado; o navegador os põe na altura real deles, fora da rolagem, e a página cresce até lá.

- **Acessos** (`AcessosAdmin.tsx`, STC-746): o texto só para leitor de tela ", em destaque" (`sr-only`) das linhas fora da área visível.
- **Parâmetros de Gestão RH** (`ParametrosGestaoRHAdmin.tsx`): o `<select>` nativo escondido de cada Select do Radix (já existia antes).
- Os contêineres que rolam nessas duas telas passam a ser `relative`, prendendo esses elementos.
- **Conferência** (banco local, janela de 1440 × 420 e 390 × 600): altura rolável da página igual à da janela em Usuários, Acessos, Catálogo, Parâmetros, Gestão de Demandas, Matriz, Mapa, Biblioteca, Absenteísmo e Horas Extras. Antes: Acessos 471 e Parâmetros 688 numa janela de 420. Sem teste automatizado: o ambiente de teste não calcula layout.

### 7.26 STC-772 — Anexar o PDF do protocolo no modal de renovação (STC-768)

✅ **Implementado e mergeado em `main` (PR #124).** Frontend do comprovante de protocolo; o backend é a STC-771 (PR #128): `ComprovanteProtocolo`, separado da evidência, sem mudar status, validade nem evidência vigente.

- **Modal de renovação** (`ProcessoRenovacaoModal.tsx`, seção Protocolo): "Comprovante de protocolo (PDF)", com a lista dos já anexados (nome, data e hora, download) e o botão "Anexar comprovante" / "Anexar outro comprovante". O envio sai na hora, ao escolher o arquivo, sem esperar "Salvar protocolo": o protocolo é opcional e o comprovante não depende do status do processo. Mesmo `enviarArquivo` da evidência (direto ao R2, `src/lib/uploadDireto.ts`). Enquanto sobe, "Salvar protocolo", "Concluir renovação" e "Cancelar" ficam desabilitados. Erro do backend (arquivo que não é PDF, acima de 35 MB, processo concluído) vira toast. O título "Comprovante de protocolo (PDF)" não é `<Label>` (o controle é o botão, com nome próprio): entra no botão como descrição (`aria-describedby`).
- **Hook** `useEnviarComprovanteProtocolo` (`useProcessoRenovacao.ts`): invalida a lista de processos do documento, que traz os comprovantes de cada um. `useProcessosRenovacao` passa a devolver também `processos` (todos, não só o ativo).
- **Detalhe do documento** (`DetalheDocumentoModal.tsx`): aba "Protocolo" entre Evidências e Histórico, com os documentos de protocolo agrupados por renovação ("Renovação de dd/mm/aaaa · status · Protocolo nº"), atual e anteriores; renovação sem comprovante não aparece. A contagem da aba some enquanto a lista carrega ou se ela falhar ("0" diria que não há comprovante). Cada item com tamanho, quem anexou, quando e download, no mesmo componente da evidência (`ItemArquivo`, extraído de `ItemEvidencia`). Mesma chave SWR do modal de renovação: anexar lá já atualiza a aba.
- **Ordem dos deploys:** o backend de produção sobe por deploy manual, e o frontend pode chegar antes. Sem o campo `comprovantes_protocolo`, ler `.length` quebraria o detalhe de qualquer documento; `listarProcessosRenovacao`, `criarProcessoRenovacao` e `atualizarProcessoRenovacao` (`src/lib/legalizacao.ts`) completam o campo com lista vazia.
- **Histórico:** ação `comprovante_protocolo` com rótulo "Comprovante de protocolo" e o ícone de arquivo da evidência.
- **Abas no celular:** abaixo de `sm`, sem ícone e com menos espaço; as três abas cabem a partir de 360 px.
- Testes: anexar no modal (chamada, toast, lista com nome, data no fuso local e download), só PDF no seletor, arquivo inválido com o erro do backend, botões desabilitados durante o envio; aba Protocolo agrupada por renovação (com quem anexou e download), vazio, e o histórico; processo sem o campo vira lista vazia (`legalizacao.test.ts`). Os testes que achavam o input da evidência pelo primeiro `input[type=file]` passam a achar pelo rótulo ("Arquivo da evidência").
- **Conferência** (banco local, processo protocolado com card no Kanban, documento 58): anexar no modal, aba Protocolo e histórico, em 1400, 390 e 360 px.

### 7.27 STC-774 — Comentários do documento: aba no detalhe e botão na renovação (STC-769)

✅ **Implementado e mergeado em `main` (PR #125).** Decisão revista em 20/10/2026: os comentários são do documento, uma conversa única ao longo do tempo, com ou sem renovação e sem depender do card no Kanban. Ligados ao card (como a STC-773 fazia), ficavam de fora PGR, CRM, regras sem `gera_card_demanda` e renovação iniciada antes da regra. Backend: STC-804 (`documentos/{id}/comentarios/`).

- **Feed e painel por fonte** (`useComentarios.ts`, `ComentarioFeed.tsx`, `PainelComentarios.tsx`): o feed recebe uma `FonteComentarios` (chave SWR, listar, criar) em vez do `demandaId`. `fonteDaDemanda(id)` é o Kanban; `fonteDoDocumento(id)` (`useDocumentosLegalizacao.ts`) é a Legalização. `BotaoComentarios` e `PainelComentarios` saíram de `ConversaDoAlerta.tsx` (Gestão RH, STC-722), que passa a usá-los sem mudar texto nem comportamento. Outra fonte no mesmo painel começa com o campo de envio vazio.
- **Detalhe do documento:** aba "Comentários" entre Protocolo e Histórico, com o feed e o envio. A contagem vem da mesma lista (mesma chave SWR do feed), sem número enquanto carrega ou se falhar. Abaixo de `sm`, as quatro abas mostram só ícone e contagem (o nome fica para leitor de tela) e cabem a partir de 360 px.
- **Modal de renovação:** botão "Comentários" (com a contagem) no cabeçalho, em qualquer passo (inclusive antes de iniciar a renovação), abrindo a mesma conversa sobre o conteúdo do modal. Esc e "Voltar" devolvem ao modal e o foco ao botão; o conteúdo por baixo fica `inert` com o painel aberto.
- `LABEL_STATUS_PROCESSO` e `formatarDataDeDatetime` foram para `src/lib/legalizacaoRenovacao.ts` (antes em `ProcessoRenovacaoModal.tsx`).
- **Ordem dos deploys:** depende do backend da STC-804 em produção (sem ele, a aba mostra o erro de carregar e o envio falha com aviso). `normalizarProcesso` (`src/lib/legalizacao.ts`) continua completando `comprovantes_protocolo` e `card_kanban` quando o backend ainda não manda.
- Testes: aba com a contagem, a conversa e o envio num documento sem renovação; aba sem número enquanto carrega; documento sem comentários; botão do modal sem card no Kanban (abrir, comentar, voltar com foco) e no passo de iniciar, com Esc voltando sem fechar o modal. Gestão RH e Kanban sem mudança de comportamento (testes existentes passando).
- **Conferência** (banco local): documento 59 (Calibração · TESTER, sem card no Kanban) com comentário pela aba, em 1400 px e 360 × 640 (abas até 347 px, campo de envio visível).

### 7.28 STC-779 — Renovar selecionados e modal do lote de renovação (STC-777)

✅ **Implementado e mergeado em `main` (PR #126).** Frontend da renovação em lote; o backend é a STC-778 (PR #131, rotas em `lotes-renovacao/`): instâncias do mesmo tipo e da mesma clínica renovadas juntas, cada uma com o próprio processo, e um card só no Kanban.

- **Onde começa (opção 1, decidida em 20/10/2026):** no detalhe de uma instância de tipo com várias instâncias, botão "Renovar em lote" (junto de "Registrar renovação", quando não há renovação em curso). A Matriz não mudou.
- **Modal `LoteRenovacaoModal.tsx`:**
  - **Escolha das instâncias** (sem lote ainda): as instâncias do tipo na clínica (`listarDocumentosLegalizacao` com `unidade` e `tipo_documento`), a aberta já marcada; em renovação, não aplicável ou em encerramento ficam de fora. Data da solicitação; o responsável é quem inicia, como na renovação avulsa. "Iniciar lote com N itens" (pelo menos 2). Lista vazia diz que não há instâncias; falha ao listar oferece "Tentar novamente". Contam e vão no pedido só as marcadas que ainda podem entrar (a lista é relida, e uma instância pode entrar em renovação por outra pessoa durante a escolha).
  - **Lote** (mesmas seções do modal de renovação, `TituloSecao`/`CampoSomenteLeitura` exportados de `ProcessoRenovacaoModal.tsx`): **Itens** (status, certificado, "Retirar": seguir com renovação à parte ou sair sem renovação, este desligado quando o item já tem certificado), **Protocolo** (dados e "Anexar comprovante", uma vez para os itens abertos) e **Conclusão** (certificado como um PDF para todos ou um PDF por item, pela rota de evidência do documento; validade comum com ajuste por item; caixa por item para concluir só parte; "Concluir N itens" só com certificado e validade em todos os marcados, com o motivo quando não dá). Protocolo digitado e não salvo é salvo antes de concluir (mesmo cuidado do modal avulso); alterado sem número bloqueia a conclusão com o motivo.
  - Erro da API vira toast e o que foi preenchido continua (seleção, dados do protocolo, validades). O PDF por item que sobe e cuja releitura do lote falha conta como enviado (o lote é revalidado), sem aviso de erro de envio. O motivo de não poder concluir fica numa região `role="status"` sempre montada, para o leitor de tela anunciar a mudança.
- **Hooks** (`useLoteRenovacao.ts`): `useLoteRenovacao` e `useAcoesDoLote`; depois de cada operação, o lote no cache e as listas e detalhes de documento, processos e evidências vigentes são refeitos.
- **Detalhe da instância em lote:** "Acompanhar lote de renovação" no lugar de "Acompanhar Renovação" (o PATCH avulso de um processo de lote é recusado), com a nota de que a renovação faz parte de um lote.
- **Estado do modal:** o detalhe fecha o lote aberto ao trocar de documento (inclusive quando fecha por fora, como pelo "voltar" do navegador, que só tira o `?documento=`), e o modal do lote esquece o lote criado quando é fechado de qualquer jeito: a próxima abertura começa pela escolha.
- **Link `?lote=`** (card do lote no Kanban e aviso de lote concluído): a Matriz abre o modal do lote. O card do lote no Kanban já mostra itens e progresso no título e na descrição (backend), sem mudança no Kanban.
- **Celular:** nas linhas da conclusão, o nome do item fica numa linha só dele abaixo de `sm`, com a data e o PDF embaixo.
- **Ordem dos deploys:** depende do backend da STC-778 em produção; `normalizarProcesso` completa `lote` com `null` enquanto o backend não manda.
- Testes: escolha (lista, marcada, de fora, iniciar com os marcados, erro mantendo a seleção), protocolo e comprovante, PDF para todos, PDF por item, conclusão sem certificado (motivo e caixa por item), conclusão com validade comum e ajustada (erro mantendo o preenchido), retirar, item com certificado sem a opção de sair sem renovação, lote inexistente; no detalhe, "Renovar em lote" só para tipo de várias instâncias e "Acompanhar lote de renovação" quando a renovação é de lote; modal fechado por fora volta à escolha e troca de documento fecha o lote aberto.
- **Conferência** (banco local): lote iniciado pelo documento 100 (Calibração · Niterói, 5 instâncias), seções do lote e conclusão por PDF por item em 1400 px; `?lote=1` (concluído) e a conclusão do lote 2 em 360 px.

### 7.29 STC-830 — Instruções para instalar o Atlas no celular

✅ **Implementado e mergeado em `main` (PR #127).** No Android, o Chrome oferece a instalação do app (STC-786) sozinho; no iPhone, o Safari não oferece nada, e o caminho pelo Compartilhar não é conhecido (observação do Tech Lead, 20/10/2026). Decisão (21/10/2026): só as instruções, num item fixo do menu, sem aviso automático, detecção de aparelho nem backend: o Safari não sabe se o app já está instalado (nem se foi desinstalado).

- **Item "Instalar o Atlas no celular"** no menu do nome (`Topbar.tsx`) e no "Mais" da barra inferior (`BarraInferior.tsx`, antes de Recarregar e Sair). Abre `InstalarAppDialog.tsx`, com o ícone do botão ao lado de cada passo. Ao fechar, o foco volta ao botão do menu que abriu a janela (o item clicado já não existe).
- **Passos pelo navegador em uso** (`identificarNavegador`, pelo user agent): Safari e Chrome no iPhone e iPad, Chrome, Samsung Internet, Edge e Firefox no Android. O iPad com iPadOS se apresenta como Mac e é reconhecido pelo toque. No celular, a janela mostra só o navegador identificado; no computador (quem quer instalar no celular) e em navegador sem instrução própria, os dois mais comuns (Safari no iPhone e Chrome no Android), este último com a orientação geral ("Instalar" ou "Adicionar à tela inicial" no menu). Os demais ficam em "Usa outro navegador?", que fecha de novo a cada abertura, com a orientação geral no fim: a identificação pode errar, e a pessoa nunca fica sem o caminho dela.
- **App instalado:** o item some (`useAppInstalado`: `display-mode: standalone`, ou `navigator.standalone` no Safari do iPhone).
- Testes: identificação de cada navegador (incluindo iPad como Mac e Opera sem instrução própria), só o navegador em uso no celular com os outros em "Usa outro navegador?", os dois mais comuns no computador e com a orientação geral, a mesma janela pelos dois menus, foco de volta ao botão do menu ao fechar pelo X, item escondido nos dois menus no app instalado (pela media query e por `navigator.standalone`); listas do "Mais" em `BarraInferior.test.tsx` com o item novo.
- **Conferência** (banco local): menu e janela em 390 px (Samsung Internet e Safari do iPhone simulados, com e sem "Usa outro navegador?") e 1440 px; fechada por Esc, X e clique fora, a página segue clicável e o foco volta ao botão do menu.

### 7.30 STC-834 — Status livre com justificativa no "Editar" do documento (STC-832)

✅ **Implementado e mergeado em `main` (PR #129).** Frontend da STC-833 (backend). Pedido da apresentação do Gestão RH de 21/10/2026: corrigir o status do documento sem a sequência fixa, com registro de quem mudou e por quê.

- **"Editar" do detalhe** (`EditarDocumentoSection.tsx`): os cinco status normais vão para qualquer um deles. Ao mudar o status, aparece o campo **Justificativa** (obrigatório, até 2000 caracteres, enviado aparado em `justificativa_status`); sem mudança de status, o campo some e nada é enviado. A obrigatoriedade e o limite de tamanho só valem com o status mudado (achado no code review: um texto longo guardado depois de voltar o status travaria o Salvar sem mensagem visível). Não aplicável, Unidade em encerramento e "Reverter para aplicável" continuam nos botões próprios.
- **Mesmas regras do backend, conferidas antes de enviar:** Regular com validade vencida ("atualize a validade"); com renovação aberta, Regular sem validade ("Informe a nova validade"); renovação de lote não vai para Regular pela edição (mensagem no campo Status). As recusas do backend em status, validade, justificativa e identificador caem no próprio campo (`separarErrosPorCampo`), sem fechar a edição; o resto vai para o aviso.
- **Renovação aberta + Regular:** confirmação antes de enviar ("Ela será concluída junto, e o card no Kanban vai para Concluído"); cancelar não envia nada. A renovação sai da lista de processos do documento (achado no code review): enquanto ela carrega, o Salvar espera; se falhou, ir para Regular confirma assim mesmo, com o texto "Não foi possível conferir se este documento tem uma renovação em andamento" (`conferenciaDaRenovacao`). A resposta com `renovacao_concluida_junto` muda o aviso de sucesso e revalida os processos do documento e o Kanban (`useAtualizarDocumentoLegalizacao`). `chaveProcessosDoDocumento` passou para `useDocumentosLegalizacao.ts`.
- **Renovação aberta junto** (falha achada no teste manual, corrigida no backend da STC-833): Em andamento ou Protocolado sem renovação aberta passa a abrir o processo no mesmo status. A resposta com `renovacao_aberta_junto` muda o aviso de sucesso ("acompanhe em Acompanhar Renovação") e revalida os processos do documento e o Kanban, para o protocolo e o comprovante serem registrados ali.
- **Histórico:** a justificativa aparece abaixo da linha da mudança.
- **Acessibilidade dos erros** (achado no code review): as mensagens de Status, Validade, Justificativa e identificador têm `id` e `role="alert"` e são ligadas aos campos por `aria-describedby` (a Justificativa aponta para a dica e para o erro); Status e Validade com `aria-invalid`.
- **Altura do modal** (pedido na conferência): a aba aberta decidia a altura do detalhe, e o Histórico longo crescia o modal até o limite de 88vh, com espaço em branco embaixo dos botões; trocar de aba mudava o tamanho. De sm para cima, as abas ficam por cima da célula do grid (`absolute inset-0`): a altura passa a ser a da coluna de metadados, igual em todas as abas, e cada aba rola por dentro. No celular (colunas empilhadas), nada muda. Altura mínima da área das abas de `min(440px, 60vh)` (achado no code review), para a aba Comentários não ficar apertada num documento enxuto sem os botões de ação, sem cortar as abas numa tela baixa. Conferido em 1440 px (Evidências e Histórico com a mesma altura, Histórico de 21 registros rolando; documento em Não aplicável com a aba Comentários folgada), 1280×600 (as duas colunas rolando, nada cortado) e 390 px.
- **Compatibilidade:** `renovacao_concluida_junto` é opcional no tipo, porque este frontend é publicado antes do backend da STC-833 (o backend antigo ignora `justificativa_status`).
- Testes: justificativa só com mudança de status e obrigatória; os cinco status; edição sem mudança não envia justificativa; Regular com validade vencida; confirmação com renovação aberta (cancelar e confirmar, com o aviso de concluída junto); Regular sem validade com renovação aberta; renovação de lote; recusa do backend na validade no campo; justificativa no histórico; Protocolado sem renovação aberta avisando a abertura e buscando os processos de novo; Salvar desabilitado enquanto a lista de processos carrega; confirmação quando a lista falhou; erros anunciados e ligados aos campos; texto longo guardado depois de voltar o status não trava o Salvar. Teste de salvar ajustado para a justificativa e o de erro geral para `non_field_errors`.

### 7.31 STC-854 — "Editar anexo" e "Desativar documento" no detalhe do documento (STC-852)

✅ **Implementado e mergeado em `main` (PR #131).** Publicar junto com o backend (STC-853, PR #134, migrations 0020 e 0021). Frontend da STC-853 (backend, PR #134, mergeado): troca do PDF anexado errado sem renovação, e desativação no lugar da exclusão (nada é apagado do banco).

- **Editar anexo** (`EditarAnexoDialog.tsx`): botão na aba Evidências, para quem escreve no documento pelo perfil (Admin da rede, Setor de Legalização, Coordenação da própria unidade) e só com PDF vigente. Pede o PDF novo e a justificativa (obrigatórios, conferidos antes de enviar); envia com `substituir: true` e `justificativa_substituicao` (`enviarEvidenciaLegalizacao(..., troca)`), nos dois caminhos de envio: `enviarArquivo` (`uploadDireto.ts`) ganhou campos extras, no FormData do multipart e na confirmação do envio direto. Depois da troca, detalhe, evidências, histórico e Biblioteca são revalidados.
- **Desativar documento** (`DesativarDocumentoDialog.tsx`, no lugar do "Excluir documento"): só para o Admin da rede do documento, com justificativa obrigatória; o texto explica que o documento sai das telas e que nada é apagado. `desativarDocumentoLegalizacao` (`POST documentos/{id}/desativar/`) e `useDesativarDocumentoLegalizacao` (404 = já desativado por outra pessoa) substituem a exclusão; recusa do backend (ex.: item em lote aberto) avisa e mantém o diálogo aberto. O diálogo limpa a justificativa a cada abertura (análise de falhas: depois de uma desativação bem-sucedida, o motivo ficava no campo do próximo documento).
- **Histórico:** a troca aparece como "PDF da evidência", de um arquivo para o outro, com a justificativa.
- Testes: Desativar só para Admin da rede (Setor de Legalização, Coordenação e Admin de outra rede não veem; ninguém vê mais o Excluir), justificativa obrigatória e cancelar sem enviar, confirmação com a justificativa aparada fechando o detalhe, recusa do backend mantendo o diálogo; Editar anexo para quem escreve e só com PDF vigente, PDF e justificativa obrigatórios, envio com a justificativa e aviso, troca no histórico com a justificativa. Os blocos de Protocolo, Comentários e Lote, que estavam dentro do describe da exclusão, passaram para o da desativação. `DetalheDocumentoModal.test.tsx`: 103 passed (com o da justificativa vazia no próximo documento); suíte: 1276 passed.

### 7.32 STC-863 — Unidades adicionais no cadastro de usuário e nas telas (STC-861)

🔄 **Em andamento.** Frontend da STC-862 (backend): o usuário tem, além da unidade principal, unidades adicionais com o mesmo acesso. Caso de origem: Niterói com dois CNPJs, Niterói (BRH) e Niterói (Barcelos), com a mesma coordenadora.

- **Ponto único:** `unidadesDoUsuario(usuario)` (`lib/redes.ts`) junta a principal e as `unidades_adicionais_ids` (que só vêm no usuário da Administração, do login e de `/auth/me/`). Cada tela calcula a partir do `user` do `useAuth`.
- **Administração de usuários:** abaixo da unidade, "Unidades adicionais" (`SeletorUnidadesAdicionais`, Popover com caixas de marcar), só com unidade principal e entre as unidades da mesma rede, sem a principal; cada marcação grava na hora. Tirar a principal ou trocar o cargo para o de outra rede tira as adicionais na mesma gravação, e a adicional promovida a principal sai delas (senão o backend recusa a combinação). Adicional já marcada que saiu da lista (unidade desativada) continua aparecendo, para poder ser desmarcada. O seletor fica travado enquanto a gravação não volta, porque cada marcação manda a lista inteira.
- **Legalização:** Matriz, Mapa, Biblioteca, cadastro de documento e o "Editar anexo" do detalhe usam as unidades do usuário. Com uma unidade, a Matriz continua travada nela; com mais de uma, o filtro oferece as dele e "Todas as minhas unidades" (`unidadeForcadaDoCoordenador`).
- **Gestão RH:** os Painéis de Absenteísmo, Horas Extras e Férias mostram o filtro de unidade também para a coordenação com mais de uma unidade, só com as dela (`filtroDeUnidadeDosPaineis`); com uma, sem filtro, como antes.
- **Formulários de nova demanda, de cadastro de documento (um e em lote) e de nova versão de regra:** com uma unidade, ela vem preenchida como antes; com mais de uma, nada vem preenchido e a pessoa escolhe entre as suas, para não abrir na unidade errada sem perceber.
- **Kanban:** nova demanda oferece as unidades do usuário; o candidato a responsável inclui quem tem a unidade da demanda como adicional. O filtro de unidade do board continua com as unidades da rede (a API já devolve só as do usuário).
- O título do mês a mês do absenteísmo passou a dizer que considera quem trabalhou em cada mês, inclusive desligados depois (STC-859).

### 7.33 STC-835 — Dica "Data em que o documento vence." no campo Validade

🔄 **Em andamento.** Investigação em produção de 21/10/2026 (STC-832): um PGR foi cadastrado com a data de emissão no campo Validade, virou Vencido e gerou uma renovação órfã. Embaixo de todo campo onde a validade é digitada, o texto `DICA_VALIDADE` (`lib/legalizacao.ts`), ligado ao campo por `aria-describedby`: cadastro de documento, cadastro em lote (em cada documento), edição do documento (junto com a mensagem de erro, quando houver), "Nova validade" da renovação e "Nova validade (para todos)" do lote de renovação. As datas por item do lote seguem sem dica: são exceções da validade comum, que já a mostra.

### 7.34 STC-866 — Dica no Mapa de Conformidade com os documentos cadastrados e os que faltam (STC-864)

✅ **Concluído.** Pedido da Nathalya (apresentação do Gestão RH, 21/10/2026): os coordenadores verem, por unidade e categoria, quais documentos existem no catálogo e quais já foram cadastrados. Regra do Setor de Legalização (23/10/2026): na rede própria, todo tipo do catálogo se aplica a todas as unidades; a exceção é o documento marcado Não aplicável.

- **Dica da célula** (`MatrizMapaGrid`, Tooltip ao passar o mouse ou focar): unidade e categoria, "N de M cadastrados" (M sem os Não aplicável; singular quando M = 1) com o percentual à direita (`percentualCadastrado`, sem percentual quando nada se aplica) e uma linha por tipo ativo do catálogo na categoria, marcada só com ícone do lucide (X falta cadastrar, Check cadastrado, Minus não se aplica; o rótulo vai para o leitor de tela), os que faltam primeiro. Tipo com vários documentos (instâncias) numa linha, com a quantidade. Documento cadastrado vale mais que um Não aplicável do mesmo tipo.
- **Cálculo** (`indiceDoChecklist` e `checklistDaCelula` em `lib/legalizacaoMapa.ts`): dos documentos que o Mapa já carrega (só os ativos) e do catálogo (`useTiposDocumento`); sem rota nova. Sem o catálogo carregado, sem dica.
- O nome acessível da célula ganha o "N de M cadastrados"; a célula sem documento fica focável só quando há dica, para abrir pelo teclado. O clique continua abrindo a lista filtrada. No celular não há dica (sem passar o mouse); tocar na célula abre a lista. A dica no toque fica para o layout de celular do Mapa. A cor da célula não muda com a dica: continua avaliando só o que foi cadastrado, então célula "Em dia" com tipos faltando é esperado (decisão de 23/10/2026). Categoria com todos os tipos Não aplicável mostra "Nenhum se aplica a esta unidade".
- **Unidades que não são clínicas** (Sede, Campanhas e afins) também mostram a dica, com os tipos do catálogo como faltando: decisão de 23/10/2026, quem administra marca como Não aplicável o que não vale para a unidade, sem regra no sistema.

### 7.35 STC-851 — Service worker e ativação das notificações no celular (STC-843)

✅ **Implementado e mergeado em `main` (PR #142).** Frontend do push. O backend inscreve os navegadores e envia os avisos que pedem ação (STC-847), fora do horário silencioso das 20h às 7h, com resumo às 7h (STC-874).

- **Service worker** (`public/sw.js`, escopo `/`): só push. Mostra a notificação (título, texto, ícone do Atlas) e, ao tocar, foca uma janela do Atlas aberta e a leva ao link, ou abre uma nova. Só aceita caminhos do próprio Atlas: um link de outro endereço vira a página inicial. A notificação usa o link como `tag`: a nova da mesma demanda substitui a anterior (com `renotify`, ainda avisa). Não tem handler de `fetch`, então não guarda páginas nem dados em cache. A CSP já permite o service worker do próprio Atlas (`script-src 'self'`, sem `strict-dynamic`).
- **`src/lib/pushNotificacoes.ts`:** `estadoDoPush` (iPhone fora do app instalado, sem suporte, bloqueado, servidor sem chave, ativado ou desativado), `ativarPush` (permissão num clique, registro do service worker, inscrição com a chave pública de `GET /plataforma/push/chave-publica/` e envio a `POST /plataforma/push/inscricoes/`), `desativarPush` e `cancelarPushAoSair`.
- **Janela "Notificações no celular"** (`NotificacoesCelularDialog.tsx`), pelo item no "Mais" da barra do celular, ao lado de "Instalar o Atlas no celular". Explica o que chega, o horário silencioso e que o confidencial chega sem detalhes, e mostra o estado do aparelho com "Ativar notificações" ou "Desativar". iPhone e iPad fora do app instalado: explica que precisa instalar e leva às instruções de instalação (STC-830). Bloqueado: explica como liberar nas configurações. O estado é lido a cada abertura.
- **Sair** (`sairDaConta`): cancela a inscrição do aparelho antes do `signOut`, depois de sair do "ver como" (o cancelamento vai como o dono do aparelho). Num celular compartilhado, quem entra depois não recebe os avisos de quem saiu. Nunca trava o logout: sem rede ou em até 3 segundos, segue (o navegador ainda cancela a inscrição).
- **Achados da análise de falhas:**
  - Se o envio da inscrição ao backend falha (sem rede, ou no "ver como", que só lê), a inscrição do navegador é desfeita: senão o aparelho aparecia como ativado sem receber nada. No "ver como", a janela explica que não dá para ativar nem desativar, sem o botão.
  - **Sincronização ao abrir** (`sincronizarPush`, chamada pelo `AppShell` uma vez por usuário logado): o aparelho que já tem notificações ativadas reenvia a inscrição, e o backend a passa para quem está logado. Cobre a sessão que expira sem o "Sair": se outra pessoa entra no mesmo celular, os avisos de quem saiu param de chegar. Sem permissão, sem inscrição ou no "ver como", não faz nada.
  - Inscrição feita com outra chave (as chaves VAPID trocadas no servidor) é refeita com a atual, na ativação e na sincronização.
- **Achados do code review:**
  - Sem resposta do Atlas ao verificar o aparelho (sem rede), a janela mostra um erro próprio com "Tentar de novo", em vez de dizer que o navegador não suporta.
  - No "Sair", a inscrição é desfeita primeiro no navegador e só depois o backend é avisado. Se o aviso não chegar, o próximo envio para ela volta 410 e o backend a apaga (STC-847); e quem abrir o Atlas logado no aparelho depois recebe a inscrição pela sincronização.

### 7.36 STC-877 — Página Novidades, ponto no menu e janela dos destaques (STC-875)

✅ **Implementado e mergeado em `main` (PR #143).** O que mudou no Atlas, por data, para quem usa. O "como usar" fica nos artigos da Ajuda (STC-878); a novidade aponta para eles em "Ver como usar".

- **Conteúdo em `conteudo/novidades/`**, um arquivo Markdown por entrada (formato em `conteudo/novidades/LEIAME.md`). O nome do arquivo é o identificador "AAAA-MM-DD-NN-assunto" (STC-876), que dá a ordem. Cabeçalho: `titulo` e `resumo` (obrigatórios), `modulos` (vazio: todos), `admin`, `destaque`, `imagem` (em `public/novidades/`) e `ajuda`.
- **Leitura no servidor** (`src/lib/conteudoNovidades.ts`, com `gray-matter`): o layout das páginas logadas lê as entradas e passa ao navegador só o cabeçalho (`NovidadesProvider`); a página `/novidades` monta o texto com o `react-markdown` no servidor (sem HTML do conteúdo). As duas bibliotecas não vão para o navegador. Arquivo inválido fica de fora e vai para o log, sem derrubar o Atlas; um teste confere todos os arquivos da pasta. Em produção, lidas uma vez por processo. O `next.config` leva a pasta no pacote publicado (`outputFileTracingIncludes`).
- **Regras** (`src/lib/novidades.ts`, `useNovidades`): cada pessoa vê as entradas dos módulos que acessa (a mesma regra do menu) e, as de Administração, só quem administra. O ponto e a janela usam `ultima_novidade_vista` de `/auth/me/`: até ela e a lista de módulos chegarem, nada aparece nem é marcado. Com os módulos a caminho, só as gerais contariam, e marcar uma delas deixaria para trás um destaque de módulo publicado antes (achado da análise de falhas).
- **Item "Novidades"** na base da barra lateral (para todos, acima da Administração) e no "Mais" do celular, com um ponto quando há novidade não vista. Abrir a página envia a mais nova visível como vista.
- **Janela de destaque** (`JanelaDeDestaque`, no `AppShell`): só para entrada marcada como destaque e não vista, a mais nova, uma de cada vez. "Agora não" marca como vista; "Ver novidade" leva à entrada na página. Não abre na própria página nem no "ver como" (que também não marca nada).
- **Página no formato do changelog do Linear** (pedido do Felipe, comparando com linear.app/changelog): linha do tempo, com a data e o ponto (âmbar nos destaques) numa coluna à esquerda e o conteúdo numa coluna larga (no celular, a data em cima do título), sem caixas; título grande, resumo em 16 px e texto em 15 px. Abas por módulo (só os da pessoa com novidade, quando mais de um) e busca no título, no resumo e no texto, sem acento e sem diferença de maiúscula.
- **Página própria de cada novidade** (`/novidades/<identificador>`, `PaginaDaNovidade`), como no Linear: o título na lista leva a ela e o "Ver novidade" da janela de destaque abre nela. Abrir marca só aquela como vista (se houver mais novas, o ponto continua). De um módulo que a pessoa não acessa, avisa que não está disponível.
- **Página de cada novidade no formato do Linear** (linear.app/changelog/<entrada>):
  - vários recursos numa novidade: seções `##`/`###`, com link próprio para cada uma só na página da novidade (ícone ao passar o mouse, `#<id>--<seção>`; na lista, não, porque lá se entra primeiro na novidade) e, se quiser, sua imagem ou animação no texto (`![](...)`, exibida como a mídia da entrada, sem o parágrafo em volta) (`TextoEmMarkdown`, em `src/components/conteudo/`, usado também pela Ajuda, 7.37);
  - links no texto para telas do Atlas navegam dentro dele; botão "Abrir no Atlas" com o campo `abrir` do cabeçalho (só caminhos do próprio Atlas);
  - "Compartilhar" ao lado da data: no celular, a folha de compartilhamento do sistema; no computador, copia o link;
  - etiquetas do módulo (e "Administração") ao lado da data;
  - "Melhorias" e "Correções" com a área em negrito (padrão no LEIAME);
  - "Novidade anterior" e "Próxima" no fim da página, entre as que a pessoa vê;
  - título da aba: "<título> · Novidades · Atlas" (e "Novidades · Atlas" na lista).
- **Imagens e animações** em `public/novidades/`: print, ou o recurso em uso numa animação curta (WebP animado, de preferência), gravada fora do Atlas com dados fictícios. Meta de até 500 KB; o teste do conteúdo falha acima de 1 MB.
- **Diálogos que abrem sozinhos não se sobrepõem:** a detecção de "outro diálogo aberto" do alerta persistente da Legalização virou o hook `useOutroDialogoAberto`, usado também pela janela de destaque: uma espera a outra fechar.

### 7.37 STC-878 — Ajuda: artigos por módulo e botão (?) nas telas (STC-875)

✅ **Implementado e mergeado em `main` (PR #144).** O "como usar" do Atlas, um artigo por tarefa, no formato do linear.app/docs. As Novidades (7.36) apontam para cá em "Ver como usar".

- **Conteúdo em `conteudo/ajuda/`**, um arquivo Markdown por artigo (formato em `conteudo/ajuda/LEIAME.md`). O nome do arquivo é o endereço (`/ajuda/<assunto>`). Cabeçalho: `titulo` e `resumo` (obrigatórios), `modulo` (ausente: geral), `admin`, `telas` (onde o botão (?) abre o artigo), `ordem` e `popular`. Imagens em `public/ajuda/`, com as regras das Novidades; uma animação das Novidades pode ser citada sem copiar o arquivo.
- **Leitura no servidor** (`src/lib/conteudoAjuda.ts`), com o que é comum às Novidades em `src/lib/arquivosDeConteudo.ts` (ler a pasta, ignorar o LEIAME e os inválidos com log, caminhos só do Atlas). O layout passa ao navegador só o cabeçalho dos artigos (`AjudaProvider`).
- **Regras** (`src/lib/ajuda.ts`): cada pessoa vê os gerais, os dos módulos que acessa e, os de Administração, só quem administra (a regra das Novidades). Grupos: "Primeiros passos", um por módulo na ordem do menu e "Administração". Na tela aberta vale o artigo da tela mais específica (`/modulos/legalizacao/mapa` ganha de `/modulos/legalizacao`).
- **Página `/ajuda`** (`ListaDaAjuda`), como a home do Linear Docs: título "Ajuda do Atlas", busca (sem acento, no título, no resumo e no texto), "Mais usados" (artigos com `popular: true`; some na busca e quando teria todos os artigos, para não repetir a página) e os artigos por grupo, em cards com o ícone do módulo em cima, 4 por linha no computador. Sem o menu de categorias do Linear: o Atlas já tem a barra lateral.
- **Página do artigo** (`/ajuda/<assunto>`, `PaginaDoArtigo`): trilha "Ajuda › módulo", título, resumo, "Compartilhar", seções com link próprio, "Abrir no Atlas" (a primeira tela do artigo) e "Anterior"/"Próximo" do mesmo grupo. De um módulo que a pessoa não acessa, avisa que não está disponível.
- **Passos numerados:** lista numerada no Markdown vira passos com o número em destaque, nas Novidades e na Ajuda. Diferença do Linear (texto corrido), pensando em quem não é da área técnica.
- **Botão (?) na Topbar** (`BotaoDeAjuda`), ao lado do sino, em todas as telas: com artigo, abre o artigo inteiro num painel lateral (`PainelDeAjuda`; no celular, sobe de baixo), com "Abrir em página própria" e "Ver tudo na Ajuda"; com mais de um, primeiro a lista. Tela sem artigo: leva à Ajuda, no grupo do módulo (`#grupo-<módulo>`) quando ele tem artigo. Trocar de tela fecha o painel.
- **Texto do painel montado no servidor:** a função de servidor `textoDoArtigo` devolve o artigo já montado, só quando aberto (uma vez por artigo), sem levar o leitor de Markdown para o navegador. Falha ao carregar: aviso e "Tentar de novo".
- **Item "Ajuda"** na base da barra lateral, abaixo de "Novidades", e no "Mais" do celular. Título "Ajuda" na Topbar.
- **Peças compartilhadas com as Novidades** (`src/components/conteudo/`): `TextoEmMarkdown`, `MidiaDoConteudo` e `FalhaNosModulos`; `compartilhar` em `src/lib/compartilhar.ts`. Painel lateral novo em `src/components/ui/sheet.tsx`.
- **Primeiros artigos:** "Como abrir uma demanda" (com print do formulário, dados fictícios) e "Como ler o Mapa de Conformidade" (com a animação da novidade do Mapa). Os demais, na STC-879.
- **Testes:** grupos, filtro por módulo e Admin, artigo da tela mais específica, botão (?) abrindo o artigo e caindo na Ajuda sem artigo, painel com lista, falha e carga única, página do artigo, leitura do conteúdo, imagens citadas com texto alternativo, tamanho e todo "Ver como usar" das Novidades levando a um artigo que existe.

### 7.38 STC-879 — Primeiros conteúdos da Ajuda e das Novidades (STC-875)

🔄 **Em andamento.** 27 artigos da Ajuda (Primeiros passos, Gestão de Demandas, Legalização e Gestão RH) e o "Ver como usar" das novidades já publicadas.

- **Artigos novos** em `conteudo/ajuda/`: "Como ler o Painel de Absenteísmo", "Como tratar um card de absenteísmo crítico", "Desligados no Painel de Absenteísmo" (os três no botão (?) do Painel) e "Como instalar o Atlas no celular" (geral, em "Primeiros passos").
- **Legalização completa na Ajuda:** "Como usar a lista de documentos", "O detalhe de um documento", "Como renovar um documento" (um por vez e em lote), "O aviso de documentos pendentes", "Como usar a Biblioteca de Documentos", "Como cadastrar um tipo de documento" e "Como cadastrar um documento" (estes dois no (?) do Catálogo de Legalização, com o cadastro em lote animado), "Como reportar a movimentação de um profissional" (animação preenchida e nunca confirmada: a saída marca os documentos como vencidos) e "Como a Legalização avisa" (alerta, e-mail diário montado com dados fictícios, sino, celular e card no quadro), com animações gravadas no banco local (renovação, cadastros; os exemplos cadastrados são desativados depois, nada é apagado) e prints anonimizados (`ferramentas/animacoes/anonimizar.mjs` troca os nomes completos de usuários e profissionais do banco local por fictícios; dados de teste do banco local corrigidos só no print).
- **Gestão de Demandas completa na Ajuda:** "Como acompanhar o quadro", "Como mudar uma demanda de coluna" (a matriz de passagens e quem pode cada uma), "Responsáveis e aprovador", "O detalhe de uma demanda", "Os cards que o Atlas cria sozinho" (renovação da Legalização e absenteísmo crítico, travados no quadro) e "Como a Gestão de Demandas avisa" (quem recebe cada notificação, sem e-mail), além do "Como abrir uma demanda" já existente, mais detalhado. Exemplos gravados no banco local (a demanda de exemplo é concluída, nada é apagado); as notificações de exemplo do sino são criadas direto no banco, sem push, e marcadas como lidas depois.
- **Gestão RH completa na Ajuda:** "O detalhe de um colaborador", "Como ler o Painel de Horas Extras" (no (?) de Horas Extras) e "Parâmetros de Gestão RH" (`admin`, no (?) dos Parâmetros), e a seção "Os avisos" no card de absenteísmo crítico (sino e e-mail diário). Nas gravações do Gestão RH, nome e matrícula dos colaboradores são trocados na resposta da API (`route` do Playwright), porque os rótulos do gráfico cortam o nome. Férias fica de fora enquanto `FERIAS_ATIVA` for `false`.
- **Primeiros passos:** "Como entrar no Atlas", "Conhecendo o Atlas" (menu, topo, (?), Novidades e celular) e "As notificações do Atlas" (o sino de todos os módulos, os dois e-mails diários e o celular), antes do "Como instalar o Atlas no celular".
- **"Ver como usar"** nas novidades do Mapa e das Horas perdidas, apontando para os artigos (o teste do conteúdo confere que todo "Ver como usar" leva a um artigo que existe).
- **Página da Ajuda mais perto do Linear Docs:** cada artigo pode escolher o ícone do card (`icone`, lista curta em `src/components/ajuda/iconesDaAjuda.ts`; sem ele, o do módulo), o resumo do card vai até 3 linhas (os resumos têm até 72 caracteres, para caber inteiros no card estreito), a faixa do ícone é mais alta (`sm:h-28`) e "Mais usados" mostra no máximo 4 artigos, uma linha. O ícone só vale se for da própria lista (`Object.hasOwn`), também no teste.
- **Telas do (?) passam a valer só para a tela listada** (`src/lib/ajuda.ts`): `/modulos/gestao-rh` não vale para `/modulos/gestao-rh/horas-extras`. Com `/*` no fim, vale para as telas de baixo; a exata ganha da com `/*`.
- **Imagens com dados fictícios:** o banco local tem nomes reais do VR. Nos prints da lista, nome, iniciais e matrícula de cada linha viram fictícios; no card do Kanban e no alerta, o nome do colaborador e o da responsável também. O formulário de tratamento é só aberto, nunca enviado. Roteiros locais em `ferramentas/animacoes/` (fora do repositório).
- **Novidade "Notificações no celular"** (destaque) no repositório: abre para todos depois do deploy, então as chaves VAPID precisam estar em produção antes do merge ou junto com ele. O artigo próprio ("como ativar") fica para depois do teste num celular; o que chega no celular já está nos artigos de avisos.

### 7.39 STC-884 — Filtro de unidade do quadro na rede certa para quem só vê um tipo de gestão

✅ **Implementado e mergeado em `main` (PR #146).** Relato de 27/10/2026: uma Admin Operações Especiais via, no filtro de Unidade da Gestão de Demandas, as clínicas da rede padrão em vez das aeroclínicas. As demandas estavam certas (o backend filtra pela rede); o erro era só na lista do filtro. Quem enxerga um único tipo de gestão não tem abas, e o `tipo_gestao` da URL fica vazio de propósito (`KanbanBoard.tsx`); sem tipo ativo, o filtro pedia as unidades da rede padrão. O Admin Operações Especiais só enxerga o tipo OPEX.

- **`tipoGestaoAtivo`** (`src/lib/kanban.ts`): o tipo da URL; sem ele e com um tipo só visível, esse tipo. Usado no `KanbanFiltros` (rede das unidades, e Unidade ou Área conforme o tipo) e como tipo inicial do Nova Demanda (`tipoGestaoInicial` no `KanbanBoard`). A regra de não mostrar abas com um tipo só e a URL continuam iguais.
- **Também corrigido:** quem só enxerga o tipo Operacional passa a ver o filtro de Área, não o de Unidade; o Nova Demanda abre com o único tipo já escolhido e as unidades da rede dele.
- **Testes:** `tipoGestaoAtivo` (`src/lib/kanban.test.ts`); filtro com só OPEX traz as unidades de OPEX e com só Operacional mostra Área (`KanbanFiltros.test.tsx`); Nova Demanda abre com OPEX (`KanbanBoard.test.tsx`). Os três falham sem a correção.
- **Unidade da URL fora da rede do tipo ativo sai do filtro** (achado da análise de falhas): um endereço salvo durante o bug (com uma clínica da rede padrão para quem só vê OPEX) deixava o Select em branco e o quadro vazio. O `KanbanFiltros` limpa a unidade quando ela não está na lista da rede do tipo ativo, como o `KanbanBoard` faz com o `tipo_gestao` inválido. Só depois de saber o tipo ativo e com a lista da rede dele carregada, sem erro e fora do Operacional: durante o carregamento a lista é outra, e uma unidade válida pareceria fora dela. Testes: sai do filtro; a da rede certa fica; com erro ao carregar ou com vários tipos sem aba escolhida, não mexe.
- **Nova Demanda aberto antes de os tipos carregarem** fica sem tipo inicial: o formulário só aplica o tipo na abertura (proteção da STC-538, que não muda), e o botão não espera os tipos. É a janela de uma fração de segundo; a pessoa escolhe à mão, como sempre foi antes da STC-884.
- **Quem só vê o tipo Operacional** passa a seguir a regra dele também no filtro de Responsável (só Admins da rede padrão), como quem tem a aba Operacional. Antes listava todos, pelo mesmo bug.
- **Conferido no localhost** como o Admin Operações Especiais local: o filtro lista só as aeroclínicas e o Nova Demanda abre com OPEX.

### 7.40 STC-887 — Tipos de gestão no formulário de permissão individual do Kanban (STC-885)

🔄 **Em andamento.** Parte de frontend da permissão individual com tipos de gestão (backend: STC-886). Caso de origem: uma pessoa de perfil Setor precisa abrir e acompanhar demandas de Unidades e OPEX, sem o Operacional.

- **Formulário** (`FormNovaPermissao`): com o recurso Kanban (`RECURSO_KANBAN`), aparece "Tipos de gestão", com um checkbox por tipo das redes de quem concede (`useTiposGestao`, a mesma regra do backend) e o texto: os tipos marcados viram abas e restringem as demandas; com Editar, também liberam abrir demanda; sem nenhum marcado, a permissão vale para todos os tipos e não acrescenta abas. Envia `tipos_gestao` só no Kanban (lista vazia sem marcados).
- **Tabela de permissões** (`PermissoesAdmin`): os tipos aparecem na célula de Escopo, numa segunda linha ("Tipos: Unidades, OPEX"), sem coluna nova (a ordenação continua a mesma). Tipo de outra rede, que não vem em `tipos-gestao` para quem administra só uma, aparece como "outro tipo". Renovar e reativar trazem os tipos já marcados.
- **Testes** (`PermissoesAdmin.test.tsx`): envia os tipos marcados; sem marcados, lista vazia; a tabela mostra os tipos e a renovação vem com eles marcados. Os três falham sem a mudança.
- **Ordem de publicação (achado da análise de falhas):** o backend sem a STC-886 ignora `tipos_gestao` e grava a permissão para todos os tipos, inclusive o Operacional. O frontend sai sozinho no merge (Vercel) e o backend de produção é manual: **a STC-886 precisa estar em produção antes do merge desta issue.** Proteção no formulário: com tipos marcados, se a resposta vier sem `tipos_gestao`, avisa em erro ("criada sem os tipos de gestão... revogue-a") em vez de "Permissão concedida".
- **Tipos carregando ou com erro (code review):** com o Kanban, enquanto `tipos-gestao` carrega ou se falha, o formulário mostra o aviso no campo "Tipos de gestão" e bloqueia o envio (botão e envio), como já faz com o catálogo de recursos; sem isso, a permissão iria sem tipos e valeria para todos, inclusive o Operacional. Na tabela, os nomes dos tipos mostram "carregando..." em vez de "outro tipo" enquanto a lista não chega.
- **Tipo de outra rede no formulário:** a lista vem de `tipos-gestao`, que soma os tipos das permissões individuais de quem concede (STC-886). Um Admin de uma rede só com permissão pessoal num tipo da outra rede veria esse tipo, e o backend recusaria com mensagem clara; nada errado é gravado.
- **Conferido ponta a ponta no localhost** (backend da STC-886): uma pessoa Setor sem abas; o Admin concede pela tela Kanban, Editar, Global, Unidades e OPEX; a tabela mostra os tipos; a pessoa passa a ver as abas Unidades e OPEX, sem o Operacional, e o Nova Demanda abre com tipo. Usuário e permissão de teste desativados depois.

### 7.41 STC-894 — Legalização para as unidades de Operações Especiais (STC-892)

🔄 **Em andamento.** Parte de frontend da réplica simples da Legalização para as unidades OPEX (backend: STC-893). Até aqui as telas da Legalização carregavam só a rede própria (`useUnidades("padrao")`), o Admin Operações Especiais nem via o módulo (`ModuloDaRedePadrao`) e o Ponto focal não era tratado como coordenação.

- **Rede da Legalização** (`useRedeDaLegalizacao`, `redesDaLegalizacao` em `lib/redes.ts`): o Admin acompanha as redes que administra; o Setor de Legalização, as duas; o Ponto focal, a OPEX; os demais, a rede própria. Quem acompanha as duas escolhe pelo `SeletorRedeLegalizacao` ("Rede própria" / "Operações Especiais"); a escolha fica no `localStorage` e vale para Matriz, Mapa, Biblioteca e Catálogo. Escolha guardada que não é da pessoa (outro login no mesmo navegador) cai na primeira das dela.
- **Telas pela rede:** Matriz e Mapa buscam documentos com `?rede=` e as unidades da rede; Filtros e Biblioteca listam as unidades da rede. O seletor fica no cabeçalho de Mapa/Lista e ao lado da unidade na Biblioteca. O documento aberto por link (card do Kanban, alerta) continua vindo pelo id, sem depender da rede escolhida.
- **Catálogo de Legalização:** o seletor fica no cabeçalho da Administração, ao lado da Seção, só nesta aba (numa linha própria, tirava altura da tabela de tipos, que ocupa o espaço que sobra). Muda as unidades de Cadastrar documento, Cadastrar em lote e Nova versão de regra; a descrição da tabela de tipos diz que o catálogo é único para as duas redes. O Admin OPEX ganha a aba do Catálogo na Administração e o atalho no menu.
- **Catálogo de tipos por rede (STC-904, mudança de 28/10/2026):** a tabela de tipos e os formulários (cadastro de documento, em lote, nova versão de regra), o Mapa e o cabeçalho de classe da Matriz usam o catálogo da rede escolhida (`useTiposDocumento(rede)`, `?rede=`): os tipos dela e os das duas, estes com a marca "As duas redes" na tabela. O formulário do tipo ganha "Usado em" (Rede própria / Operações Especiais / As duas redes), só com as opções que a pessoa pode usar (`podeEditarTipoDeDocumento`, mesma regra do backend) e, num tipo novo, já na rede escolhida. "Novo tipo" para o Setor de Legalização e qualquer Admin; editar e ativar, por tipo, para quem edita a abrangência dele. Com isso, o seletor no cabeçalho do Catálogo muda também a tabela.
- **Histórico do tipo (análise de falhas da STC-904):** a troca de abrangência aparece como "usado em" com os nomes das redes ("Rede própria" → "As duas redes"), não os códigos.
- **Code review:** o filtro "Documento" da Matriz montava os tipos a partir de uma busca sem rede (misturava as duas para quem vê as duas); agora usa `?rede=`. A rede do tipo novo entra só ao abrir o formulário (`setValue` num efeito próprio), sem reset quando os setores chegam com o diálogo aberto; o apagamento apontado não se reproduziu em teste, mas o caminho de criação deixou de ter o reset. Na 2ª rodada, a descrição da tabela de tipos deixou de dizer "catálogo único": agora diz que mostra os tipos da rede e os das duas.
- **Coordenação:** `isCoordenacaoUnidade` passa a incluir o Ponto focal (`isPontoFocal` novo em `useAuth`): filtro "minhas unidades", edição no detalhe, Catálogo como único item da Administração.
- **Menu:** a Legalização volta para o Admin Operações Especiais; o Gestão RH continua só da rede própria (`ModuloDaRedePadrao`, agora só no layout do Gestão RH).
- **Testes:** regra de redes por cargo, seletor (escolha guardada, cargos sem seletor, escolha de outra rede descartada), Mapa do Ponto focal pela OPEX, Catálogo com e sem seletor, atalho do Catálogo para o Admin OPEX; testes de menu e Administração atualizados para a regra nova. Suíte completa: 1495 passando.
- **Achado da análise de falhas:** a tabela de tipos do Catálogo mostrava "Novo tipo de documento", "Ativar/Desativar" e "Editar" para todos que entram no Catálogo, mas o backend não aceitava de todos (`PodeEscreverCatalogoLegalizacao`). O Coordenador já via botões que davam 403. Agora só aparecem para quem pode usar (pela regra da STC-904 acima); o histórico continua para todos.
- **Efeito no Kanban (2ª análise de falhas):** `isCoordenacaoUnidade` também é usado na Nova Demanda (`FormNovaDemanda`). Com o Ponto focal incluído, ele passa a ver só as próprias aeroclínicas no campo Unidade, e a única vem preenchida, como o Coordenador; o backend já recusava demanda do Ponto focal em aeroclínica que não é dele. Teste em `useAuth.test.tsx` (nível 5 é coordenação e Ponto focal).
- **Publicação:** o frontend sai no merge (Vercel). Com o backend sem a STC-893, o `?rede=` é ignorado e o Admin OPEX entraria num módulo vazio; como as unidades OPEX não têm documentos, nada aparece errado, mas o cadastro dos documentos OPEX só começa com as duas no ar.


### 7.42 STC-909 — Link "Biblioteca de Documentos →" fora da Matriz no celular

✅ **Concluído.** No celular, a Legalização já tem as abas Matriz · Biblioteca · Catálogo (`AbasDoModulo`, subitens de `useNavegacao`, para todos os perfis), e o link da barra do `ToggleMapaLista` levava ao mesmo lugar da aba Biblioteca.

- **Link** só a partir de `md` (`hidden md:inline`), o mesmo corte do `QUERY_MOBILE` (767px) em que o `AppShell` mostra as abas do módulo; no desktop, sem mudança.
- **Barra:** no celular sobra só o seletor de rede. Sem ele (quem vê uma rede só), a barra inteira some no celular (`hidden sm:flex`), sem faixa vazia entre as abas e a busca; com ele (Admin Q&G, Gestão de Operações, Setor de Legalização), continua.
- **Testes** (`ToggleMapaLista.test.tsx`): link escondido no celular, barra escondida sem seletor e visível com ele.
- **Achado da análise de falhas:** o link saía só abaixo de `sm` (640px), mas as abas do módulo aparecem até 767px (`QUERY_MOBILE`, `useMediaQuery`). De 640 a 767px (celular deitado, tablet pequeno), o link e a aba Biblioteca continuavam juntos. A barra segue com `sm`: nessa faixa ela ainda mostra o toggle Mapa/Lista, porque o Mapa só redireciona para a Lista abaixo de 640px.
- **Sessão carregando:** enquanto a sessão não chega, ninguém tem seletor, então no celular a barra começa escondida e aparece para quem vê as duas redes quando a sessão chega. Antes era o seletor que surgia dentro da barra. Mesmo deslocamento, sem ação.
- **Cabeçalho da Biblioteca no celular** (visto no teste em tela, mesma issue): o seletor de rede (tamanho pequeno, 190px) e o de unidade (tamanho padrão, 220px) ficavam desalinhados, "Operações Especiais" saía cortado e a descrição virava "Documentos regula...". No celular, os dois seletores ocupam a linha inteira, um embaixo do outro, no tamanho padrão (`w-full sm:w-[...]`), e a descrição só aparece a partir de `sm`. O seletor de rede passa a ter 210px em todas as telas, para caber "Operações Especiais" inteiro com o ícone e a seta.

### 7.43 STC-911 — Listas da Legalização atualizando a cada 5 minutos

✅ **Concluído.** Com a Matriz aberta, a lista inteira de documentos era buscada de novo a cada 60 s. Em produção (28/10/2026, 747 documentos), cada carga tem ~856 KB (medido com volume parecido, STC-910).

- **`useDocumentosLegalizacao`** (Matriz e Mapa) e **`useEvidenciasVigentes`** (Biblioteca): `INTERVALO_POLL_LISTA_MS` = 5 min. A lista pausada dos filtros continua sem atualizar sozinha.
- **`useDocumentoLegalizacao`** (detalhe, um documento, leve): segue em 60 s enquanto o modal está aberto (`INTERVALO_POLL_DETALHE_MS`).
- **O que a própria pessoa altera continua aparecendo na hora:** as ações de cadastrar, cadastrar em lote, editar, reverter, desativar, enviar evidência, trocar anexo, responsáveis, renovação, lote de renovação e movimentação profissional já chamam `mutate` da lista. Voltar para a aba e abrir a tela também buscam de novo (padrão do SWR, sem `SWRConfig` global que desligue).
- **Alteração de outra pessoa** aparece em até 5 min numa tela já aberta (antes, até 1 min).
- **`useAlertasPendentes`** (alerta persistente, 60 s) fica como está: é um aviso para a pessoa, leve, não a lista de documentos.
- **Testes** (`useDocumentosLegalizacao.intervalos.test.tsx`): intervalo de cada hook e atualização ao voltar para a aba não desligada.
- **Análise de falhas:** sem defeito. A Biblioteca não abre modal de documento: evidências trocadas em outra tela (detalhe, renovação) aparecem ao abrir a Biblioteca, que busca de novo ao montar (`revalidateIfStale`, padrão do SWR), mesmo com o dado em cache. Trocar anexo, desativar e o lote de renovação já invalidam `evidencias-vigentes` direto.

### 7.44 STC-929 — Kanban e demanda aberta atualizando a cada 30 s

✅ **Concluído.** Revisão de lentidão do Gestão de Demandas (28/10/2026): com o Kanban aberto, a lista (todas as páginas) e o resumo eram buscados a cada 10 s; com uma demanda aberta, também o detalhe, os comentários, o histórico e os anexos. O comentário de `DEFAULT_THROTTLE_RATES` no backend já registrava mais de 100 requisições por minuto por aba.

- **`INTERVALO_ATUALIZACAO_DEMANDAS_MS` = 30 s** (`lib/demandas.ts`), usado em `useDemandas` (lista e `useDemanda`), `useResumoDemandas`, `useComentariosDaFonte`, `useHistorico` e `useAnexos`. Antes, 10 s espalhado em cada hook.
- `useComentariosDaFonte` também alimenta a conversa do documento e da renovação na Legalização e a conversa da demanda no Gestão RH: passam a atualizar a cada 30 s com o modal aberto.
- **Continua igual:** a própria ação aparece na hora (`mutate`); voltar para a aba busca de novo; com a aba em segundo plano, nada é buscado; a lista pausada durante o arraste de um card.
- **Alteração de outra pessoa** aparece em até 30 s numa tela já aberta (antes, até 10 s).
- **Fora daqui:** sino de notificações (`useNotificacoes`, 10 s em toda tela), a decidir depois.
- **Testes** (`useDemandas.intervalos.test.tsx`): intervalo de cada hook, lista pausada sem atualizar e atualização ao voltar para a aba não desligada.
- **Achado da análise de falhas:** os contadores de comentários e anexos do card (`DemandaCard`) não eram atualizados pela própria ação: comentar, anexar ou excluir anexo só revalidava a lista do modal, e o card esperava a próxima atualização da lista (até 10 s, que passaria a até 30 s). Agora o comentário na demanda (`fonteDaDemanda`, campo `afetaTambem` de `FonteComentarios`) e o envio e a exclusão de anexo também revalidam a lista do Kanban (`ehChaveDeListaDemandas`), como as outras ações da demanda já faziam. Comentários de outras fontes (documento e renovação da Legalização) não buscam a lista do Kanban. Testes em `useComentariosEAnexos.lista.test.tsx` (sem a correção, os 3 casos da demanda falham).

### 7.45 STC-931 — Colunas do Kanban com rolagem infinita por fase

✅ **Concluído.** Parte frontend da STC-928 (decisão de 29/10/2026: todas as colunas carregam por fase, 30 cards por vez). Antes, o Kanban baixava todas as páginas de todas as fases a cada atualização (em produção, 4 páginas na aba Unidades para ~13 demandas em aberto, e crescendo com cada concluída).

- **Busca de uma fase** (`lib/demandas.ts`, no lugar de `listarDemandas`): `buscarPrimeiraPaginaDaFase(filtros, status)` traz a primeira página (`?status=`, STC-930) com o total da fase; `listarPaginasExtrasDaFase(filtros, status, ate, de = 2)` traz as páginas `de` até `ate` em lotes de 4 em paralelo (página que deixou de existir marca o fim; outro erro sobe); `juntarSemRepetir` descarta card repetido entre páginas.
- **`useDemandasDaFase`** (`hooks/useDemandas.ts`, no lugar de `useDemandas`): uma coluna, em duas buscas. A primeira página tem a chave `["demandas", {...filtros, status}]`, que continua casando com `ehChaveDeListaDemandas`: criar, mover, editar, comentar e anexar atualizam as colunas sem mudança nessas ações. As páginas extras têm chave própria (`["demandas", {...filtros, status}, "paginas-extras"]`), fora da atualização periódica, mas dentro de `ehChaveDeListaDemandas`. São buscadas de novo, em paralelo, quando a primeira página que veio do servidor mostra que a fase mudou (outro total ou outros cards no topo; mudança feita na hora pela tela não conta) e nas ações que atualizam a lista. `carregarMais` busca só a página seguinte e a junta às que já vieram; se falhar, as anteriores ficam e "Tentar novamente" busca só ela. Trocar os filtros zera a coluna (voltar a um filtro já visto começa pela primeira página). `remover` e `inserir` mexem na coluna na hora; `revalidar` busca de novo a primeira página e as extras. A pausa durante o arraste e o descarte de resposta em voo continuam.
- **`KanbanBoard`:** cinco buscas, uma por fase (Backlog, Em andamento, Em revisão, Concluído e Lixeira). A ordem vem do backend; `compararDemandas` deixou de reordenar. Mover um card: sai da coluna de origem e entra na de destino na hora (`inserirNaColuna`, `lib/kanban.ts`: posição de prazo e prioridade; Concluído no topo), e depois as duas fases são buscadas de novo. Restaurar da Lixeira busca de novo todas as colunas (a fase de volta é decidida no backend).
- **`KanbanColumn`:** o número do cabeçalho é o total da fase (com o foco dos cartões do topo, o que está à mostra). No fim da lista, um marcador observado (`IntersectionObserver`) pede a página seguinte quando aparece; botão "Carregar mais" para teclado e navegadores sem o observador; "Carregando mais..." enquanto chega. Coluna vazia com mais páginas não mostra "Nenhuma demanda aqui". Erro de busca fica na coluna, com "Tentar novamente": na primeira página, no lugar dos cards (se a coluna já tinha cards, por falha numa atualização, eles continuam abaixo do erro); na página seguinte, abaixo dos cards já carregados, sem o observador pedir de novo sozinho.
- **Foco dos cartões do topo** ("atrasadas", "sem responsável"): segue no navegador. Como a coluna filtrada fica curta, o fim aparece e as páginas seguintes vêm sozinhas até a fase acabar, então o foco alcança todos os cards da fase.
- **Atualização a cada 30 s (STC-929):** cada coluna busca de novo só a primeira página; as extras, só quando a fase mudou, em paralelo.
- **Fim da lista:** coluna que carregou mais de uma página mostra "Fim da lista" quando a fase acaba (coluna que coube numa página, não).
- **Acessibilidade:** cada coluna tem uma região `aria-live="polite"` sempre montada (só o texto muda), que anuncia "Carregando mais..." e "Fim da lista"; "Carregar mais" e "Tentar novamente" têm anel de foco visível.
- **Testes:** busca da fase (filtros e fase nos parâmetros, páginas extras em paralelo, fim por 404, erro que sobe, card repetido); `useDemandasDaFase` (primeira página e total, carregar mais sem apagar, carregar mais busca só a página nova, extras sem nova busca se a fase não mudou e com nova busca se mudou, ações na lista e `revalidar` buscam também as extras, falha na página seguinte mantém as anteriores e tenta de novo só ela, fim da fase, troca de filtro volta à primeira página e não reaproveita extras antigas); `inserirNaColuna`; `KanbanColumn` (total, observador, botão, carregando, coluna vazia com mais páginas, erro da primeira página e da seguinte); `KanbanBoard` (card movido sai de uma coluna e entra na outra sem duplicar; total da fase e carregar mais; fase com erro não derruba as outras). Os 14 testes que já existiam no Kanban seguem passando.
- **Achados da análise de falhas:**
  - **Foco baixava o histórico inteiro:** com "atrasadas" ou "sem responsável" ligado, a coluna Concluído ficava vazia (concluída nunca passa no foco), o fim aparecia e o carregamento automático puxava todas as páginas de concluídas; o mesmo nas fases que o foco "em andamento" exclui, e em "atrasadas" a coluna seguia carregando depois do primeiro card no prazo. Agora `focoPrecisaDeMais` (`lib/kanban.ts`) decide se a fase ainda pode ter card à mostra: Concluído nunca; "em andamento" só a própria fase; "atrasadas" para quando o último card carregado já está no prazo (a coluna vem por prazo); a Lixeira não entra no foco.
  - **Card movido aparecia e sumia:** movido para uma coluna com mais páginas, com o lugar depois do último card carregado (ex.: prazo distante num Backlog de 100 com 30 carregados), entrava no fim e sumia na atualização seguinte, quando o backend o põe numa página não carregada. Agora `inserirNaColuna` não o coloca no trecho carregado nesse caso (o total da fase sobe; ele aparece quando a coluna rolar até lá).
- **Code review (1ª rodada):**
  - **Atualização buscava todas as páginas:** com N páginas carregadas, cada 30 s refazia as N em sequência. Agora só a primeira entra na atualização; as extras são buscadas de novo, em paralelo, só quando a fase mudou.
  - **Erro numa página derrubava o quadro:** qualquer falha trocava o Kanban inteiro pela mensagem de erro. Agora o erro fica na coluna, com "Tentar novamente", e os cards já carregados continuam.
  - **`useMemo` com `eslint-disable`:** as dependências passaram a ser as colunas de cada fase, sem a supressão.
  - **Número da coluna com o foco ligado:** mostra o que está à mostra, como antes da STC-931; a paginação segue só nas fases em que o foco ainda pode encontrar card. Sem mudança.
- **Code review (2ª rodada):**
  - **Extras velhas:** voltar a um filtro já visto reaproveitava a página 2 guardada; editar, comentar ou anexar um card além da primeira página não o atualizava. Agora trocar o filtro zera a coluna, e as extras entram nas ações que atualizam a lista.
  - **Carregar mais refazia as páginas anteriores:** cada página nova pedia de novo todas as anteriores. Agora busca só a nova; a busca em bloco fica para quando a fase mudou ou numa ação na lista.
  - **Falha numa página descartava as anteriores no "Tentar novamente":** agora tenta de novo só a página que falhou.
  - **Mover que falha deixava as extras como na tela:** `revalidar` busca de novo também as extras.
  - **Leitor de tela e foco:** `aria-live` no fim da coluna e anel de foco visível nos botões.
- **Code review (3ª rodada):**
  - **Card movido para depois dos cards carregados:** continua fora da tela até a coluna rolar até ele (pôr no fim faria aparecer e sumir), mas agora, quando o backend confirma, um aviso diz "Demanda movida para <coluna>. Ela aparece mais abaixo na coluna, ao rolar." (`inserir` devolve se o card ficou à mostra).
  - **Muitas páginas de uma vez:** buscar de novo as extras de uma coluna muito rolada disparava todas em paralelo. Agora vão em lotes de 4.
  - **Erro numa atualização escondia os cards:** agora o erro aparece acima dos cards já carregados.
- **Code review (4ª rodada):**
  - **Faltava o indicador de fim:** "Fim da lista" quando a fase acaba depois de mais de uma página.
  - **`aria-live` criado já com o conteúdo:** a região passou a ficar sempre montada, só o texto muda.
  - **Rolagem sem observador:** já coberta; o teste do botão roda sem `IntersectionObserver` (o jsdom não tem) e o do observador usa um falso. Sem mudança.

### 7.46 STC-933 — Tempo do backend no cabeçalho Server-Timing do proxy da API

✅ **Concluído.** Medição de 28/10/2026: a lista da Matriz de Conformidade levava ~1,55 s, 1,23 s esperando o servidor, sem como separar o backend da Vercel (o log de produção só grava leitura de 2 s ou mais, e a métrica de latência do Render não é liberada no plano atual). A decisão da STC-913 depende desse número.

- **Proxy da API** (`src/app/api/backend/[...path]/route.ts`): mede do início do `fetch` ao fim da leitura da resposta e devolve `Server-Timing: backend;dur=<ms>` (uma casa decimal). O DevTools mostra em Timing > Server Timing, separado da espera total.
- **O que entra no número:** a rede entre a Vercel e o Render, o Django e o banco. A diferença para a espera total do navegador é a parte da Vercel (função, sessão) e da rede até o navegador.
- Vale para qualquer status que o backend devolver; as respostas que o proxy dá sozinho (401 sem sessão, 400 de caminho inválido) não chamam o backend e não têm o cabeçalho. Nenhuma informação nova sobre o backend, sem mudança nele.
- **Testes:** duração no cabeçalho, resposta de erro do backend com status e corpo intactos, sem cabeçalho no 401 do próprio proxy.

### 7.47 STC-932 — Chamadas da API sem o redirecionamento 308 da barra final

✅ **Concluído.** Medição de 28/10/2026 (Matriz em produção): antes de cada chamada da API aparecia um 308 de 40 a 156 ms. Os endereços do código seguem o padrão do Django, com barra final; o Next, com `trailingSlash` no padrão, responde 308 para a versão sem barra, e o navegador repetia a chamada (inclusive POST e PATCH, com o corpo).

- **Cliente da API** (`src/lib/api.ts`): o interceptor de requisição tira a barra final do caminho (antes do `?` ou do `#`) com `semBarraFinal`. Endereço absoluto (URL assinada etc.) fica como veio, e `/` continua `/`. As constantes de endereço espalhadas pelo código não mudam.
- **Proxy** (`src/app/api/backend/[...path]/route.ts`): sem mudança; ele já recoloca a barra, então o backend recebe o mesmo endereço de antes.
- **Fora do cliente da API:** `/api/media/evidencia-vigente` e `/api/sessao/renovar` já saíam sem barra; as chamadas do servidor do Next ao Django (login, logout, refresh) não passam pela Vercel e continuam iguais.
- Conferido no servidor local: com barra, 308; sem barra, a chamada vai direto ao proxy.
- **Testes:** `semBarraFinal` (com e sem query, com `#`, `/`, absoluto); GET, POST, PATCH e DELETE saindo sem a barra com os parâmetros intactos; a requisição repetida depois de renovar a sessão também sem barra; o proxy recolocando a barra antes da query. Suíte completa: 1588 testes passando.

### 7.48 STC-951 — Seletor de responsáveis da demanda pela rota de candidatos

✅ **Concluído.** Issue-pai STC-949 (backend na STC-950). O seletor de responsáveis filtrava a lista de usuários na tela (unidade da demanda ou Admin da rede) e escondia quem tem permissão individual no Kanban, como um usuário de Setor sem unidade.

- `ResponsavelSection.tsx`: "Adicionar responsável" e "Trocar" (principal) listam os usuários de `GET /demandas/{id}/responsaveis/candidatos/` (`listarCandidatosResponsavel`, `useCandidatosResponsavel`), a mesma regra que o backend aplica ao atribuir. O filtro local (`elegivel`) saiu; continua de fora quem já é responsável (adicionar) ou quem está sendo trocado.
- A busca só acontece com um dos formulários aberto; "Carregando..." enquanto vem, e erro com "Tentar novamente".
- **Testes** (`ResponsavelSection.test.tsx`): candidato de Setor sem unidade aparece e é adicionado, quem já é responsável fica de fora, busca só ao abrir, erro e nova tentativa. Os testes do filtro local (Operacional, unidade adicional, rede) passaram para o backend (`TestQuemPodeSerResponsavel`).

### 7.49 STC-952 — Novidade da Legalização para Operações Especiais, só para quem atua em OPEX, e Ajuda atualizada

✅ **Concluído.** A Legalização das unidades de Operações Especiais (OPEX) foi liberada com responsável em todas as unidades OPEX. A Novidade escolhia o público só por módulo e por "só Admin": com `modulos: [legalizacao]`, a rede padrão inteira veria o aviso.

- **Público por rede:** campo opcional `redes` no cabeçalho das Novidades (`conteudoNovidades.ts` valida `padrao`/`opex`); `visiveisPara` (`novidades.ts`) recebe as redes da pessoa, de `redesEmQueAtua` (`redes.ts`): o Admin, as que administra; os demais, a do cargo (o Ponto focal, a OPEX). Vem de `useNavegacao` (`redes`), usado pelo provider, pela lista e pela página da Novidade. Sem o campo, como antes. Documentado no `conteudo/novidades/LEIAME.md`.
- **Novidade** `2026-10-29-01-legalizacao-operacoes-especiais`: para quem acessa a Legalização (sem `redes`: traz também melhorias gerais e o texto cita o Setor de Legalização), destaque, com animação do Mapa e da Lista de Operações Especiais (dados fictícios), abre a Legalização e aponta para o Mapa na Ajuda. O que passa a existir, o catálogo próprio e quem vê o quê; no fim, Melhorias (Kanban carregando por coluna e atualizando sozinho, e-mail de vencimento a cada 10 dias e diário nos últimos 10, assunto [URGENTE]/[ALERTA], listas da Legalização a cada 5 minutos, telas mais rápidas) e Correções (responsável por permissão no quadro), do que foi entregue em 28 e 29/10.
- **Ajuda:** catálogo por rede e o campo **Usado em** (tipo de documento), quem vê cada rede e o seletor **Rede** (Mapa), Ponto focal como coordenação (cadastro e renovação) e o e-mail de vencimento com a cadência e os assuntos novos (como a Legalização avisa).
- **Testes:** filtro por rede (`novidades.test.ts`), leitura e recusa do campo (`conteudoNovidades.test.ts`), `redesEmQueAtua` (`redes.test.ts`) e a validação dos arquivos de conteúdo.

### 7.50 STC-959 — Tela some no celular ao abrir o sino ou outro menu, e caixa do sino no celular

✅ **Concluído.** No app do celular, ao tocar no sino, a tela inteira sumia e ficava só a caixa das notificações; o menu do avatar fazia o mesmo.

- **Causa** (reproduzida com Playwright, emulação Pixel 7): ao abrir um menu ou diálogo modal do Radix, o bloqueio de rolagem (`react-remove-scroll-bar`) marca o `body` com `data-scroll-locked` e soma uma margem direita do tamanho da barra de rolagem que ele calcula. No navegador do celular essa conta deu 642 px (a página não tinha barra nem estouro lateral: `innerWidth` = `clientWidth` = 412), o `body` ficava com largura 0 e só o conteúdo do menu, fixo, aparecia. No computador e numa janela estreita sem toque, a margem era 0.
- **Correção** (`globals.css`): o `body` do Atlas nunca rola (cada página rola por dentro do `AppShell`), então não há barra a compensar. `html body[data-scroll-locked] { margin-right: 0 !important; }`, com especificidade maior que a da regra injetada pelo Radix. Vale para todos os menus e diálogos do Radix. Nenhum componente usa as classes de compensação (`right-scroll-bar-position`, `width-before-scroll-bar`).
- **Sino no celular** (`NotificacoesMenu.tsx`): abaixo de `md` (o `QUERY_MOBILE` do `AppShell`), a caixa ocupa a largura da tela com 8 px de cada lado (`collisionPadding`) e vai até 70% da altura, com a rolagem por dentro e sem cobrir a navegação inferior. No computador, 320 px até o fim da tela, como antes.
- **Testes** (code review): projeto `celular` no `playwright.config.ts` (`devices["Pixel 7"]`, só `e2e/celular.spec.ts`; o `chromium` ignora esse arquivo). `e2e/celular.spec.ts`: sino (body na largura da tela, cabeçalho e navegação inferior visíveis, caixa com 8 px de cada lado e acima da navegação) e menu do avatar (body na largura da tela). Sem a regra do `globals.css`, os dois falham (body com 0 de largura); com ela, passam.
- **Suíte E2E quebrada pela Novidade em destaque** (achado rodando a suíte): desde a STC-952, a Novidade em destaque abre sozinha para o usuário novo da suíte e esconde o quadro; `fluxo-principal` e `renovacao-sessao` falhavam esperando o botão "Nova Demanda". Passo comum `fecharNovidadeEmDestaque` (`e2e/apoio.ts`), usado nos três arquivos: suíte inteira com 10 de 10.
- **Achados da análise de falhas:** a altura da caixa no celular passou a ser o menor entre 70% da tela e o espaço disponível abaixo do sino (`max-h-[min(70svh,var(--radix-dropdown-menu-content-available-height))]`), para não passar do que sobra num celular pequeno. A regra do `body` não muda nada no computador (a margem calculada já era 0) nem nas telas fora do `AppShell` (login e documentação da API não usam menus nem diálogos do Radix).
- **Conferido** com Playwright: no celular, sino e menu do avatar com o `body` em 412 px e a tela visível atrás do menu; caixa do sino de 8 a 404 px na largura e até 641 px na altura (Pixel 7, tela de 839) e de 8 a 312 px e até 452 px (iPhone SE, tela de 568). No computador (1366 px), caixa de 320 px embaixo do sino, sem mudança.

### 7.51 STC-960 — Mensagem de falha pisca ao fechar o detalhe do documento ou da demanda

✅ **Concluído.** Ao fechar o detalhe de um documento na Legalização, a janela mostrava por um instante "Não foi possível carregar este documento." antes de sumir. O card de demanda fazia o mesmo com "Não foi possível carregar esta demanda.", e o modal do colaborador do Gestão RH (aberto pelos painéis e pelo card de absenteísmo do Kanban) trocava os dados pelos blocos de carregamento.

- **Causa:** o diálogo do Radix anima a saída por cerca de 0,2 s depois de fechar. O id do documento (ou da demanda) virava `null` na hora, os hooks paravam de devolver os dados e, durante a animação, a janela caía no ramo de falha com as seções vazias.
- **Correção** (`DetalheDocumentoModal.tsx` e `DetalheCard.tsx`): a janela guarda o id que está exibindo (`idExibido`). Ele acompanha o id recebido quando outro é aberto e só volta a `null` no `onCloseAutoFocus` do `DialogContent`, que o Radix chama quando a saída termina. Os hooks (documento, evidências, histórico, processos, fonte; demanda, comentários, anexos, histórico) usam esse id. O `open` do diálogo continua ligado ao id recebido.
- **Modal do colaborador** (`DetalheColaboradorModal.tsx`): mesma correção. Sem colaborador e sem erro, ele mostra o carregamento, e era isso que aparecia na saída. A conversa do alerta passa a fechar quando a saída termina, em vez de no instante em que o modal fecha. O modal "Absenteísmo mês a mês" não precisa: o painel só o monta enquanto está aberto, então ele some sem animação de saída.
- **Testes:** `DetalheDocumentoModal.test.tsx`, `DetalheCard.test.tsx` e `DetalheColaboradorModal.test.tsx` (novo) abrem a janela, fecham e registram (com `MutationObserver`) todo texto que aparece até o diálogo sumir: nem a mensagem de falha nem o carregamento podem aparecer. Sem a correção, os três falham; com ela, passam.
- **Achado da análise de falhas:** desativar um documento esvazia o cache do detalhe (`mutate(["documento-legalizacao", id], undefined, { revalidate: false })`, para não buscar de novo e levar 404) logo antes de fechar. Já na `main` isso fazia a mensagem de falha aparecer, e com o `idExibido` ela ficaria a saída inteira. O modal guarda o último documento carregado e, sem dados no cache, usa esse documento quando ele é o mesmo que está exibindo. Uma falha de carregamento de verdade continua aparecendo, porque o SWR mantém os dados quando a busca falha e o cache só fica vazio no caso da desativação. Teste novo: desativar e fechar sem a mensagem de falha (falha na `main` e com só o `idExibido`; passa com a correção). Os outros dois modais não precisam: as ações da demanda revalidam o detalhe sem esvaziar o cache, não há exclusão de demanda pelo card e nada esvazia o cache do colaborador.
- **Janela reaparece por um instante no fim da saída** (achado na validação, já acontecia na `main`): quando a animação de saída termina, o `Presence` do Radix fixa o último quadro com `animation-fill-mode: forwards` só até o próximo `setTimeout(0)`. Se o React ainda não desmontou a janela, ela volta a ser desenhada inteira por alguns quadros, e quanto mais pesada a janela, maior a chance. Medido quadro a quadro com Playwright: opacidade até 0 e depois 1 antes de sumir. Correção nos componentes de `ui/` com animação de saída (`dialog`, `alert-dialog`, `sheet`, `dropdown-menu`, `select`, `popover`, `tooltip`): `data-[state=closed]:fill-mode-forwards`, que mantém o último quadro pela classe até a desmontagem. Depois disso, janela e fundo escuro vão a 0 e somem, sem voltar.
- **Conferido** com Playwright no localhost: abrindo e fechando o detalhe do documento e o card de demanda, a mensagem não aparece mais durante a saída. No modal do colaborador, o carregamento aparecia ao fechar sem a correção e não aparece com ela.

### 7.52 STC-963 — Botão e modal de Exportar situação na Legalização (STC-961)

✅ **Concluído.** Parte frontend da STC-961; a planilha vem da rota `GET documentos/exportar/` da STC-962.

- **Botão "Exportar situação"** (`BotaoExportarSituacao`, `ExportarSituacaoModal.tsx`) na barra comum de Mapa e Lista (`ToggleMapaLista.tsx`), igual nas duas visões, só a partir de `md` (no celular a barra não tem espaço e a planilha é para o computador). O modal só existe enquanto está aberto, então lê a escolha de colunas guardada a cada abertura.
- **Modal:** O que exportar (Todos · Só os não cadastrados · Só os cadastrados); Unidades e Categorias com "Todas" ou "Escolher" (caixinhas; escolher sem marcar nada desabilita Exportar); Colunas opcionais, com as fixas listadas em texto. Coordenação com uma unidade fica travada nela; com mais de uma, escolhe só entre as suas ("Todas as minhas"). Quem vê as duas redes escolhe no modal entre a rede da tela (padrão) e "As duas redes" (a rota sem `?rede=`); trocar a rede limpa as unidades escolhidas. Quem vê uma só exporta a sua. A coluna Rede só aparece para quem vê as duas e não vai lembrada para quem não vê.
- **Colunas lembradas por pessoa** no navegador (`atlas.legalizacao.exportacao.colunas.<id>`), padrão Dias para vencer, Responsável operacional, Área responsável e Renovação; coluna que deixar de existir é ignorada e valor estragado volta ao padrão.
- **Download comum a qualquer módulo** (`lib/download.ts`, par da `core/planilha.py` do backend, STC-977): `buscarArquivo(url, params, nomeSemCabecalho)` faz `api.get` com `responseType: "blob"`, tira o nome do `Content-Disposition` (`filename="..."` ou, com acento ou aspas, o codificado `filename*=utf-8''...` que o `core/planilha.py` manda; codificação estragada cai no nome padrão) e devolve o erro do backend (que chega como Blob) de volta em JSON, para `extrairMensagemErro` mostrar o motivo; `baixarArquivo` salva e libera a URL 10 s depois do clique. A Legalização (`lib/legalizacaoExportacao.ts`) só monta os parâmetros dela; outro módulo que exportar monta o próprio modal em cima disso.
- **Proxy** (`app/api/backend/[...path]/route.ts`): lia a resposta com `.text()`, o que corrompia o `.xlsx`, e não repassava o `Content-Disposition`. Agora lê com `arrayBuffer()` (JSON passa igual, byte a byte) e repassa o nome do arquivo quando o backend manda.
- **Achado da análise de falhas:** revogar a URL do arquivo logo depois do clique pode cancelar o download no Firefox e no Safari; corrigido com a espera. Sem ação: no "ver como", se a sessão de simulação vencer bem na hora da exportação, o erro aparece no modal em vez de devolver ao Admin na hora (o interceptor de `api.ts` não lê o código dentro de um Blob); a próxima navegação devolve.
- **Achado na segunda análise de falhas:** durante a exportação, o Cancelar ficava desabilitado, mas Esc e clique fora fechavam o modal, e a planilha baixava depois de a pessoa desistir. Corrigido: o modal só fecha depois que a exportação termina.
- **Code review (1ª rodada):**
  - Desmarcar todas as colunas: sem `colunas`, o backend (STC-962) manda só as fixas, que é o pedido, e a escolha vazia lembrada bate com a planilha. Comentário em `exportarSituacao` e teste do caso.
  - Lista de unidades sem carregando nem erro: "Escolher" abria caixas vazias, e a coordenação via "Todas as minhas / Escolher" antes de ficar travada. Corrigido: aviso no lugar das caixas (carregando, erro com "exporte todas", lista vazia) e, para a coordenação, "Carregando unidades…" até saber se trava.
- **Testes:** `ExportarSituacaoModal.test.tsx` (padrão, não fecha pelo Esc enquanto exporta, todas as colunas desmarcadas, unidades carregando, com erro e coordenação carregando, escolhas levadas ao backend, escolher sem marcar, coordenação com uma e com várias unidades, colunas lembradas por pessoa, rede da tela ou as duas, troca de rede limpando as unidades, coluna Rede, erro no modal), `legalizacaoExportacao.test.ts` (parâmetros e colunas guardadas), `download.test.ts` (nome do arquivo, nome codificado com acento e aspas, codificação estragada, sem nome, erro em Blob em JSON e fora dele, download e liberação da URL) e `route.test.ts` (binário inteiro com o nome do arquivo; sem `Content-Disposition`, nenhum inventado).

### 7.53 STC-973 — Menu, Hub e rotas dos módulos pelo acesso da pessoa (STC-971)

✅ **Concluído.** Parte frontend da STC-971; o acesso vem do `tem_acesso` de `GET plataforma/modulos/` (STC-972). Antes, todo módulo ativo aparecia no menu para qualquer perfil: um Setor sem acesso abria o Gestão RH e recebia "Sem acesso", e na Legalização via o Mapa com todas as unidades e "Sem pendência" sem enxergar documento nenhum.

- **Menu e barra inferior** (`useNavegacao`, `useModulosNavegacao`): módulo com `tem_acesso: false` sai da lista inteira, nem link nem "em breve". O Gestão de Demandas, que era fixo no menu, também passa a depender do acesso. `tem_acesso` ausente (backend anterior à STC-972) conta como acesso, então a ordem de deploy fica livre.
- **Sem piscar:** enquanto a lista de módulos não chega (`useAcessoAosModulos().carregando`), o menu não mostra módulo nenhum, em vez de mostrar um que depois some. Com a lista falhando, ninguém perde o que já via (todo acesso conta como liberado).
- **Rotas protegidas** (`ExigeAcessoAoModulo`, nos layouts de `modulos/gestao-demandas`, `modulos/legalizacao` e `modulos/gestao-rh`): sem acesso, a rota (link salvo, endereço digitado) leva ao primeiro módulo liberado, sem mostrar a tela vazia; enquanto a lista carrega, nem a tela nem o redirecionamento. Sem nenhum módulo liberado, um aviso no lugar, sem redirecionar (voltaria para a mesma rota, já que o início é o Gestão de Demandas).
- **"Ver como":** entrar e sair recarregam a página, e a lista de módulos é buscada de novo como a pessoa vista; o menu é o dela.
- **Testes:** `useNavegacao.acesso.test.tsx` (acesso a tudo, módulo sem acesso fora do menu e do "em breve", sem Gestão de Demandas, lista carregando, lista falhando, backend sem `tem_acesso`) e `ExigeAcessoAoModulo.test.tsx` (com acesso, carregando, sem acesso redirecionando e sem nenhum módulo com o aviso). `AppShell.test.tsx` e `BarraInferior.test.tsx` passam a simular também `useAcessoAosModulos`.

### 7.54 STC-976 — Legalização só com os próprios documentos para quem não vê a unidade inteira (STC-974)

✅ **Concluído.** Parte frontend da STC-974; o alcance vem do `alcance` de `GET plataforma/modulos/` (STC-975): `"completo"`, `"proprios"` (permissão individual "só os meus") ou `"responsavel"` (só é responsável operacional de algum documento, como um setor de apoio). Antes, essas pessoas viam o Mapa e a Biblioteca da rede inteira e um filtro de Unidade com todas as unidades, mesmo enxergando só os próprios documentos na Lista.

- **Alcance** (`useAlcanceNoModulo`, `veSoOsProprios` em `useModulosNavegacao`): `alcance` ausente ou `null` conta como `"completo"`, então a ordem de deploy fica livre.
- **Só a Lista:** com alcance `"proprios"` ou `"responsavel"`, o `ToggleMapaLista` não mostra o Mapa, o link da Biblioteca nem o botão "Exportar situação", e a Biblioteca sai dos subitens da Legalização no menu (`useNavegacao`). As rotas do Mapa e da Biblioteca levam à Lista (`SoParaQuemVeTudo`).
- **Filtros** (`MatrizFiltros`): o filtro de Unidade traz só as unidades dos documentos que a pessoa vê, e o de Responsável some (ela é a responsável).
- **Só responsável** (`DetalheDocumentoModal`): com alcance `"responsavel"`, o detalhe esconde a troca de responsáveis, a edição de antecedência e do documento e a barra de ações de status; fica só comentar, por exemplo para avisar a Legalização que o laudo está pronto. Anexar evidência também não aparece: anexar, status, validade e renovação ficam centralizados na Legalização e na coordenação (decisão de 03/11/2026, depois de ver a tela; o PDF do setor de apoio viraria o arquivo atual do documento antes de a Legalização conferir). Quem tem "só os meus" (`"proprios"`) continua editando como a permissão deixa.
- **Achado da análise de falhas:** a Lista buscava na rede da pessoa, e um Setor que não é Ponto focal fica na rede padrão; o responsável de um setor de apoio com documento de unidade OPEX não o via na Lista. Com alcance `"proprios"` ou `"responsavel"`, a Lista e os filtros buscam sem rede (`useRedeDaListaDaLegalizacao`), e o backend já restringe aos documentos dela.
- **Code review:** o "Editar anexo" da aba de evidências dependia só de `podeEscreverDocumento`, sem o `soResponsavel` dos outros controles. Não aparecia porque o backend só devolve `"responsavel"` a quem não é Admin, Setor de Legalização nem coordenação, mas o frontend passa a esconder também, como os demais. O teste montava o documento sem PDF vigente, caso em que o botão nunca aparece; agora monta com PDF vigente (sem a correção, falha) e confere que alcance completo e "só os meus" continuam vendo o botão.
- **Testes:** `DetalheDocumentoModal.test.tsx` (quem só é responsável, com PDF vigente), `ToggleMapaLista.test.tsx`, `MatrizFiltros.test.tsx` (unidades, Responsável e busca sem rede), `useNavegacao.acesso.test.tsx` (Biblioteca no menu) e `SoParaQuemVeTudo.test.tsx`. `AppShell.test.tsx` e `BarraInferior.test.tsx` passam a simular também `useAlcanceNoModulo`.

### 7.55 STC-969 — Kanban busca a primeira página das colunas numa requisição só (STC-967)

✅ **Concluído.** Parte frontend da STC-967; usa a rota `GET demandas/por-fase/` da STC-968. Antes, cada coluna buscava a própria primeira página (STC-931), na abertura e a cada 30 s, e as quatro chegavam juntas ao servidor, que as atendia em fila: em produção, 0,9 a 1,7 s por coluna na abertura do quadro.

- **Busca dividida** (`buscarPrimeiraPaginaDaFase`, `lib/demandas.ts`): as colunas do quadro (`FASES_DO_QUADRO`: Backlog, Em andamento, Em revisão, Concluído) que pedem a primeira página na mesma tarefa dividem uma requisição à rota nova, com os mesmos filtros e sem `?status=`. A busca fica guardada só durante a tarefa em que começou: um pedido que chega depois, com ela ainda em voo, faz outra, porque depois de uma ação (mover, editar) a resposta de antes estaria velha. A Lixeira continua pela lista (`?status=lixeira`).
- **Chaves do SWR iguais:** cada coluna continua com a própria chave (`chaveDaFase`), então criar, mover, editar, comentar, anexar e mudar responsável atualizam as colunas como antes (`ehChaveDeListaDemandas`); as quatro são revalidadas juntas e saem numa requisição. Remoção e inserção na hora, páginas extras, "carregar mais", `keepPreviousData` e o descarte da resposta durante o arraste não mudam.
- **Atualização a cada 30 s** (`useAtualizacaoDoQuadro`, no `KanbanBoard`): um relógio só para o quadro, que pede as quatro colunas no mesmo instante; com um `refreshInterval` por coluna, cada uma pediria na sua hora. Como o SWR, não busca com a aba em segundo plano nem sem conexão, e pausa durante o arraste. A Lixeira segue com o próprio `refreshInterval`.
- **Achados da análise de falhas:**
  - **Requisições empilhadas com o servidor lento:** o relógio disparava a cada 30 s mesmo com a requisição anterior em voo (o cliente HTTP não tem tempo limite); antes, o SWR só agendava a próxima depois de a anterior voltar. Num incidente como o de 27/10, cada quadro aberto empilharia requisições. Agora a atualização espera a anterior.
  - **Ordem de deploy:** com o frontend no ar antes da rota da STC-968, a rota nova dava 404 e as quatro colunas ficavam com erro (o staging publica a main sozinho). Agora, com 404, a busca volta a ser uma requisição por coluna, como antes.
  - Sem ação: com a requisição única, uma falha aparece nas quatro colunas ao mesmo tempo, e "Tentar novamente" em qualquer uma busca as quatro numa requisição.
- **Code review manual:** com a requisição única, as quatro colunas falham juntas, mas o "Tentar novamente" de uma coluna buscava de novo só ela; as outras ficavam com o erro até a próxima atualização (até 30 s). Agora o `KanbanBoard` (`tentarDeNovo`) busca de novo todas as colunas do quadro com erro, que saem numa requisição só; a Lixeira continua sozinha. Teste em `KanbanBoard.test.tsx` (sem a correção, falha).
- **Verificado no localhost** (Setor com permissão Global, backend na branch da STC-968): abrir o quadro fez uma requisição `por-fase` e uma da Lixeira, e a atualização de 30 s, as mesmas duas; colunas com os totais do backend.
- **Testes:** `useAtualizacaoDoQuadro.test.tsx` (quadro inteiro com a busca de verdade e o cliente HTTP simulado: abertura com uma requisição para as quatro colunas e uma para a Lixeira, uma requisição a cada 30 s, nenhuma pausado nem com a aba em segundo plano, a próxima esperando a anterior com o servidor lento, troca de filtro e ação na lista com uma requisição), `lib/demandas.test.ts` (quatro colunas numa requisição sem `?status=`, filtros diferentes não dividem, pedido depois da busca em voo faz outra, falha chega a todas, backend sem a rota com uma requisição por coluna, Lixeira pela lista) e `useDemandas.intervalos.test.tsx` (coluna do quadro sem relógio próprio, Lixeira com 30 s).

### 7.56 STC-985 — "Ponto focal" nas telas da Legalização em Operações Especiais (STC-983)

✅ **Concluído.** Parte frontend da STC-983. Em Operações Especiais quem faz o papel da coordenação da unidade é o Ponto focal, mas a área responsável `coordenacao` aparecia como "Coordenação da Unidade" nas duas redes.

- **Nome num ponto só** (`rotuloDaAreaResponsavel`, `src/lib/legalizacaoMatriz.ts`), pelas redes em que o tipo é visto: "Ponto focal" só em Operações Especiais, "Coordenação da Unidade" só na rede própria, "Coordenação / Ponto focal" nas duas. A área Legalização não muda. Substitui os quatro rótulos fixos repetidos nos componentes.
- **Onde aparece:** cadastro do tipo (`FormNovoTipoDocumento`, acompanha o "Usado em" escolhido), tabela de tipos (`TabelaTiposDocumento`, pela abrangência do tipo, também na ordenação), histórico do tipo (`HistoricoTipoDocumentoModal`, prop `abrangencia` com a do tipo hoje), detalhe do documento (`DetalheDocumentoModal`, pela rede da unidade) e cabeçalho da classe no Mapa (`CabecalhoClasseDocumental`, pela rede escolhida).
- **Sem mudança na API:** o valor enviado continua `coordenacao`. A exportação ganhou o mesmo nome no backend (STC-984).
- **Análise de falhas:** três páginas da Ajuda, que o Ponto focal também lê, explicavam a área só como "Coordenação da Unidade" (cadastro do tipo, detalhe do documento e Mapa). Agora citam o Ponto focal em Operações Especiais. Conferido sem problema: os outros `area_responsavel` do frontend são do Gestão de Demandas; a rede da unidade já vem no documento; o histórico usa a abrangência do tipo hoje (edição antiga com o nome de hoje, aceitável por ser só nome).
- **Testes:** `rotuloDaAreaResponsavel` nas três combinações, opções da área no formulário com Operações Especiais e as duas redes, histórico de tipo OPEX e cabeçalho do Mapa em Operações Especiais. Testes do escopo: 272.

### 7.57 STC-988 — Desligamento e reativação automáticos no histórico do colaborador (STC-986)

✅ **Concluído.** Parte frontend da STC-986. O backend (STC-987) passou a desligar quem some da Jornada do VR por 15 dias e a reativar quem volta, com duas ações novas no histórico do colaborador.

- **Histórico** (`descricaoHistorico`, `src/lib/gestaoRHFerias.ts`): `colaborador_desligado_automaticamente` aparece como "Desligado automaticamente" e `colaborador_reativado_automaticamente` como "Reativado automaticamente", com a justificativa da API embaixo ("Sem jornada no VR desde dd/mm/aaaa") e marcados como automáticos, nas abas Absenteísmo e Férias.
- **Alerta encerrado pelo desligamento:** o histórico dizia "saiu da faixa na nova carga" em todo encerramento, inclusive no desligamento (manual, desde a STC-859, e agora automático). Pelo `regra_gatilho` "desligamento", passa a "Alerta encerrado: colaborador desligado".
- **Análise de falhas:** o card do alerta encerrado sem tratamento (`AbaAbsenteismo.tsx`) também dizia sempre "saiu da faixa crítica depois de uma nova importação". Com o colaborador desligado, passa a "Encerrado: colaborador desligado." (prop `desligado`, do `ativo` do colaborador). Limite aceito: reativado depois, o card volta ao texto da importação; o histórico continua com o motivo certo. Conferido sem problema: nenhuma outra tela decide pelo nome da ação; a etiqueta "Desligado" já existente vale para o automático; na aba Férias as duas ações aparecem sem período. A Ajuda "Desligados no Painel de Absenteísmo" fica para a STC-990.
- **Testes:** nomes das ações e do encerramento pelo desligamento (`gestaoRHAbsenteismo.test.ts`), histórico com as três entradas, justificativa e "automático" (`HistoricoRH.test.tsx`, novo) e card do alerta encerrado com o colaborador desligado (`AbaAbsenteismo.test.tsx`).

### 7.58 STC-989 — Novidades do Gestão RH em Operações Especiais e das melhorias desde 29/10

✅ **Concluído.** A última Novidade era a da Legalização para Operações Especiais (29/10). As entregas desde então foram levantadas pelos merges dos dois repositórios e reunidas numa Novidade só, para não tirar o foco do lançamento (`conteudo/novidades/2026-11-05-01-gestao-rh-operacoes-especiais.md`):

- **Gestão RH para as unidades de Operações Especiais** (STC-905/906/907, em destaque): Painel de Absenteísmo, Horas Extras, detalhe do colaborador e card de absenteísmo crítico; quem vê o quê (Ponto focal, Admin OPEX, seletor Rede de quem administra as duas); parâmetros próprios da rede. Férias fica de fora (o painel continua desligado).
- **Melhorias:** desligamento automático pela jornada (STC-987/988), card sem coordenação indo para os Admins (STC-966), Exportar situação da Legalização (STC-962/963), responsável do setor de apoio só com os próprios documentos (STC-975/976), "Ponto focal" como área responsável (STC-984/985), menu só com os módulos da pessoa (STC-972/973) e quadro numa busca só (STC-968/969).
- **Correções:** texto do alerta encerrado pelo desligamento (STC-988), tela sumindo no celular (STC-959) e mensagem que piscava ao fechar (STC-960).
- **Público:** sem `modulos` e sem `redes`, porque as melhorias e correções valem para todos; o texto do lançamento já diz que é de Operações Especiais.
- **Animação** (`public/novidades/`, dados fictícios): percorre o Painel de Absenteísmo de Operações Especiais, o detalhe de um colaborador e as Horas Extras (8,8 s, 251 KB).
- **Fora:** mudanças sem efeito na tela (STC-958, 977, 908, 932, 933). A Ajuda da exportação entra na STC-990, que também atualiza "Desligados no Painel de Absenteísmo".
- **Testes:** conteúdo das Novidades (cabeçalho, público, artigos da Ajuda citados): 14 passando.

### 7.59 STC-990 — Ajuda atualizada com as entregas desde 29/10 e tópicos novos

✅ **Concluído.** A Ajuda (`conteudo/ajuda/`) conferida contra o comportamento atual de cada entrega desde 29/10.

- **Desligados no Painel de Absenteísmo:** desligamento automático depois de 15 dias sem jornada no VR (contados até o último dia importado), reativação, histórico, o tratamento "Desligamento" que só registra a medida e os alertas encerrados com o card concluído (STC-987/988).
- **Card de absenteísmo crítico** (tratar, os cards automáticos, avisos da Gestão de Demandas e notificações): aba OPEX e Ponto focal em Operações Especiais, Admins da rede quando a unidade não tem coordenação (STC-966), tratamento só do período (não desliga e não vale para o próximo período avaliado), aviso "sob sua responsabilidade" para os Admins e encerramento pelo desligamento.
- **Detalhe do colaborador:** parâmetros da rede do colaborador, responsável do alerta e as ações automáticas no histórico.
- **Painéis de Absenteísmo e de Horas Extras e Parâmetros:** quem vê o quê por rede, seletor de rede para quem administra as duas, parâmetros por rede, Importação só para quem administra a rede própria, Equipes do Admin OPEX e a categoria Operações Especiais no indicador quando ligada a uma unidade (STC-906/907).
- **Legalização** (Lista, detalhe do documento, Mapa e Biblioteca): quem só é responsável, como um setor de apoio, vê só a Lista com os próprios documentos e só comenta (STC-975/976).
- **Conhecendo o Atlas:** menu com os módulos a que a pessoa tem acesso (mais os "em breve"), e entrada no primeiro módulo dela (STC-972/973).
- **Tópicos novos:** "Como exportar a situação da Legalização" (recortes, colunas, o que cada perfil exporta, com animação de dados fictícios; STC-962/963) e "Gestão RH em Operações Especiais" (quem vê o quê e onde trocar a rede, citando a animação da Novidade; só no Painel de Absenteísmo, para o (?) das Horas Extras continuar abrindo direto o tópico dela). Ícones novos `planilha` e `rede` (`iconesDaAjuda.ts`).
- **Análise de falhas:** reativação automática só vale para quem o Atlas desligou; "seletor de rede" no lugar de "seletor **Rede**" (rótulo que não aparece na tela) na Novidade de 05/11 e em dois tópicos da Legalização.
- **Animação regravada:** "Como cadastrar um tipo de documento" mostrava o formulário de antes do campo **Usado em** (STC-894); regravada com dados fictícios, com o tipo novo salvo em "As duas redes" (11,5 s). As demais imagens dos tópicos conferidas: continuam valendo.
- **Testes:** conteúdo da Ajuda e das Novidades: 55 passando. Os dois artigos novos conferidos no localhost.

### 7.60 STC-1059 — Dica do Mapa de Conformidade cortada com lista longa

✅ **Implementado e mergeado em `main` (PR #168).** Relato da Fernanda Fortino (10/11/2026): em Rio de Janeiro (Barra) › Infraestrutura e sanitário, os primeiros certificados de calibração ficavam fora da tela. A dica da célula (7.34) não tinha altura máxima: virava para cima por falta de espaço embaixo e passava do topo da janela.

- **Altura** (`MatrizMapaGrid`): a dica vai até a altura disponível do lado em que abre (`--radix-tooltip-content-available-height`), com 8 px de folga da borda (`collisionPadding`). O título (unidade, categoria, "N de M cadastrados") fica fixo e só a lista rola (`scrollbar-discreta`, `overscroll-contain` para a rolagem no fim da lista não passar para a página, o que fecharia a dica; a dica fica num portal, fora da grade). Lista curta continua do mesmo tamanho, sem barra.
- **Abertura com 0,5 s** só no Mapa (`ATRASO_DA_DICA_MS`, `TooltipProvider` próprio no `MatrizMapaGrid`): atravessar a grade não abre dica, e o caminho da célula até a dica, para rolar, não abre a das vizinhas. Sem a janela de pulo do Radix (`skipDelayDuration={0}`): com o padrão de 300 ms, a próxima dica abria sem atraso logo depois de uma fechar, e levar o mouse para fora da grade depois de ler uma dica abria as das células do caminho. Custo aceito: consultar células seguidas espera 0,5 s em cada. Pelo teclado (foco) continua abrindo na hora. Os outros tooltips do Atlas seguem o provider do layout, sem atraso.
- **Limite aceito (teclado):** pelo foco a dica abre, mas a lista não rola, porque a dica não recebe foco. Leitor de tela lê a lista inteira (o Radix mantém uma cópia oculta completa). Antes desta issue a lista também ficava cortada para quem usa teclado.
- **Ajuda:** "Como ler o Mapa de Conformidade" diz para levar o mouse até a dica e rolar quando a lista é longa.
- **Testes:** `MatrizMapaGrid.test.tsx`, 13 passando; o teste do atraso falha com o atraso em zero, e o da célula vizinha falha com a janela de pulo de volta em 300 ms. As esperas pela dica vão até 2 s (`dicaAberta`), com folga para o CI. O teste da altura (achado do code review) confere as classes que fazem a dica caber na janela: limite de altura no conteúdo, `overflow-y-auto` e `min-h-0` na lista, título `shrink-0` fora dela; falha se qualquer uma sair. O jsdom não calcula layout: a altura real foi conferida no localhost com 35 tipos de teste numa categoria.
- **Sem teste no Playwright** (decisão do code review): a suíte `e2e/` não roda em CI, faz `next build` na mesma `.next` do servidor de desenvolvimento e começa com o banco vazio; uma categoria com 30+ tipos pediria mudar o seed do backend (outra issue). O teste de estrutura cobre a regressão que importa (tirar o limite de altura ou a rolagem).


### 7.61 STC-1080 — Telas da Legalização sem as unidades fora do módulo (STC-1078)

✅ **Concluído na branch.** Parte frontend da STC-1078. Pedido da Nathalya na Semanal de 11/11: Campanhas OPEX, Docagem, TMO Ocupacional e TMO Operações Especiais saem da Legalização por enquanto. O backend (STC-1079) marca as unidades e as tira dos documentos, alertas e exportação; as telas da Legalização pegavam as unidades da lista geral da plataforma e continuariam mostrando as quatro, vazias.

- **Lista por módulo:** `listarUnidades` e `useUnidades` ganharam o parâmetro opcional `modulo` (`"legalizacao"`), que vira `?modulo=legalizacao` e entra na chave do SWR, como a rede. As outras telas (Demandas, Gestão RH, Administração) seguem chamando sem ele e recebem a lista inteira.
- **Onde:** Mapa, Matriz, filtros da Lista, Biblioteca, Exportar situação, cadastro de documento, cadastro em lote e nova versão de regra. As telas que cruzam com as unidades da pessoa (`unidadesDoUsuario`) partem da lista já filtrada, então a unidade fora também não aparece no seletor da coordenação.
- **Deploy:** junto com a STC-1079 ou antes dela. Sozinho, este frontend não muda nada: o backend atual ignora o parâmetro e devolve a lista inteira.
- **Análise de falhas** (sem mudança de código):
  - Nenhuma tela da Legalização chama a lista de unidades por outro caminho: todas passam pelo `useUnidades` com o módulo.
  - **Unidade única pré-escolhida:** nos formulários, a coordenação só tem a unidade pré-escolhida quando tem uma unidade só. Quem tem só unidade fora fica sem o módulo (STC-1079), então o formulário nunca abre já numa unidade fora.
  - **Exportar situação:** "Todas as minhas" não manda ids; o backend recorta pelas unidades visíveis.
  - **Caso aceito (Ponto focal com uma unidade fora e outra dentro):** o seletor de unidade da Lista fica aberto com uma opção só, em vez de travado (`unidadeTravada` conta as unidades do usuário). Os dados aparecem certos. Os pontos focais de Docagem e TMO foram criados só para essas unidades, então o caso não deve existir hoje.
  - **Link antigo** com `?unidade=` de uma unidade fora, ou para um documento dela, abre a Lista vazia ou o aviso de documento não encontrado.
  - **Cache:** o módulo entra na chave do SWR; a lista inteira das outras telas e a da Legalização não se misturam.
- **Conferido no localhost** (backend da STC-1079, Admin Operações Especiais): o Mapa de Operações Especiais mostra só as sete aeroclínicas ("Sem pendência: 7 de 7 unidades").
- **Testes:** `lib/plataforma.test.ts` (novo, 3: sem parâmetros, só a rede, rede e módulo). Depois do merge, a suíte completa (rodada na STC-1032) achou 5 testes do `KanbanFiltros` que conferiam `listarUnidades("opex")`: o hook passou a mandar o módulo como segundo argumento, vazio fora da Legalização. A requisição é a mesma; os testes foram corrigidos na branch da STC-1032. Os testes que conferem a rede pedida no Mapa, nos filtros e no Catálogo passaram a conferir também o módulo. Legalização, Administração da Legalização, hooks e lib: 1032 passando. ESLint e tsc sem erros.

### 7.62 STC-1156 — Gestão de Demandas no celular: arrastar para o lado levava a página para fora da tela

- **Sintoma (produção, Android):** no Kanban, arrastar para o lado deslizava a página inteira (cabeçalho, cartões de resumo, barra de navegação) e deixava uma faixa vazia à direita.
- **Causa:** cada coluna tem um aviso para leitor de tela (`aria-live`, `sr-only`, que é `absolute`). Sem ancestral posicionado dentro do quadro, ele se posicionava pelo `body`, e o da última coluna (Lixeira) ficava a 1054 px em 390 px de tela. O quadro rola as colunas por dentro (`overflow-x-auto`), mas esses avisos escapavam do corte dele: o `body` passava a ter 1054 px de largura. Ele é `overflow: hidden`, mas o navegador ainda o rola (foco, arrastar), e o app inteiro deslizava.
- **Correção:** `relative` na coluna (o aviso fica dentro dela) e no quadro (o que for `absolute` lá dentro rola com ele).
- **Conferido no localhost em 390 px:** a largura do `body` no Gestão de Demandas voltou de 1054 para 390 px, também durante um arrastar de card simulado. Varredura nas outras telas principais (Legalização, Matriz, Gestão RH, Gestão de Manutenção, Unidades, Ocorrências e Administração): todas já com 390 px.
- **Análise de falhas** (sem mudança de código):
  - O `DragOverlay` fica fora do quadro e é `fixed`: o `relative` não muda onde o card arrastado aparece. Os outros `absolute` do Kanban (busca e contador dos filtros) estão fora das colunas.
  - `relative` sem `z-index` não cria contexto de empilhamento: menus e o anel da coluna em foco de drop continuam iguais, e no computador nada muda de lugar.
  - O auto-scroll do dnd-kit rola o elemento de rolagem do documento; com a página na largura da tela, não há o que rolar para o lado.
  - Varredura em 390 px (gestor e técnico): Gestão de Demandas nas abas Unidades e OPEX, Biblioteca, Mapa, Férias, Horas extras, Recorrência e Hub, todas sem contêiner com conteúdo escondido além da largura.
  - **Sem ação:** o gesto lateral começando em cima de um card arrasta o card (decisão da STC-186, `touch-pan-y`); para rolar as colunas, arrasta-se fora dos cards.
- **Testes:** `KanbanColumn.test.tsx` confere que o ancestral posicionado do aviso é a própria coluna. Kanban: 60 passando. ESLint e tsc sem erros.

### 7.63 STC-1045 — Sessão do prestador terceirizado fora do login Google

- **O quê:** primeira sessão do Atlas que não é de usuário. O prestador terceirizado da Gestão de Manutenção entra pelo QR Code da sala com código de acesso e senha (STC-1044) e só vê as telas da ronda.
- **Como convive com o NextAuth:** as telas `/prestador/...` passam pelo middleware sem a sessão do Google (com o mesmo CSP); o token dele fica num cookie httpOnly próprio, lido só por `/api/prestador/*`, que repassa apenas as rotas do módulo. O `api.ts` troca o proxy e o tratamento do 401 quando a página aberta é uma tela do prestador. Nada muda para quem entra com o Google.
- Detalhes em `PLANEJAMENTO_GESTAO_MANUTENCAO.md`, "Como ficou na STC-1045".

### 7.64 STC-1114 — Chamadas repetidas da sessão e das notificações a cada página

- **Sintoma (build de produção, 17/11):** toda página abria com `auth/session` duas vezes e `plataforma/notificacoes/` duas vezes.
- **Notificações:** não era repetição, eram duas consultas. A lista completa e a das não lidas (`?lida=false`) saíam juntas ao abrir a página e de novo a cada 10 s, mas o sino e a aba padrão do menu ("Não lidas") só usam a das não lidas. Agora `useNotificacoes({ todas })` só busca e atualiza a lista completa com o menu aberto na aba "Todas" (com "Carregando…" até chegar). Metade das chamadas ao Django em toda página e na atualização a cada 10 s de cada aba aberta.
- **Sessão:** bug do `next-auth` 5 beta (a 32, a mais nova). Ao montar, o `SessionProvider` busca a sessão pelo `getSession()`, que avisa as outras abas por um `BroadcastChannel` novo (next-auth#11470, para o `getSession()` chamado pelo app atualizar a própria aba). A própria aba escuta num canal com o mesmo nome, recebe o aviso e busca de novo. O mesmo a cada volta para a aba.
  - **Correção** (`patches/next-auth+5.0.0-beta.32.patch`, aplicada pelo `patch-package` no `postinstall`): as buscas do próprio `SessionProvider` (ao montar e ao voltar para a aba) avisam pelo canal de sempre, que não entrega a si mesmo; só as outras abas buscam. O `getSession()` público fica como veio.
  - **Versão fixa:** `next-auth` em `5.0.0-beta.32`, sem `^`. Ao atualizar, conferir se a versão nova ainda busca a sessão duas vezes ao abrir a página: se sim, refazer o patch; se não, apagá-lo. Patch que não aplica falha o `npm install`.
  - **Fora:** passar a sessão pronta pelo layout do servidor (`auth()`): ali o cookie não pode ser regravado, e a renovação do token rotacionaria o refresh sem gravar (ver `renovarTokenBackend.ts`).
- **Testes:** `providers.test.tsx` (sessão buscada uma vez, com um `BroadcastChannel` que segue a regra do navegador: sem o patch, 2 buscas) e `NotificacoesMenu.test.tsx` (lista completa só com o menu aberto em "Todas", e o "Carregando…"). Conferido no Chromium que o aviso por um canal novo chega à própria aba e pelo mesmo canal não. ESLint e tsc sem erros.

### 7.65 STC-1168 — Nomes dos recursos de RH e Manutenção na página da documentação da API (STC-1166)
- `LABEL_RECURSO` (`src/lib/openapi.ts`) ganhou o nome escrito dos 24 recursos que caíam no nome automático, sem acento: os 8 da Gestão RH, os 12 da Gestão de Manutenção, "Lotes de renovação", "Acessos", "Notificações no celular" (`push`) e "Usuário logado" (`me`, que a issue não citava).
- Os 41 recursos com consulta no schema de 01/12 estão num teste (`openapi.test.ts`) que exige nome escrito para todos. O schema vem do backend, outro repositório: recurso novo depois disso aparece num aviso no console em desenvolvimento (`labelRecurso`, uma vez por recurso), e entra na lista do teste junto com o nome.
- Os atalhos do topo vêm das seções do schema, sem lista fixa: as 6 seções aparecem com a STC-1167 no ar.

### 7.66 STC-1173 — Gestão de RH e Manutenção na permissão individual (STC-1172)
- **Formulário (`FormNovaPermissao`):** a ação Configurar entra ao lado de Visualizar e Editar, sempre filtrada pelo que o recurso aceita. O Escopo só oferece os que o recurso aceita (`escopos_suportados`; sem a lista, backend anterior, os quatro): o Catálogo de Manutenção só Global; a Gestão das unidades e os Dados de RH, Global e Unidade. Ao trocar de recurso, um escopo que deixou de valer limpa o campo, para quem concede escolher (o primeiro da lista seria o Global, o mais amplo); se o recurso aceita um só, ele já vem escolhido. Renovar uma permissão com um escopo que o recurso não aceita mais avisa qual era e deixa o campo vazio, mesmo com um escopo só (o único pode ser o Global, mais amplo que o antigo), até quem concede escolher. O Setor também sai quando `administraRedePadrao` chega depois. O erro do campo e o aviso têm `role="alert"` e ficam ligados ao Select por `aria-describedby`.
- **Catálogo de Manutenção sem ser Admin:** quem tem a permissão (`Modulo.configuracoes` com `"catalogo"`) entra em `/admin/permissoes/parametros-manutencao` só com Equipamentos e Tipos de sala, sem os Controles da ronda (`ParametrosManutencaoAdmin soCatalogo`). O título é "Catálogo de Manutenção"; o Coordenador ou o Setor de Legalização que também tenha a permissão escolhe entre os dois catálogos no seletor de seção.
- **Menu:** subitem "Catálogo" na Gestão de Manutenção. Quem tem o catálogo sem acesso ao módulo (`tem_acesso: false`) vê a Manutenção no menu só com ele (`soConfiguracao` em `useModulosNavegacao`, só para configurações com tela fora do módulo: hoje, `"catalogo"`), e o módulo leva direto ao catálogo; as páginas do módulo continuam fechadas (`ExigeAcessoAoModulo`), e um link antigo delas leva ao catálogo em vez de "nenhum módulo".
- **Redirecionamento:** a Administração espera a lista de módulos antes de mandar quem não é Admin embora, porque é ela que diz se há o catálogo.
- **Limite conhecido:** o frontend não sabe em que redes cada módulo vale. O Admin das duas redes que escolhe Operações Especiais para um recurso da Manutenção recebe a mensagem da API (400), em vez de não ver a opção.
- **Testes:** `PermissoesAdmin.test.tsx` (Configurar e escopos por recurso, escopo limpo ao trocar de recurso, aviso ao renovar, catálogo sem ser Admin, com e sem acesso ao módulo, Coordenador com os dois catálogos, Admin com os Controles, concessão, listagem e revogação de Dados de RH) e `ExigeAcessoAoModulo.test.tsx` (link do módulo leva ao catálogo) e `useNavegacao.manutencao.test.tsx` (subitem e módulo só com o catálogo; configuração sem tela não traz o módulo). 502 testes de navegação, layout e Administração passando. ESLint e tsc sem erros. Conferido no celular (390 px) com um usuário de nível 5 sem acesso ao módulo.

### 7.67 STC-1277 — Celular: ajustes do Gabriel na Gestão de Manutenção
- **Painel "Rondas encerradas" (`ResumoDasRondasNoCelular`):** sem cara de semáforo. Barra com realizadas no azul-petróleo (`secondary`), parciais no mesmo tom mais claro e não realizadas em cinza; com o quadro de não realizadas ligado, o cinza escurece para a parte dele se destacar entre as apagadas. Números de realizadas e parciais em cor neutra; vermelho só no número de não realizadas maior que zero.
- **Cartão da ronda (`RondasEmCartoes`):** sem a barra lateral da ronda de hoje (o "hoje" em negrito já a distingue) e sem o horário ("desde 15:19", "08:00 às 08:40"), que continua na tela da ronda e na tabela do computador. A data vem de `dataDaRondaNoCartao` (`ocorrencias/datasNoCartao.ts`): "hoje", "ontem", "amanhã", o dia por extenso até 6 dias de hoje e, mais longe, "04/12" (com o ano só se for outro). As ocorrências seguem com `dataNoCartao`.
- **Não conformidade pendente com o técnico (`NaoConformidadesDaRonda`):** no celular, "Pendente com o técnico" em texto, sem a barra vermelha lateral. A tela é a mesma no computador, que mantém a barra (`sm:`).
- **Testes:** `datasNoCartao.test.ts` (palavras, dia por extenso, data curta, outro ano, virada de ano), `PainelRondas.test.tsx` (cores dos quadros, cartão sem horário nem barra lateral, "ontem") e `NaoConformidadesDaRonda.test.tsx` (pendente em texto, sem barra no celular). Validado com o Gabriel em 11/12.
