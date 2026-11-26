"use client";

import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { COOKIE_NOME_DO_PRESTADOR, rotaDeEntradaDoPrestador } from "@/lib/sessaoDoPrestador";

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

/** Cabeçalho das telas do prestador (STC-1045): sem o menu do Atlas, com o
 * nome de quem entrou e o botão de sair. */
export function CabecalhoDoPrestador() {
  const [nome, setNome] = useState<string | null>(null);
  useEffect(() => setNome(nomeDoCookie()), []);

  async function sair() {
    await fetch("/api/prestador/sair", { method: "POST" }).catch(() => undefined);
    window.location.assign(rotaDeEntradaDoPrestador());
  }

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4">
      <div className="min-w-0">
        <p className="text-[15px] font-bold text-primary">Atlas · Manutenção</p>
        {nome && <p className="truncate text-[12px] text-muted-foreground">{nome}</p>}
      </div>
      {nome && (
        <Button type="button" variant="ghost" size="sm" onClick={() => void sair()}>
          <LogOut aria-hidden />
          Sair
        </Button>
      )}
    </header>
  );
}
