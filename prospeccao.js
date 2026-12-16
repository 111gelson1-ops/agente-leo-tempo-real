// Prospecção gratuita (OpenStreetMap/Overpass), sem cartão e sem chave paga.
// Busca empresas por nicho numa cidade e devolve nome, telefone e se tem site.
const CIDADES = {
  'campo maior': { lat: -4.8269, lon: -42.1697 },
  'teresina': { lat: -5.0892, lon: -42.8016 },
  'piripiri': { lat: -4.2728, lon: -41.7764 },
  'altos': { lat: -5.0361, lon: -42.4597 },
  'uniao': { lat: -4.5869, lon: -42.8639 },
  'união': { lat: -4.5869, lon: -42.8639 },
};
const NICHOS = [
  [/barbear|barbeiro|cabelo/, '["shop"="hairdresser"]'],
  [/sal[aã]o|beleza|est[eé]tica|unha|manicure/, '["shop"~"beauty|hairdresser"]'],
  [/restaurante|lanchonete|pizzaria|comida|a[cç]a[ií]/, '["amenity"~"restaurant|fast_food|cafe"]'],
  [/academia|fitness|crossfit/, '["leisure"="fitness_centre"]'],
  [/farm[aá]cia|drogaria/, '["amenity"="pharmacy"]'],
  [/loja|roupa|boutique|moda/, '["shop"~"clothes|boutique|fashion"]'],
  [/mercado|supermercado|mercearia/, '["shop"~"supermarket|convenience"]'],
  [/oficina|mec[aâ]nica|auto/, '["shop"="car_repair"]'],
  [/odonto|dentista/, '["amenity"="dentist"]'],
  [/nutri/, '["healthcare"~"nutrition|dietitian"]'],
  [/cl[ií]nica|m[eé]dic|sa[uú]de|hospital|consult[oó]rio/, '["amenity"~"clinic|doctors|hospital"]'],
  [/imobili|im[oó]vel|corretor/, '["office"="estate_agent"]'],
  [/advogad|advocacia|jur[ií]dico/, '["office"="lawyer"]'],
  [/contabil|contador/, '["office"="accountant"]'],
  [/escola|curso|idioma/, '["amenity"~"school|language_school"]'],
  [/pet|veterin/, '["shop"="pet"]'],
  [/hotel|pousada/, '["tourism"~"hotel|guest_house"]'],
];

async function buscarEmpresas(nicho, cidade) {
  const chaveCidade = String(cidade || 'Campo Maior').trim().toLowerCase();
  const centro = CIDADES[chaveCidade] || CIDADES['campo maior'];
  const filtro = (NICHOS.find(([re]) => re.test(String(nicho || '').toLowerCase())) || [])[1];
  const seletor = filtro || `["name"~"${String(nicho || '').replace(/["\\]/g, '')}",i]`;
  const consulta = `[out:json][timeout:25];(node${seletor}(around:20000,${centro.lat},${centro.lon});way${seletor}(around:20000,${centro.lat},${centro.lon}););out center tags 30;`;
  const servidores = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass.nchc.org.tw/api/interpreter',
  ];
  let dados = null;
  for (const url of servidores) {
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'agente-leo/1.0' },
        body: 'data=' + encodeURIComponent(consulta),
      });
      if (!resp.ok) continue;
      const texto = await resp.text();
      dados = JSON.parse(texto);
      break;
    } catch { dados = null; }
  }
  if (!dados) throw new Error('busca gratuita indisponível agora');
  const vistas = new Set();
  const empresas = [];
  for (const el of dados.elements || []) {
    const t = el.tags || {};
    if (!t.name || vistas.has(t.name.toLowerCase())) continue;
    vistas.add(t.name.toLowerCase());
    empresas.push({
      nome: t.name,
      telefone: t.phone || t['contact:phone'] || t['contact:mobile'] || null,
      site: t.website || t['contact:website'] || null,
      endereco: [t['addr:street'], t['addr:housenumber'], t['addr:suburb']].filter(Boolean).join(', ') || null,
    });
  }
  // Quem não tem site vem primeiro: é o cliente ideal da Olivia.
  empresas.sort((a, b) => (a.site ? 1 : 0) - (b.site ? 1 : 0));
  return empresas.slice(0, 12);
}

module.exports = { buscarEmpresas };
