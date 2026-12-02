"use client";

import Form from "next/form";

export interface BairroOption {
  cd_bairro: string;
  nm_bairro: string;
}

interface BairroSelectorProps {
  bairros: BairroOption[];
  destaques: string[];
  bairroA: string;
  bairroB: string;
}

export function BairroSelector({
  bairros,
  destaques,
  bairroA,
  bairroB,
}: BairroSelectorProps) {
  const alvos = bairros.filter((b) => destaques.includes(b.cd_bairro));
  const demais = bairros.filter((b) => !destaques.includes(b.cd_bairro));

  const options = (
    <>
      <optgroup label="Bairros-alvo">
        {alvos.map((b) => (
          <option key={b.cd_bairro} value={b.cd_bairro}>
            {b.nm_bairro}
          </option>
        ))}
      </optgroup>
      <optgroup label="Demais bairros de Salvador">
        {demais.map((b) => (
          <option key={b.cd_bairro} value={b.cd_bairro}>
            {b.nm_bairro}
          </option>
        ))}
      </optgroup>
    </>
  );

  // A key remonta o formulário quando a URL muda (ex.: voltar no navegador),
  // mantendo os selects sincronizados com os bairros exibidos.
  return (
    <Form
      key={`${bairroA}-${bairroB}`}
      action="/"
      scroll={false}
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
    >
      <label className="flex-1 text-xs font-semibold uppercase tracking-wide text-indigo-700">
        Bairro principal
        <select
          name="bairro"
          defaultValue={bairroA}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
        >
          {options}
        </select>
      </label>
      <label className="flex-1 text-xs font-semibold uppercase tracking-wide text-orange-700">
        Comparar com
        <select
          name="comparar"
          defaultValue={bairroB}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900 shadow-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
        >
          {options}
        </select>
      </label>
      <button
        type="submit"
        className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-800"
      >
        Comparar
      </button>
    </Form>
  );
}
