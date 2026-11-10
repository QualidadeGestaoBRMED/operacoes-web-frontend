import { ExigeAcessoAoModulo } from "@/components/layout/ExigeAcessoAoModulo";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ExigeAcessoAoModulo codigo="gestao-manutencao">{children}</ExigeAcessoAoModulo>;
}
