"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Mesmo padrão da API dos indicadores: os últimos 30 dias, hoje incluído. */
export const DIAS_DO_PADRAO = 30;
export const PERIODO_MAXIMO_DIAS = 366;

export function numeroDaUrl(valor: string | null): number | null {
  if (!valor || !/^\d+$/.test(valor)) return null;
  return Number(valor);
}

export function dataDaUrl(valor: string | null): string | null {
  return valor && /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : null;
}

function diasEntre(de: string, ate: string): number {
  const [a1, m1, d1] = de.split("-").map(Number);
  const [a2, m2, d2] = ate.split("-").map(Number);
  return (Date.UTC(a2, m2 - 1, d2) - Date.UTC(a1, m1 - 1, d1)) / 86_400_000;
}

/** O que impede o período de ir para a API, ou nulo. */
export function erroDoPeriodo(dataDe: string, dataAte: string): string | null {
  if (!dataDe || !dataAte) return "Informe as duas datas.";
  if (dataAte < dataDe) return "A data final vem depois da inicial.";
  if (diasEntre(dataDe, dataAte) > PERIODO_MAXIMO_DIAS) {
    return `Escolha um período de até ${PERIODO_MAXIMO_DIAS} dias.`;
  }
  return null;
}

/** Data do filtro de período, com o rótulo dentro da caixa. */
export function CampoDeData({
  id,
  rotulo,
  valor,
  onChange,
  invalido,
}: {
  id: string;
  rotulo: string;
  valor: string;
  onChange: (valor: string) => void;
  invalido: boolean;
}) {
  return (
    <div
      className={cn(
        "flex h-8 w-[calc(50%-6px)] items-center gap-1.5 rounded-md border border-input bg-transparent px-3 shadow-xs sm:w-auto",
        invalido && "border-destructive",
      )}
    >
      <Label htmlFor={id} className="shrink-0 text-xs whitespace-nowrap text-muted-foreground">
        {rotulo}
      </Label>
      <Input
        id={id}
        type="date"
        value={valor}
        onChange={(evento) => onChange(evento.target.value)}
        aria-invalid={invalido || undefined}
        className="h-full w-full min-w-0 border-0 bg-transparent p-0 text-xs shadow-none focus-visible:ring-0 aria-invalid:ring-0"
      />
    </div>
  );
}
