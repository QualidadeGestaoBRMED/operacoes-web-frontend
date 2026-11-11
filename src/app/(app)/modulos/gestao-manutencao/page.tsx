import { redirect } from "next/navigation";

// A entrada do módulo será a tela Rondas (STC-1035). Até ela existir, a
// entrada é a tela Unidades.
export default function GestaoManutencaoPage() {
  redirect("/modulos/gestao-manutencao/unidades");
}
