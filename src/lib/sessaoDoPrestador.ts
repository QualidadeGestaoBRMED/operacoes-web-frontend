// Sessão do prestador terceirizado (STC-1045). O token do backend fica num
// cookie httpOnly, que só as rotas /api/prestador leem: a JS do navegador
// nunca o vê, como o token do usuário em /api/backend. O nome, que não é
// segredo, vai num cookie legível, para o cabeçalho das telas do prestador.

export const COOKIE_TOKEN_DO_PRESTADOR = "atlas_prestador";
export const COOKIE_NOME_DO_PRESTADOR = "atlas_prestador_nome";

/** As telas do prestador, fora do menu do Atlas. */
export const ROTA_DO_PRESTADOR = "/prestador";

export function rotaDeEntradaDoPrestador(sala?: string | null): string {
  return sala
    ? `${ROTA_DO_PRESTADOR}/entrar?sala=${encodeURIComponent(sala)}`
    : `${ROTA_DO_PRESTADOR}/entrar`;
}

export function rotaDaSalaDoPrestador(codigo: string): string {
  return `${ROTA_DO_PRESTADOR}/sala/${encodeURIComponent(codigo)}`;
}

export function rotaDaInspecaoDoPrestador(id: number): string {
  return `${ROTA_DO_PRESTADOR}/inspecoes/${id}`;
}

/** No navegador: a página aberta é uma das telas do prestador. */
export function emTelaDoPrestador(): boolean {
  return (
    typeof window !== "undefined" &&
    (window.location.pathname === ROTA_DO_PRESTADOR ||
      window.location.pathname.startsWith(`${ROTA_DO_PRESTADOR}/`))
  );
}
