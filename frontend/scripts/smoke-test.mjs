// Smoke test: confere se as páginas e os GeoJSONs respondem com o conteúdo esperado.
// Uso:
//   npm run test:smoke                                            -> http://localhost:3000
//   npm run test:smoke -- https://energia-ssa-fullstack.vercel.app -> deploy publicado

const BASE_URL = (
  process.argv[2] ??
  process.env.BASE_URL ??
  "http://localhost:3000"
).replace(/\/$/, "");

const BARRA = "2927408015";
const PITUBA = "2927408122";

// Textos fixos confirmam que a página renderizou; os vindos do banco
// (nomes de bairros, títulos do relatório, fontes) confirmam a conexão com o Supabase.
const PAGES = [
  {
    path: "/",
    expect: [
      "Quadro Comparativo Sintético",
      "38.329",
      /<th[^>]*>Pernambués<\/th>/,
      // Card da EPE usa o último ano do Anuário, igual à página /energia
      /Contexto Estadual \(EPE (<!-- -->)?2025/,
      // Tela 1: fonte e ano visíveis em cada indicador
      "IBGE · Censo (Entorno)",
    ],
  },
  {
    path: `/?bairro=${BARRA}&comparar=${PITUBA}`,
    expect: [
      /<th[^>]*>Barra<\/th>/,
      /<th[^>]*>Pituba<\/th>/,
      new RegExp(`value="${BARRA}" selected`),
    ],
  },
  { path: "/?bairro=codigo-invalido", expect: [/<th[^>]*>Beiru \/ Tancredo Neves<\/th>/] },
  { path: "/mapa", expect: ["Mapa Interativo"] },
  {
    path: "/analise",
    expect: [
      "Top 30 Bairros",
      "Ilha de Maré",
      "bairros-alvo fora do Top 30",
      // Tela 2: diferenças absolutas e percentuais
      "Diferenças entre os territórios",
      "p.p.",
    ],
  },
  {
    path: "/energia",
    expect: [
      "Séries Históricas",
      "Bahia · Baixa Renda",
      // Tela 4: consumidores da Bahia e separação estadual x local
      "Bahia · Consumidores Residenciais",
      "Consumidores Residenciais por Faixa de Consumo",
      "Acesso à energia elétrica nos bairros-alvo",
      "Arenoso / Beiru-Tancredo Neves / Engomadeira",
    ],
  },
  {
    path: "/relatorio",
    expect: [
      "Perfil demográfico",
      "Priorização de intervenções",
      // Relatório comparativo com conclusões e limitações
      "Conclusões",
      "Limitações",
      // Posições de Beiru / TN nos 4 cenários, calculadas da tabela de sensibilidade
      /posições(<!-- -->|\s)*44–51/,
    ],
  },
  {
    path: "/metodologia",
    expect: [
      "Catálogo de Fontes Oficiais",
      "Atlas da Vulnerabilidade Social",
      // Tela 5: datas, arquivos, unidade e período de cada indicador
      "Acesso em: ",
      "Arquivos utilizados",
      "relatorio_qualidade_etl.md",
      "Fonte · Período",
    ],
  },
];

// Conta códigos únicos: bairros insulares (ex.: Ilha dos Frades) têm mais de um polígono.
const GEOJSON = [
  { path: "/geo/salvador_bairros.geojson", key: "codigo_ibge", unicos: 170 },
  { path: "/geo/target_setores.geojson", key: "codigo_setor", unicos: 172 },
];

let failures = 0;

async function check(name, fn) {
  try {
    await fn();
    console.log(`ok     ${name}`);
  } catch (err) {
    failures++;
    console.log(`FALHA  ${name}\n       ${err.message}`);
  }
}

async function get(path, expectedStatus = 200) {
  const res = await fetch(BASE_URL + path);
  if (res.status !== expectedStatus) {
    throw new Error(`status ${res.status} (esperado ${expectedStatus})`);
  }
  return res;
}

console.log(`Smoke test em ${BASE_URL}\n`);

for (const page of PAGES) {
  await check(`GET ${page.path}`, async () => {
    const html = await (await get(page.path)).text();
    for (const expected of page.expect) {
      const found =
        expected instanceof RegExp ? expected.test(html) : html.includes(expected);
      if (!found) throw new Error(`conteúdo esperado não encontrado: ${expected}`);
    }
  });
}

for (const geo of GEOJSON) {
  await check(`GET ${geo.path}`, async () => {
    const json = await (await get(geo.path)).json();
    const total = new Set(json.features?.map((f) => f.properties[geo.key])).size;
    if (total !== geo.unicos) {
      throw new Error(`${total} códigos únicos em ${geo.key} (esperado ${geo.unicos})`);
    }
  });
}

// Sem o worker o mapa carrega só o fundo, sem os polígonos dos bairros
await check("GET /maplibre-gl-worker.mjs (worker do mapa)", async () => {
  const res = await get("/maplibre-gl-worker.mjs");
  const tipo = res.headers.get("content-type") ?? "";
  if (!tipo.includes("javascript")) {
    throw new Error(`content-type "${tipo}" (esperado JavaScript)`);
  }
});

await check("GET /rota-inexistente retorna 404", async () => {
  await get("/rota-inexistente", 404);
});

console.log(
  failures
    ? `\n${failures} verificação(ões) falharam.`
    : "\nTodas as verificações passaram."
);
process.exit(failures ? 1 : 0);
