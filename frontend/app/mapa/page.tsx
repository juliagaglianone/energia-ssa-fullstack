import { MapExplorer } from "@/components/MapExplorer";

export default function MapaPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Mapa Interativo: Salvador e Setores Censitários
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Visualize os 170 bairros de Salvador (contorno destacado em{" "}
          <strong>Beiru / Tancredo Neves</strong> e <strong>Pernambués</strong>
          ) e alterne para os 172 setores censitários internos.
        </p>
      </div>
      <MapExplorer />
    </div>
  );
}
