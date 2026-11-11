import api from "./api";
import type { SessaoVerComo } from "./verComo";
import type {
  Acessos,
  Modulo,
  Notificacao,
  Perfil,
  PermissaoUsuario,
  PermissaoUsuarioPayload,
  Rede,
  RespostaPaginada,
  Setor,
  Unidade,
  Usuario,
  UsuarioPayload,
} from "@/types";

// rede opcional (STC-510): sem ela, devolve unidades de qualquer rede --
// só PermissoesAdmin.tsx usa esse fallback hoje (lookup de nome de
// qualquer unidade que uma permissão aponte, inclusive OPEX). Toda tela
// que lista/filtra unidade pra escolher pede rede="padrao" explicitamente,
// pra não misturar unidades de Operações Especiais nela.
// modulo (STC-1080): as telas da Legalização pedem "legalizacao", que tira
// as unidades marcadas como fora da Legalização no backend (STC-1079). As
// outras telas continuam com a lista inteira.
export type ModuloDaListaDeUnidades = "legalizacao";

export async function listarUnidades(
  rede?: Rede,
  modulo?: ModuloDaListaDeUnidades,
): Promise<Unidade[]> {
  const params = { ...(rede ? { rede } : {}), ...(modulo ? { modulo } : {}) };
  const { data } = await api.get<Unidade[]>("/plataforma/unidades/", {
    params: Object.keys(params).length > 0 ? params : undefined,
  });
  return data;
}

export async function listarModulos(): Promise<Modulo[]> {
  const { data } = await api.get<Modulo[]>("/plataforma/modulos/");
  return data;
}

export async function listarPerfis(): Promise<Perfil[]> {
  const { data } = await api.get<Perfil[]>("/plataforma/perfis/");
  return data;
}

// Setor é uma entidade de plataforma (não módulo-scoped por URL, ao contrário
// de tipos-gestao/categorias) -- sem o filtro "modulo", a lista mistura
// setores de QUALQUER módulo (Legalização, Gestão RH etc., já cadastrados na
// sidebar como "em breve"). Achado no review: hoje invisível porque só existe
// 1 setor no banco de dev sem módulo definido, mas quebraria assim que outro
// módulo ganhasse os próprios setores.
export async function listarSetores(moduloId?: number): Promise<Setor[]> {
  const { data } = await api.get<Setor[]>("/plataforma/setores/", {
    params: moduloId ? { modulo: moduloId } : undefined,
  });
  return data;
}

// Dados atuais de quem está logado (cargo, redes, unidade, setor). A sessão
// só os grava no login; ver useAuth.
/** /auth/me/: em "ver como" (STC-789), a pessoa simulada e a sessão. */
export type UsuarioLogado = Usuario & {
  ver_como?: SessaoVerComo | null;
  /**
   * A Novidade mais nova já vista (STC-876); vazia para quem nunca abriu.
   * `null` conta como vazia.
   */
  ultima_novidade_vista?: string | null;
};

export async function obterUsuarioLogado(): Promise<UsuarioLogado> {
  const { data } = await api.get<UsuarioLogado>("/auth/me/");
  return data;
}

// UsuarioViewSet.list era admin-only até o STC-193 -- passou a aceitar
// qualquer usuário com Perfil, já que atribuir responsável também é (mesma
// regra do backend: quem tem acesso de escrita à demanda, não só admin). Sem
// filtro de unidade aqui: o backend permite um usuário sem unidade (admin)
// como responsável de qualquer demanda, e o filtro por unidade é aplicado no
// cliente (ver ResponsavelSection), não na busca.
export async function listarUsuarios(): Promise<Usuario[]> {
  const { data } = await api.get<Usuario[]>("/plataforma/usuarios/", {
    params: { ativo: true },
  });
  return data;
}

// UsuarioViewSet aceita PATCH de Admin Operações (LeituraParaTodosEscritaParaAdminOperacoes);
// a trava contra escalonamento de nível pra Admin Q&G já mora no
// UsuarioSerializer.validate_perfil_id() no backend -- é sempre a fonte de
// verdade real, o client só evita que o admin bata nela sem saber (ver
// GerenciarUsuarios).
export async function atualizarUsuario(id: number, payload: UsuarioPayload): Promise<Usuario> {
  const { data } = await api.patch<Usuario>(`/plataforma/usuarios/${id}/`, payload);
  return data;
}

export async function listarNotificacoes(
  filtros?: { lida?: boolean },
): Promise<RespostaPaginada<Notificacao>> {
  const { data } = await api.get<RespostaPaginada<Notificacao>>("/plataforma/notificacoes/", {
    params: filtros,
  });
  return data;
}

export async function marcarNotificacaoComoLida(id: number): Promise<Notificacao> {
  const { data } = await api.patch<Notificacao>(`/plataforma/notificacoes/${id}/marcar-lida/`);
  return data;
}

export async function marcarTodasNotificacoesComoLidas(): Promise<void> {
  await api.post("/plataforma/notificacoes/marcar-todas-lidas/");
}

// PermissaoUsuarioViewSet (STC-266) -- restrito a Admin Operações/Admin
// Q&G no backend (IsAdminOperacoes); a UI só chega aqui pra quem já passou
// pelo mesmo gate no Sidebar (isAdminOps), mas o backend é sempre quem
// decide de verdade.
export async function listarPermissoes(): Promise<PermissaoUsuario[]> {
  const { data } = await api.get<PermissaoUsuario[]>("/plataforma/permissoes-usuario/");
  return data;
}

export async function criarPermissao(
  payload: PermissaoUsuarioPayload,
): Promise<PermissaoUsuario> {
  const { data } = await api.post<PermissaoUsuario>("/plataforma/permissoes-usuario/", payload);
  return data;
}

// Revogar = desativar, não excluir -- mantém o registro como histórico de
// auditoria de quem teve acesso a quê (mesmo espírito de soft-delete já
// usado em Demanda).
export async function revogarPermissao(id: number): Promise<PermissaoUsuario> {
  const { data } = await api.patch<PermissaoUsuario>(
    `/plataforma/permissoes-usuario/${id}/`,
    { ativo: false },
  );
  return data;
}

// Só faz sentido pra uma permissão SEM data de fim (revogada, nunca teve
// período pra ficar velho) -- reativar diretamente o mesmo registro é
// suficiente, as datas continuam válidas. Com data de fim, a tela nem chama
// isto: abre o formulário de nova permissão pré-preenchido em vez de tentar
// reaproveitar datas já expiradas (ver PermissoesAdmin.tsx).
export async function reativarPermissao(id: number): Promise<PermissaoUsuario> {
  const { data } = await api.patch<PermissaoUsuario>(
    `/plataforma/permissoes-usuario/${id}/`,
    { ativo: true },
  );
  return data;
}

// STC-746: uso diário de quem o Admin administra, de `inicio` até hoje.
export async function listarAcessos(inicio: string): Promise<Acessos> {
  const { data } = await api.get<Acessos>("/plataforma/acessos/", { params: { inicio } });
  return data;
}

// STC-790: começar e sair do "ver como" vão como o próprio Admin, sem o
// cabeçalho da sessão (com ele, seriam escrita em "ver como", recusada).
export async function iniciarVerComo(usuarioId: number): Promise<SessaoVerComo> {
  const { data } = await api.post<SessaoVerComo>(
    "/plataforma/ver-como/",
    { usuario_id: usuarioId },
    { _semVerComo: true },
  );
  return data;
}

// Tempo curto: sair do "ver como" (e da conta) não pode ficar preso numa
// rede pendurada; sem resposta, a sessão vence sozinha no backend.
const TEMPO_PARA_ENCERRAR_MS = 5000;

export async function encerrarVerComo(sessaoId: string): Promise<void> {
  await api.post(`/plataforma/ver-como/${sessaoId}/encerrar/`, null, {
    _semVerComo: true,
    timeout: TEMPO_PARA_ENCERRAR_MS,
  });
}

/** Marca até qual Novidade a pessoa já viu (STC-876). O backend só avança. */
export async function marcarNovidadesComoVistas(ultimaNovidadeVista: string): Promise<string> {
  const { data } = await api.post<{ ultima_novidade_vista: string }>(
    "/auth/me/novidades-vistas/",
    { ultima_novidade_vista: ultimaNovidadeVista },
  );
  return data.ultima_novidade_vista;
}
