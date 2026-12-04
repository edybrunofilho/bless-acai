/* =========================================================
   CONFIGURAÇÃO DO SITE — Bless Açaí (edite daqui)
   =========================================================
   Cardápio, preços, WhatsApp, endereço da loja e taxa de entrega.
   Todos os preços abaixo são os do cardápio da Bless Açaí.
   ========================================================= */

const STORE_NAME = 'Bless Açaí';
const STORE_INSTAGRAM = 'bles.sacai';

/* ⚠️ PROVISÓRIO: este é o número que veio do site anterior. Troque pelo
   WhatsApp REAL da Bless Açaí (só dígitos, com DDI 55) antes de publicar.
   Todos os pedidos abrem neste número. */
const WHATSAPP_NUMBER = '5567981663975'; // +55 67 98166-3975

/* ----- Loja (ponto de partida da entrega) -----
   Endereço informado: Rua Raimundo Maranhão Aires, 83, Campo Grande, MS.
   No OpenStreetMap a rua se chama "Rua Raymundo Maranhão Ayres" (bairro
   Vespasiano Martins / Los Angeles) e o número 83 não existe no mapa, então
   a coordenada abaixo é a da rua (aproximação). Se tiver a coordenada exata
   (Google Maps: clique no ponto da loja e copie), troque STORE_LAT/STORE_LON. */
const STORE_ADDRESS = 'Rua Raimundo Maranhão Aires, 83, Campo Grande, MS';
const STORE_LAT = -20.5529164;
const STORE_LON = -54.6367925;
const STORE_GEOCODE_NOTE = 'Coordenada da rua (OpenStreetMap: Rua Raymundo Maranhão Ayres). O número 83 não estava no mapa.';

/* ----- Taxa de entrega por faixa de distância (rota de carro) -----
   ⚠️ PROVISÓRIO: faixas e limite NÃO foram definidos pela Bless Açaí.
   Troque pelos valores reais. ateKm: null = "acima da faixa anterior". */
const FEE_BANDS = [
  { ateKm: 3, valor: 5 },
  { ateKm: 6, valor: 8 },
  { ateKm: null, valor: 10 }
];

/* Distância máxima da loja para entrega automática (km). Acima disso o
   site avisa "fora da área de entrega, combine pelo WhatsApp". PROVISÓRIO. */
const MAX_DELIVERY_KM = 20;

/* ----- Monte o seu açaí: base (tamanho) ----- */
const ACAI_BASES = [
  { id: 'copo-300', nome: 'Copo 300ml', curto: '300ml', preco: 19.99, emoji: '🥤' },
  { id: 'copo-500', nome: 'Copo 500ml', curto: '500ml', preco: 24.99, emoji: '🥤' },
  { id: 'copo-700', nome: 'Copo 700ml', curto: '700ml', preco: 29.99, emoji: '🥤' },
  { id: 'marmita-1kg', nome: 'Marmita 1kg', curto: '1kg', preco: 50.0, emoji: '🍱' }
];

/* Frutas e acompanhamentos: sem preço (nenhum foi informado). */
const ACAI_FRUTAS = [
  { id: 'banana', nome: 'Banana', emoji: '🍌' },
  { id: 'morango', nome: 'Morango', emoji: '🍓' },
  { id: 'uva', nome: 'Uva', emoji: '🍇' }
];

const ACAI_ACOMPANHAMENTOS = [
  { id: 'bala-goma', nome: 'Bala de goma', emoji: '🍬' },
  { id: 'confete', nome: 'Confete', emoji: '🎉' },
  { id: 'ovomaltine', nome: 'Ovomaltine', emoji: '🍫' },
  { id: 'leite-po', nome: 'Leite em pó', emoji: '🥛' },
  { id: 'leite-cond', nome: 'Leite condensado', emoji: '🍯' },
  { id: 'choco-ball', nome: 'Choco ball', emoji: '🟤' },
  { id: 'pacoca', nome: 'Paçoca', emoji: '🥜' }
];

/* Adicionais: únicos que somam ao preço. */
const ACAI_ADICIONAIS = [
  { id: 'kitkat', nome: 'Creme de Kit Kat', preco: 5.0, emoji: '🍫' },
  { id: 'bis', nome: 'Bis', preco: 3.0, emoji: '🍫' },
  { id: 'oreo', nome: 'Bolacha Oreo', preco: 3.0, emoji: '🍪' }
];

/* ----- Shake de Açaí: o cliente escolhe sabor + tamanho ----- */
const SHAKE_TAMANHOS = [
  { id: 'shake-300', ml: 300, preco: 15 },
  { id: 'shake-400', ml: 400, preco: 18 },
  { id: 'shake-500', ml: 500, preco: 20 }
];

const SHAKE_SABORES = [
  {
    id: 'shake-morango',
    nome: 'Mousse de Morango',
    descricao: 'Açaí batidinho com mousse cremosa de morango e calda da fruta.',
    foto: 'img/morango.webp'
  },
  {
    id: 'shake-maracuja',
    nome: 'Mousse de Maracujá',
    descricao: 'O doce do açaí com o azedinho do maracujá, na medida certa.',
    foto: 'img/maracuja.webp'
  },
  {
    id: 'shake-tradicional',
    nome: 'Tradicional',
    descricao: 'Leite em pó e leite condensado: o clássico que todo mundo ama.',
    foto: 'img/tradicional.webp'
  },
  {
    id: 'shake-limao',
    nome: 'Mousse de Limão',
    descricao: 'Refrescante e cremoso, com raspinha de limão por cima.',
    foto: 'img/limao.webp'
  },
  {
    id: 'shake-oreo',
    nome: 'Oreo',
    descricao: 'Pedacinhos de Oreo, chantilly e calda de chocolate.',
    foto: 'img/oreo.webp'
  }
];

/* Itens que o dono pode marcar como "em falta" no painel (aba Estoque). */
const ESTOQUE_GRUPOS = [
  { grupo: 'Tamanhos do açaí', itens: ACAI_BASES },
  { grupo: 'Frutas', itens: ACAI_FRUTAS },
  { grupo: 'Acompanhamentos', itens: ACAI_ACOMPANHAMENTOS },
  { grupo: 'Adicionais', itens: ACAI_ADICIONAIS },
  { grupo: 'Shake de Açaí', itens: SHAKE_SABORES }
];
const ESTOQUE_IDS = ESTOQUE_GRUPOS.reduce((a, g) => a.concat(g.itens.map((i) => i.id)), []);

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    STORE_NAME, STORE_INSTAGRAM, WHATSAPP_NUMBER,
    STORE_ADDRESS, STORE_LAT, STORE_LON, STORE_GEOCODE_NOTE,
    FEE_BANDS, MAX_DELIVERY_KM,
    ACAI_BASES, ACAI_FRUTAS, ACAI_ACOMPANHAMENTOS, ACAI_ADICIONAIS,
    SHAKE_TAMANHOS, SHAKE_SABORES, ESTOQUE_GRUPOS, ESTOQUE_IDS
  };
}
