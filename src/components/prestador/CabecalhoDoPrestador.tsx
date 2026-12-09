"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { COOKIE_NOME_DO_PRESTADOR, rotaDeEntradaDoPrestador } from "@/lib/sessaoDoPrestador";

const ROTA_DE_ENTRADA = rotaDeEntradaDoPrestador();

function nomeDoCookie(): string | null {
  const par = document.cookie
    .split("; ")
    .find((item) => item.startsWith(`${COOKIE_NOME_DO_PRESTADOR}=`));
  if (!par) return null;
  try {
    return decodeURIComponent(decodeURIComponent(par.split("=")[1]));
  } catch {
    return null;
  }
}

/** Cabeçalho das telas do prestador (STC-1045): a barra do topo do Atlas,
 * sem o menu, com o nome de quem entrou e o botão de sair. As telas de
 * entrada não têm cabeçalho: seguem a tela de login. */
export function CabecalhoDoPrestador() {
  const pathname = usePathname();
  const [nome, setNome] = useState<string | null>(null);
  useEffect(() => setNome(nomeDoCookie()), []);

  async function sair() {
    await fetch("/api/prestador/sair", { method: "POST" }).catch(() => undefined);
    window.location.assign(rotaDeEntradaDoPrestador());
  }

  if (pathname.startsWith(ROTA_DE_ENTRADA)) return null;

  return (
    <header className="flex h-16 shrink-0 items-center gap-3 bg-sidebar px-4 text-sidebar-foreground sm:px-6">
      <p className="shrink-0 text-lg font-semibold">Manutenção</p>
      {nome && (
        <div className="ml-auto flex min-w-0 items-center gap-1">
          <span title={nome} className="truncate text-sm font-medium">{nome}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => void sair()}
            className="shrink-0 text-sidebar-foreground hover:bg-sidebar-foreground/10 hover:text-sidebar-foreground"
          >
            <LogOut aria-hidden />
            Sair
          </Button>
        </div>
      )}
    </header>
  );
}
