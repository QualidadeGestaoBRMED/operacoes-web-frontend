import { CabecalhoDoPrestador } from "@/components/prestador/CabecalhoDoPrestador";

/** Telas do prestador terceirizado (STC-1045): só a ronda, sem o menu do Atlas. */
export default function LayoutDoPrestador({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-svh flex-col bg-background">
      <CabecalhoDoPrestador />
      <main className="min-h-0 flex-1">{children}</main>
    </div>
  );
}
