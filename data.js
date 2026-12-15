// Početni plan — mesečna potrošačka korpa (iz "Potrosacka korpa.xlsx").
// q = količina mesečno, p = cena po jedinici (din), u = jedinica, e = ikonica
window.KORPA_PLAN = [
  { id: 'hemija', name: 'Hemija', e: '🧴', c: '#8b5cf6', items: [
    ['Deterdžent za sudove', 2, 350, 'kom', '🧽'],
    ['Omekšivač', 2, 500, 'kom', '🌸'],
    ['Prašak za veš', 1, 2500, 'kom', '🧺'],
  ]},
  { id: 'hrana', name: 'Hrana', e: '🍝', c: '#f97316', items: [
    ['Jaja', 120, 20, 'kom', '🥚'],
    ['Hleb', 40, 120, 'kom', '🍞'],
    ['Ulje', 5, 210, 'l', '🫒'],
    ['Brašno', 4, 80, 'kg', '🌾'],
    ['Kečap', 4, 160, 'kom', '🍅'],
    ['Majonez', 4, 180, 'kom', '🥚'],
    ['Makaroni', 12, 80, 'kom', '🍝'],
    ['Njoke', 4, 200, 'kom', '🥟'],
    ['Nudle', 3, 200, 'kom', '🍜'],
    ['Mleveno meso', 8, 1000, 'kg', '🥩'],
    ['Piletina', 8, 500, 'kg', '🍗'],
    ['Pile', 4, 450, 'kom', '🐔'],
    ['Kobasice', 8, 800, 'kom', '🌭'],
    ['Salama', 8, 350, 'kom', '🥓'],
    ['Pašteta', 10, 80, 'kom', '🥫'],
    ['Nagetsi', 8, 1000, 'kom', '🍟'],
    ['Tunjevina', 10, 180, 'kom', '🐟'],
    ['Grickalice', 10, 200, 'kom', '🍿'],
    ['Čokolada', 10, 280, 'kom', '🍫'],
    ['Pica', 4, 450, 'kom', '🍕'],
  ]},
  { id: 'mlecni', name: 'Mlečni proizvodi', e: '🥛', c: '#0ea5e9', items: [
    ['ABC sir', 12, 200, 'kom', '🧀'],
    ['Pavlaka', 4, 250, 'kom', '🥣'],
    ['Pavlaka za kuvanje', 4, 200, 'kom', '🫕'],
    ['Jogurt', 12, 240, 'kom', '🍶'],
    ['Mleko', 4, 120, 'l', '🥛'],
  ]},
  { id: 'pice', name: 'Piće', e: '🧃', c: '#14b8a6', items: [
    ['Voda', 90, 55, 'kom', '💧'],
    ['Kisela voda', 12, 80, 'kom', '🫧'],
    ['Sokovi', 10, 260, 'kom', '🧃'],
    ['Cedevita', 1, 600, 'kom', '🍊'],
  ]},
  { id: 'voce', name: 'Voće i povrće', e: '🥦', c: '#22c55e', items: [
    ['Banane', 6, 250, 'kg', '🍌'],
    ['Jabuke', 6, 130, 'kg', '🍎'],
    ['Sezonsko voće', 6, 130, 'kg', '🍑'],
    ['Krompir', 20, 110, 'kg', '🥔'],
    ['Pasulj', 4, 400, 'kg', '🫘'],
    ['Grašak', 4, 200, 'kom', '🌱'],
    ['Crni luk', 4, 60, 'kg', '🧅'],
    ['Beli luk', 1, 400, 'kg', '🧄'],
    ['Salata miks', 4, 120, 'kom', '🥗'],
  ]},
  { id: 'macici', name: 'Mačići', e: '🐱', c: '#ec4899', items: [
    ['Hrana za mačke', 90, 55, 'kom', '🐟'],
    ['Posip', 12, 80, 'kom', '🪣'],
  ]},
];

// Krediti i računi — iznose upisuje korisnik u aplikaciji. [grupa, naziv, ikonica]
window.KORPA_RACUNI = [
  ['krediti', 'Stambeni kredit', '🏠'],
  ['krediti', 'Keš kredit', '💵'],
  ['krediti', 'Kreditna kartica Gold', '💳'],
  ['krediti', 'Kreditna kartica Panter', '💳'],
  ['krediti', 'Održavanje računa', '🏦'],
  ['racuni', 'EPS struja', '⚡'],
  ['racuni', 'Informatika', '🏘️'],
  ['racuni', 'Gas', '🔥'],
  ['racuni', 'MTS', '📞'],
  ['racuni', 'Kasko za auto', '🚗'],
  ['racuni', 'Yettel internet', '📶'],
  ['racuni', 'TV pretplata', '📺'],
];
window.KORPA_RACUNI_EMOJI = ('🏠 💵 💳 🏦 💶 💰 🧾 ⚡ 💡 🔥 💧 🏘️ 🗑️ ♨️ 📞 📱 📶 🌐 📺 🎬 🎵 🚗 ⛽ 🅿️ 🛡️ 🏥 💊 🎓 📚 👶 🏋️ 🐱 ' +
  '🔧 ✈️ 🎁 📦').split(' ');

// Predlog ikonice po ključnoj reči (za nove artikle)
window.KORPA_EMOJI_HINTS = [
  ['mlek', '🥛'], ['jogurt', '🍶'], ['sir', '🧀'], ['kajmak', '🧈'], ['puter', '🧈'], ['maslac', '🧈'],
  ['hleb', '🍞'], ['kifl', '🥐'], ['pecivo', '🥐'], ['jaj', '🥚'], ['meso', '🥩'], ['juneti', '🥩'],
  ['svinj', '🥓'], ['pilet', '🍗'], ['pile', '🐔'], ['riba', '🐟'], ['tunj', '🐟'], ['kobas', '🌭'],
  ['salam', '🥓'], ['šunk', '🥓'], ['pica', '🍕'], ['testenin', '🍝'], ['makaron', '🍝'], ['špaget', '🍝'],
  ['pirinač', '🍚'], ['riž', '🍚'], ['brašn', '🌾'], ['šećer', '🍬'], ['so', '🧂'], ['ulje', '🫒'],
  ['kafa', '☕'], ['čaj', '🍵'], ['sok', '🧃'], ['vod', '💧'], ['pivo', '🍺'], ['vino', '🍷'],
  ['čokolad', '🍫'], ['keks', '🍪'], ['grick', '🍿'], ['čips', '🍿'], ['sladoled', '🍦'], ['med', '🍯'],
  ['banan', '🍌'], ['jabuk', '🍎'], ['krušk', '🍐'], ['pomorandž', '🍊'], ['limun', '🍋'], ['grožđ', '🍇'],
  ['jagod', '🍓'], ['lubenic', '🍉'], ['paradajz', '🍅'], ['krastavac', '🥒'], ['paprik', '🫑'],
  ['krompir', '🥔'], ['šargarep', '🥕'], ['luk', '🧅'], ['beli luk', '🧄'], ['kupus', '🥬'],
  ['salat', '🥗'], ['pasulj', '🫘'], ['kukuruz', '🌽'], ['pečurk', '🍄'],
  ['deterdž', '🧽'], ['sapun', '🧼'], ['šampon', '🧴'], ['pasta za zube', '🪥'], ['četkic', '🪥'],
  ['toalet', '🧻'], ['papir', '🧻'], ['salvet', '🧻'], ['prašak', '🧺'], ['omekš', '🌸'], ['sunđer', '🧽'],
  ['pelen', '👶'], ['tablet', '💊'], ['kapsul', '💊'], ['vitamin', '💊'], ['sirup', '🍯'],
  ['kapi', '💧'], ['sprej', '🧴'], ['krem', '🧴'], ['injekc', '💉'], ['flaster', '🩹'], ['cucl', '🍼'], ['mačk', '🐈'], ['pas', '🐕'], ['posip', '🪣'], ['baterij', '🔋'], ['sijalic', '💡'],
];

window.KORPA_EMOJI_SET = ('🛒 🥛 🧀 🧈 🥚 🍞 🥐 🥖 🥩 🍗 🥓 🌭 🐟 🍤 🍕 🍝 🍜 🍚 🥟 🌾 🫒 🧂 🍬 🍯 ' +
  '☕ 🍵 🧃 💧 🫧 🍺 🍷 🍫 🍪 🍿 🍦 🍌 🍎 🍐 🍊 🍋 🍇 🍓 🍉 🍑 🍅 🥒 🫑 🥔 🥕 🧅 🧄 🥬 🥗 🫘 🌽 🍄 ' +
  '🧽 🧼 🧴 🪥 🧻 🧺 🌸 🪣 👶 🍼 🧷 🐈 🐱 🐕 🐐 💊 💉 🩹 🔋 💡 🎁').split(' ');
