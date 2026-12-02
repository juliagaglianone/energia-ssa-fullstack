"use client";

import { useEffect, useRef, useState } from "react";
import {
  Map as MapLibreMap,
  NavigationControl,
  setWorkerUrl,
  type ExpressionSpecification,
} from "maplibre-gl";
import { fmtBrl, fmtInt, fmtNum } from "@/lib/format";

type LayerMode = "bairros" | "setores";

interface MetricOption {
  key: string;
  label: string;
  max: number;
  min: number;
  unit: string;
  invert?: boolean;
  setorSupported?: boolean;
}

const METRICS: MetricOption[] = [
  {
    key: "ievs_base",
    label: "IEVS Exploratório Base (40/30/30)",
    min: 0.2,
    max: 0.75,
    unit: "índice",
    setorSupported: true,
  },
  {
    key: "ievs_economico",
    label: "IEVS Ênfase Renda (60/20/20)",
    min: 0.25,
    max: 0.85,
    unit: "índice",
    setorSupported: true,
  },
  {
    key: "ievs_urbano_termico",
    label: "IEVS Ênfase Urbano-Térmica (25/25/50)",
    min: 0.15,
    max: 0.7,
    unit: "índice",
    setorSupported: true,
  },
  {
    key: "V06006",
    label: "Renda Mediana do Responsável (R$)",
    min: 1000,
    max: 8000,
    unit: "R$",
    invert: true,
    setorSupported: true,
  },
  {
    key: "pct_sem_arborizacao",
    label: "Domicílios sem Arborização (%)",
    min: 10,
    max: 98,
    unit: "%",
    setorSupported: false,
  },
  {
    key: "pct_coleta_lixo_direta",
    label: "Coleta Direta de Lixo (%)",
    min: 5,
    max: 98,
    unit: "%",
    invert: true,
    setorSupported: false,
  },
];

// Sequential purple-orange palette (colorblind-friendly)
const PALETTE = ["#fef0d9", "#fdcc8a", "#fc8d59", "#d7301f", "#7f0000"];

function fmtLegenda(m: MetricOption, v: number): string {
  if (m.unit === "R$") return `R$ ${fmtInt(v)}`;
  if (m.unit === "%") return `${fmtInt(v)}%`;
  return fmtNum(v, 2);
}

export function MapExplorer() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);

  const [mode, setMode] = useState<LayerMode>("bairros");
  const [metricKey, setMetricKey] = useState<string>("ievs_base");
  const [hovered, setHovered] = useState<Record<string, unknown> | null>(null);
  const [loaded, setLoaded] = useState(false);

  const activeMetric =
    METRICS.find((m) => m.key === metricKey) || METRICS[0];

  function buildColorExpression(m: MetricOption): ExpressionSpecification {
    const step = (m.max - m.min) / 4;
    const colors = m.invert ? [...PALETTE].reverse() : PALETTE;
    return [
      "case",
      ["==", ["get", m.key], null],
      "#e2e8f0",
      [
        "interpolate",
        ["linear"],
        ["coalesce", ["get", m.key], m.min],
        m.min,
        colors[0],
        m.min + step,
        colors[1],
        m.min + step * 2,
        colors[2],
        m.min + step * 3,
        colors[3],
        m.max,
        colors[4],
      ],
    ] as unknown as ExpressionSpecification;
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // O MapLibre 6 procura o worker ao lado do próprio bundle, que não existe
    // depois do empacotamento do Next. scripts/copy-maplibre-worker.mjs copia o
    // arquivo para public/ antes do dev e do build.
    setWorkerUrl("/maplibre-gl-worker.mjs");

    const map = new MapLibreMap({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            maxzoom: 16,
            attribution: "Tiles &copy; Esri",
          },
        },
        layers: [{ id: "osm", type: "raster", source: "osm" }],
      },
      center: [-38.47, -12.94],
      zoom: 11.4,
    });

    map.addControl(new NavigationControl(), "top-right");

    map.on("load", async () => {
      const [bRes, sRes] = await Promise.all([
        fetch("/geo/salvador_bairros.geojson"),
        fetch("/geo/target_setores.geojson"),
      ]);
      const [bData, sData] = await Promise.all([bRes.json(), sRes.json()]);

      map.addSource("bairros", { type: "geojson", data: bData });
      map.addSource("setores", { type: "geojson", data: sData });

      map.addLayer({
        id: "bairros-fill",
        type: "fill",
        source: "bairros",
        paint: {
          "fill-color": buildColorExpression(METRICS[0]),
          "fill-opacity": 0.72,
        },
      });

      map.addLayer({
        id: "bairros-line",
        type: "line",
        source: "bairros",
        paint: {
          "line-color": [
            "case",
            ["boolean", ["get", "is_target"], false],
            "#312e81",
            "#475569",
          ],
          "line-width": [
            "case",
            ["boolean", ["get", "is_target"], false],
            2.5,
            0.6,
          ],
        },
      });

      map.addLayer({
        id: "setores-fill",
        type: "fill",
        source: "setores",
        layout: { visibility: "none" },
        paint: {
          "fill-color": buildColorExpression(METRICS[0]),
          "fill-opacity": 0.8,
        },
      });

      map.addLayer({
        id: "setores-line",
        type: "line",
        source: "setores",
        layout: { visibility: "none" },
        paint: {
          "line-color": "#1e293b",
          "line-width": 0.8,
        },
      });

      map.on("mousemove", "bairros-fill", (e) => {
        if (e.features && e.features[0]) {
          map.getCanvas().style.cursor = "pointer";
          setHovered(e.features[0].properties as Record<string, unknown>);
        }
      });
      map.on("mouseleave", "bairros-fill", () => {
        map.getCanvas().style.cursor = "";
      });

      map.on("mousemove", "setores-fill", (e) => {
        if (e.features && e.features[0]) {
          map.getCanvas().style.cursor = "pointer";
          setHovered(e.features[0].properties as Record<string, unknown>);
        }
      });
      map.on("mouseleave", "setores-fill", () => {
        map.getCanvas().style.cursor = "";
      });

      map.on("click", "bairros-fill", (e) => {
        const props = e.features?.[0]?.properties;
        if (props?.is_target) {
          setMode("setores");
        }
      });

      setLoaded(true);
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;

    const showBairros = mode === "bairros";
    map.setLayoutProperty(
      "bairros-fill",
      "visibility",
      showBairros ? "visible" : "none"
    );
    map.setLayoutProperty(
      "bairros-line",
      "visibility",
      showBairros ? "visible" : "none"
    );
    map.setLayoutProperty(
      "setores-fill",
      "visibility",
      showBairros ? "none" : "visible"
    );
    map.setLayoutProperty(
      "setores-line",
      "visibility",
      showBairros ? "none" : "visible"
    );

    if (showBairros) {
      map.flyTo({ center: [-38.47, -12.94], zoom: 11.4, duration: 700 });
    } else {
      if (!activeMetric.setorSupported) {
        setMetricKey("ievs_base");
      }
      map.flyTo({ center: [-38.458, -12.963], zoom: 13.7, duration: 900 });
    }
  }, [mode, loaded, activeMetric.setorSupported]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const expr = buildColorExpression(activeMetric);
    map.setPaintProperty("bairros-fill", "fill-color", expr);
    if (activeMetric.setorSupported) {
      map.setPaintProperty("setores-fill", "fill-color", expr);
    }
  }, [activeMetric, loaded]);

  const availableMetrics =
    mode === "setores" ? METRICS.filter((m) => m.setorSupported) : METRICS;

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode("bairros")}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              mode === "bairros"
                ? "bg-indigo-700 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            170 Bairros de Salvador
          </button>
          <button
            type="button"
            onClick={() => setMode("setores")}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              mode === "setores"
                ? "bg-indigo-700 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            172 Setores (Beiru/TN &amp; Pernambués)
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="metric-select"
            className="text-xs font-semibold text-slate-600"
          >
            Camada:
          </label>
          <select
            id="metric-select"
            value={metricKey}
            onChange={(e) => setMetricKey(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
          >
            {availableMetrics.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Map + Info Panel */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="relative h-[540px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm lg:col-span-2">
          <div ref={containerRef} className="h-full w-full" />
          <div className="absolute bottom-3 left-3 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-[11px] shadow">
            <p className="font-semibold text-slate-800">{activeMetric.label}</p>
            {/* Cores na mesma ordem da escala do mapa: do menor (esquerda) ao maior valor */}
            <div className="mt-1 flex items-center gap-1.5">
              <span className="font-mono text-slate-500">
                ≤ {fmtLegenda(activeMetric, activeMetric.min)}
              </span>
              {(activeMetric.invert ? [...PALETTE].reverse() : PALETTE).map(
                (c) => (
                  <span
                    key={c}
                    className="inline-block h-3 w-5 rounded-sm border border-slate-300"
                    style={{ backgroundColor: c }}
                  />
                )
              )}
              <span className="font-mono text-slate-500">
                ≥ {fmtLegenda(activeMetric, activeMetric.max)}
              </span>
            </div>
            <p className="mt-1 text-slate-500">
              Tons escuros = maior vulnerabilidade relativa · cinza = sem dado
            </p>
            <p className="text-slate-400">
              Fonte: IBGE, Censo 2022 (malha e agregados por bairro/setor)
            </p>
          </div>
        </div>

        {/* Details panel */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
            Inspeção Territorial
          </h2>
          {!hovered ? (
            <p className="mt-4 text-sm text-slate-600">
              Passe o cursor sobre um bairro ou setor censitário para visualizar
              os indicadores. Clique em <strong>Beiru / Tancredo Neves</strong>{" "}
              ou <strong>Pernambués</strong> para aproximar nos 172 setores.
            </p>
          ) : (
            <div className="mt-4 space-y-3 text-sm">
              <div>
                <p className="text-base font-bold text-slate-900">
                  {String(hovered.nome || hovered.bairro_nome || "Território")}
                </p>
                <p className="font-mono text-xs text-slate-500">
                  Código:{" "}
                  {String(hovered.codigo_ibge || hovered.codigo_setor || "—")}
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3 text-xs">
                <div>
                  <dt className="text-slate-500">População</dt>
                  <dd className="font-semibold text-slate-900">
                    {fmtInt(Number(hovered.v0001))}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Domicílios (DPPO)</dt>
                  <dd className="font-semibold text-slate-900">
                    {fmtInt(Number(hovered.v0007))}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Renda Mediana</dt>
                  <dd className="font-semibold text-slate-900">
                    {fmtBrl(Number(hovered.V06006))}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Renda Média</dt>
                  <dd className="font-semibold text-slate-900">
                    {fmtBrl(Number(hovered.V06004))}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">IEVS Base (Explor.)</dt>
                  <dd className="font-semibold text-indigo-700">
                    {fmtNum(Number(hovered.ievs_base), 3)}
                  </dd>
                </div>
                {hovered.ievs_rank_salvador !== undefined && (
                  <div>
                    <dt className="text-slate-500">Ranking Salvador</dt>
                    <dd className="font-semibold text-slate-900">
                      #{fmtInt(Number(hovered.ievs_rank_salvador))} / 170
                    </dd>
                  </div>
                )}
                {hovered.pct_sem_arborizacao !== undefined && (
                  <div>
                    <dt className="text-slate-500">Sem Arborização</dt>
                    <dd className="font-semibold text-slate-900">
                      {fmtNum(Number(hovered.pct_sem_arborizacao), 1)}%
                    </dd>
                  </div>
                )}
                {hovered.pct_coleta_lixo_direta !== undefined && (
                  <div>
                    <dt className="text-slate-500">Coleta Direta</dt>
                    <dd className="font-semibold text-slate-900">
                      {fmtNum(Number(hovered.pct_coleta_lixo_direta), 1)}%
                    </dd>
                  </div>
                )}
              </dl>
              <p className="rounded-lg bg-amber-50 p-2.5 text-[11px] text-amber-900">
                IEVS é índice exploratório de priorização relativa (não oficial).
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
