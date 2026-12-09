"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { AvatarUsuario } from "@/components/AvatarUsuario";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { COOKIE_NOME_DO_PRESTADOR, rotaDeEntradaDoPrestador } from "@/lib/sessaoDoPrestador";
import { iniciaisDe } from "@/lib/utils";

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
 * sem o menu lateral: as iniciais e o nome de quem entrou, com o Sair no
 * menu, como na barra das telas internas. As telas de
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
      <p className="truncate text-lg font-semibold">Gestão de Manutenção</p>
      {nome && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Olá, ${nome}`}
              className="ml-auto flex min-w-0 shrink-0 items-center gap-2 rounded-md px-1.5 py-1 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-foreground/10 sm:max-w-[50%]"
            >
              <AvatarUsuario
                iniciais={iniciaisDe(nome)}
                className="bg-sidebar-primary text-sidebar-primary-foreground"
              />
              <span className="hidden truncate sm:inline" aria-hidden="true">
                Olá, <strong>{nome}</strong>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => void sair()}>
              <LogOut className="size-4" />
              Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </header>
  );
}
