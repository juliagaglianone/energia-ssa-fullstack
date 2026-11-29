export function DisclaimerBanner() {
  return (
    <div className="border-b border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-950">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 sm:px-2">
        <p>
          <strong className="font-semibold">Nota Metodológica:</strong> O{" "}
          <span className="font-semibold">IEVS</span> é um índice{" "}
          <span className="underline decoration-amber-600">exploratório</span>{" "}
          (não oficial) baseado em dados públicos do IBGE (Censo 2022) e IPEA
          (Atlas IVS 2000–2010). Dados da EPE são estaduais/nacionais e{" "}
          <strong>não devem ser atribuídos diretamente aos bairros</strong>.
        </p>
        <span className="rounded bg-amber-200/70 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-900">
          IBGE 2022 · IPEA · EPE 2025
        </span>
      </div>
    </div>
  );
}
