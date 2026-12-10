import { urlDoBucketR2 } from "./bucketR2";

// Origem do backend, só para imagem e só sem R2 (dev, E2E): lá a imagem da
// planta (STC-1098) vem do próprio backend (`http://localhost:8000/media/...`,
// STC-1100). Formato estrito, como o do bucket: o valor entra direto no
// header, e um ";" abriria diretivas novas (o parser de URL aceita ";" no
// nome do servidor).
const FORMATO_ORIGEM = /^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/i;

// A CSP é montada a cada requisição: o aviso de valor descartado sai uma
// vez só por processo.
let avisouOrigemDescartada = false;

function origemDoBackend(): string | null {
  const valor = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!valor) return null;
  let origem: string | null = null;
  try {
    origem = new URL(valor).origin;
  } catch {
    origem = null;
  }
  if (origem && FORMATO_ORIGEM.test(origem)) return origem;
  // Sem isso, a imagem da planta só falharia na tela, sem pista da causa.
  if (!avisouOrigemDescartada) {
    avisouOrigemDescartada = true;
    console.warn(
      "NEXT_PUBLIC_API_URL fora do formato esperado: a imagem vinda do backend não foi liberada na CSP (img-src).",
    );
  }
  return null;
}

// Nonce gerado por requisição (consumido em auth.ts, callback authorized) --
// não dá pra gerar isso em next.config.ts: headers() lá é estático,
// resolvido uma vez no build/start, incompatível com um valor aleatório por
// requisição. Ver https://nextjs.org/docs/app/guides/content-security-policy:
// setar o header Content-Security-Policy nos headers da REQUISIÇÃO (não só
// da resposta) é como o Next.js detecta e aplica o nonce sozinho nos scripts
// inline que ele mesmo injeta (hidratação/streaming de RSC) -- só o header
// da resposta não basta pra esses scripts internos.
export function construirCsp(nonce: string): string {
  // Bucket do R2 (src/lib/bucketR2.ts): envio e pré-visualização de arquivo
  // direto do navegador, em connect-src e frame-src.
  const bucket = urlDoBucketR2();
  const comBucket = (diretiva: string) => (bucket ? `${diretiva} ${bucket}` : diretiva);
  // Imagem de arquivo enviado (planta da unidade, foto de início): do bucket,
  // por URL assinada; sem R2, do backend. Com bucket, o backend nunca entra.
  const origemDasImagens = bucket ?? origemDoBackend();
  return [
    "default-src 'self'",
    // Achado no code review do Tech Lead (STC-239): 'unsafe-inline' reduzia
    // bastante o valor da CSP contra XSS -- migrado pra nonce.
    `script-src 'self' 'nonce-${nonce}'`,
    // style-src continua com 'unsafe-inline' de propósito -- nonce não cobre
    // o atributo style="" inline (só <style nonce>, regra do próprio CSP;
    // cobrir isso precisaria de 'unsafe-hashes' com hash pré-calculado por
    // valor, inviável pra cor de etiqueta/largura que são dinâmicas em
    // runtime). App usa style={{...}} de verdade em alguns componentes
    // (DemandaCard, KanbanColumn, SeletorEtiquetas, ModuleTile).
    "style-src 'self' 'unsafe-inline'",
    // O avatar do Google na Topbar (googleusercontent.com), os assets locais
    // e a imagem de arquivo enviado (planta da unidade, STC-1098): do bucket
    // ou, sem R2, do backend (origemDasImagens, acima). Nenhum data:/blob:.
    origemDasImagens
      ? `img-src 'self' https://*.googleusercontent.com ${origemDasImagens}`
      : "img-src 'self' https://*.googleusercontent.com",
    // Geist Mono via next/font/google se auto-hospeda no build -- nenhum
    // request pra fonts.googleapis.com/fonts.gstatic.com em runtime.
    "font-src 'self'",
    // Todo fetch do client passa pelo proxy same-origin em /api/backend
    // (src/lib/api.ts, baseURL relativo) -- 'self' basta, fora o envio
    // direto de arquivo ao bucket (comBucket, acima). Login é redirect
    // de página inteira via NextAuth (sem Google Identity Services no
    // browser); troca de id_token por token do backend roda server-side,
    // no callback jwt, nunca no client.
    comBucket("connect-src 'self'"),
    // Achado no code review do Tech Lead (STC-239): baseline de CSP mesmo
    // sem uso de <object>/<embed>/<applet> hoje (conferido) -- fecha
    // superfície de conteúdo plugin/embeddable legado.
    "object-src 'none'",
    // Explícito em vez de herdar de default-src implicitamente. "self blob:"
    // (não mais 'none', achado testando a Biblioteca de Documentos, STC-416):
    // o preview de PDF embeda um <iframe src="blob:..."> montado no client a
    // partir de bytes já buscados via /api/media (proxy same-origin) -- sem
    // "blob:" aqui, o frame-src bloqueia a própria blob URL que a página
    // criou, mesmo sendo conteúdo 100% local. Esse é o caminho sem R2 (dev,
    // E2E); com R2, o preview embeda a URL assinada do PDF direto do bucket
    // (comBucket, acima). Nenhuma outra origem.
    comBucket("frame-src 'self' blob:"),
    // Ler QR Code (STC-1217): sem o leitor nativo do navegador (o Safari do
    // iPhone não tem), a biblioteca decodifica num worker criado de uma blob
    // URL montada pela própria página. Sem "blob:", a câmera abre e nunca lê.
    // Só a página cria essa URL, e script de fora segue barrado pelo nonce.
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export function gerarNonce(): string {
  return Buffer.from(crypto.randomUUID()).toString("base64");
}
