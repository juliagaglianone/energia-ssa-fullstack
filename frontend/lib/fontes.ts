// Rótulos curtos dos códigos da tabela `fontes`, para exibir a origem de cada
// indicador ao lado do valor (o título completo fica na página de Metodologia).
export const FONTE_ROTULO: Record<string, string> = {
  IBGE_CENSO_2022_BAIRROS: "IBGE · Censo Demográfico",
  IBGE_CENSO_2022_RENDA: "IBGE · Censo (Rendimento)",
  IBGE_CENSO_2022_ENTORNO: "IBGE · Censo (Entorno)",
  IBGE_MALHA_2022: "IBGE · Malha territorial",
  IPEA_ATLAS_IVS: "IPEA · Atlas IVS",
  EPE_ANUARIO_2025: "EPE · Anuário Estatístico",
};

export function fonteRotulo(codigo: string | null | undefined): string {
  if (!codigo) return "—";
  return FONTE_ROTULO[codigo] ?? codigo;
}
