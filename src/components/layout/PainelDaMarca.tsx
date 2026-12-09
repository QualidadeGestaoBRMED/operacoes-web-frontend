import Image from "next/image";

/** Metade esquerda do login, com o degradê e o logo BR MED. Some no
 * celular. Usada também na entrada do prestador. */
export function PainelDaMarca() {
  // background-image via CSS perderia a otimização do next/image (formato
  // automático, srcset responsivo). relative + fill + object-cover dá o
  // visual de bg-cover, com bg-sidebar por trás caso a imagem demore/falhe.
  return (
    <div className="relative hidden w-1/2 flex-col overflow-hidden bg-sidebar p-10 text-sidebar-foreground md:flex">
      {/* Achado (bug reportado pelo usuário): sizes="50vw" otimiza pela
          LARGURA do painel (metade da tela), mas o painel é bem mais alto
          que largo e a imagem-fonte é widescreen (16:9) -- object-cover
          precisa cobrir a ALTURA, não a largura. Num viewport comum
          (ex.: 1440x900), isso pedia uma imagem de ~720x405 pro Next.js
          pra cobrir uma caixa de 720x900: o CSS esticava esse resultado
          2.2x pra cobrir a altura, só que os pixels de verdade continuavam
          na resolução baixa pedida pela largura -- daí o borrão. sizes
          maior força o Next a servir do balde de resolução seguinte
          (até o tamanho real da fonte, 1920px), com folga suficiente pra
          cobrir a altura sem upscale. Sem custo real: a imagem já é
          priority (carrega sempre, sem lazy) e só existe uma instância
          dela na página. */}
      <Image
        src="/brand/degrade-login.webp"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />

      {/* z-10: o Image de fundo acima é position:absolute (fill) -- sem
          isso, ele pintaria por cima do conteúdo estático (regra de
          stacking do CSS: elemento posicionado pinta depois do conteúdo
          estático em fluxo normal, mesmo vindo antes no DOM). */}
      <div className="relative z-10 flex h-full flex-col">
        <Image
          src="/brand/logo-brmed.webp"
          alt="BR MED Saúde Corporativa"
          width={220}
          height={50}
          priority
          className="h-12 w-auto self-start"
        />

        <div className="mt-16">
          {/* p, não h1 -- o h1 de verdade da página fica no painel
              direito; esse painel é decorativo/oculto no mobile. */}
          <p className="text-3xl font-bold">
            Atlas <span className="font-normal">- A Plataforma de Operações da BR MED.</span>
          </p>
          <p className="mt-4 text-lg text-sidebar-foreground/80">
            Processos, indicadores e ações em um só lugar.
          </p>
        </div>
      </div>
    </div>
  );
}
