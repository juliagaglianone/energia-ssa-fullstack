// Copia o worker do MapLibre para public/, onde o mapa o carrega
// (ver setWorkerUrl em components/MapExplorer.tsx). Roda antes do dev e do
// build para manter o worker na mesma versão do pacote instalado.
import { copyFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const pacote = dirname(require.resolve("maplibre-gl/package.json"));
const origem = join(pacote, "dist", "maplibre-gl-worker.mjs");
const destino = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "maplibre-gl-worker.mjs");

copyFileSync(origem, destino);
console.log(`Worker do MapLibre copiado para ${destino}`);
