// Upa Grana — criaturas originais em pixel art.
// Cada sprite é desenhado pela metade esquerda (a última coluna é o centro) e espelhado.
// Letras: b corpo · l luz · d sombra · a destaque · e olho · w brilho · g ouro · . vazio
// O contorno é gerado automaticamente em volta dos pixels preenchidos.

export const PALETAS = {
  reserva:     { b: "#6f86b8", l: "#a9c0ee", d: "#3e4f7e", a: "#5ff0ff", e: "#ffe066", w: "#ffffff", g: "#ffd34d", o: "#141a38" },
  rendafixa:   { b: "#25aebd", l: "#8ff3f0", d: "#13697a", a: "#ffd34d", e: "#10142e", w: "#ffffff", g: "#ffd34d", o: "#0b2733" },
  acoes:       { b: "#ff6a2b", l: "#ffd34d", d: "#b02a17", a: "#fff4b0", e: "#2a0a05", w: "#ffffff", g: "#ffe066", o: "#3a0c05" },
  fiis:        { b: "#d49a4a", l: "#f6d38b", d: "#8a5a26", a: "#ffd34d", e: "#3cf0ff", w: "#ffffff", g: "#ffe066", o: "#2e1a08" },
  exterior:    { b: "#9a7bff", l: "#d6c8ff", d: "#5b3fc4", a: "#7ff7ff", e: "#ffffff", w: "#ffffff", g: "#ffd34d", o: "#1c1240" },
  previdencia: { b: "#5aa83c", l: "#a6e36a", d: "#2f6a24", a: "#8a5a2b", e: "#ffe066", w: "#ffffff", g: "#ff8fc8", o: "#132a0e" },
  cripto:      { b: "#e0399a", l: "#ff9ad5", d: "#7a1458", a: "#59ff9c", e: "#59ff9c", w: "#ffffff", g: "#59ff9c", o: "#2a0620" },
  sonhos:      { b: "#f4f0ff", l: "#ffffff", d: "#b9a8f0", a: "#ff9ad5", e: "#5b3fc4", w: "#ffffff", g: "#ffd34d", o: "#2c2160" }
};

// [estágio 0, 1, 2] — metade esquerda, centro na última coluna
export const DESENHOS = {
  reserva: [
    [
      "...ddd",
      "..dbll",
      ".dbbll",
      ".dbbbb",
      "dbewbb",
      "dbbbbb",
      ".dbbaa",
      "dd.dbb",
      "...dbb",
      "..dd.d"
    ],
    [
      ".....ddd",
      "....dbll",
      "...dbbll",
      "...dewbb",
      "...dbbbb",
      ".ddddbbb",
      "dbblldbb",
      "dbbbbdab",
      "dbbbbdaa",
      ".dbbddbb",
      ".ddd.dbb",
      "....dbbb",
      "....dbdd",
      "...ddd.."
    ],
    [
      "........a.a",
      ".......aaaa",
      ".......dddd",
      "......dbbll",
      "......dbbll",
      "......dewbb",
      "......dbbbb",
      "..ddddddbbb",
      ".dbblllddbb",
      "dbbbbbbdaaa",
      "dbbbbbbdawa",
      "dbbddbbdaab",
      "dbbadbbdbbb",
      "dbbbbb.ddbb",
      ".dbbd..dbbb",
      "..dd...dbbb",
      ".......dbbd",
      "......dbbd.",
      ".....ddbd..",
      ".....ddd..."
    ]
  ],
  rendafixa: [
    [
      ".....l",
      "....dl",
      "...dbl",
      "..dbll",
      ".dbbll",
      "dbbbbb",
      "dbewbb",
      "dbbbbb",
      ".dbbaa",
      "..dddd"
    ],
    [
      "...d....",
      "..dld...",
      "..dbbddd",
      ".dbbbbll",
      ".dbewbbl",
      ".dbbbbbb",
      "..dbbbaa",
      "...dbbbb",
      "....dbbb",
      "...dbbbd",
      "..dbbbd.",
      ".dbbbdbb",
      ".dbbbbbb",
      "..dddddd"
    ],
    [
      "..d........",
      "..dd....d..",
      "...db..dad.",
      "....dbdbad.",
      ".....dbbbbb",
      "....dbbllll",
      "...dbbbbbll",
      "...dbewbbbb",
      "..ddbbbbbbb",
      ".dlldbbbaaa",
      "dll..dbbbbb",
      "d.....dbbbb",
      ".....dbbbdd",
      "....dbbbd..",
      "...dbbbd...",
      "..dbbbbd...",
      ".dbbd.dbd..",
      ".dbd...dbbb",
      "..dd....ddd"
    ]
  ],
  acoes: [
    [
      ".....l",
      "....dl",
      "...dbl",
      "..dbbl",
      ".dbbll",
      ".dbewl",
      "dbbbbl",
      "dbbbbb",
      ".dbbbb",
      "..dddd"
    ],
    [
      ".d.....l",
      ".dd...ll",
      "..dd.dll",
      "..ddbbll",
      "...dbbbl",
      "...dewbb",
      "...dbbbb",
      "..ddbbaa",
      ".dbbdbbb",
      "dbb.dbbb",
      "d...dbbb",
      "....dbdb",
      "...dd.dd",
      "..dd...."
    ],
    [
      "..........l",
      ".........ll",
      "........dll",
      "l......dbbl",
      "ll.....dewb",
      "lbl....dbbb",
      "dbbl...ddaa",
      "dbbbl..dbbb",
      ".dbbbldbbbb",
      ".ddbbbbbbll",
      "..ddbbbbbll",
      "...ddbbbbbb",
      "....ddbbbbb",
      ".....dbbbll",
      "......dbbbb",
      ".....dbbdbl",
      "....dbbd.dl",
      "...dll...ll",
      "..ll.....l."
    ]
  ],
  fiis: [
    [
      "..g...",
      "..ddd.",
      ".dbbbd",
      ".dbllb",
      ".dbewb",
      ".dbbbb",
      ".dbaab",
      ".dbaab",
      ".dbbbb",
      ".dd.dd"
    ],
    [
      "...g...g",
      "..ddd.dd",
      "..dbbdbb",
      "..dbbbbb",
      "..dbllll",
      "..dbewbb",
      "..dbbbbb",
      "dd.dbbbb",
      "dbddbaab",
      ".dbdbaab",
      "...dbaab",
      "...dbbbb",
      "...dbddd",
      "..ddd..."
    ],
    [
      "g.......g..",
      "d.d.....d.d",
      "ddd....dddd",
      "dbd.....dbb",
      "dbd.dd.ddbb",
      "dbddbdddbbb",
      "dbbbbbbblll",
      "dbbbbbbblll",
      "dbbaabbbewb",
      "dbbaabbbbbb",
      "dbbbbbbbbbb",
      "dbbbbbbaabb",
      "dbbaabbaabb",
      "dbbaabbaabb",
      "dbbbbbbbbbb",
      "dbbbbbdaaaa",
      "dbbbbbdaaaa",
      "ddddddddddd"
    ]
  ],
  exterior: [
    [
      "......",
      "...ll.",
      "..dlll",
      ".dbbll",
      ".dbewb",
      "l.bbbb",
      "ll.dbb",
      ".ll.db",
      "..l.dd",
      ".....d"
    ],
    [
      "........",
      ".....ddd",
      "....dbll",
      "....dewb",
      "...ddbba",
      ".l..dbbb",
      "lll.dbbb",
      "dlll.dbb",
      ".dlll.db",
      "..dllldb",
      "...dlldb",
      "....d.db",
      "......dd",
      ".....dd."
    ],
    [
      "......aa...",
      ".......aa..",
      "........ddd",
      ".......dbll",
      "a......dewb",
      "aa....ddbba",
      "lla...dbbbb",
      "dllla.dbbbb",
      "ddllla.dbbb",
      ".ddllllddbb",
      "..ddllllldb",
      "...ddllllld",
      "....ddlllld",
      ".....ddlld.",
      "......ddbbb",
      ".......dbbb",
      "......dbd.d",
      ".....aa...a",
      "....aa....."
    ]
  ],
  previdencia: [
    [
      "...ll.",
      "..dlll",
      "..dl.l",
      "...d.d",
      "..ddaa",
      ".daaaa",
      "daewaa",
      "daaaaa",
      ".daaaa",
      "..dddd"
    ],
    [
      "..ll.lll",
      ".lllllll",
      "dllbllbl",
      "dlbbbbbb",
      ".dlbbbbl",
      "..dddaaa",
      "...daaaa",
      "...daewa",
      "...daaaa",
      "..ddaaaa",
      ".da.daaa",
      "....daaa",
      "...ddada",
      "..dd.d.d"
    ],
    [
      "...lll.llll",
      "..lllllllll",
      ".llblllblll",
      "lllbblbbbbl",
      "lbbbbbbbbbb",
      "ldbbgbbbbgb",
      ".ddbbbbbbbb",
      "..dddbbbddd",
      "....daaaaaa",
      "...ddaewaaa",
      "..dadaaaaaa",
      ".da.daaaaaa",
      "da..daaagaa",
      "....daaaaaa",
      "....daaaaaa",
      "...ddaaadaa",
      "..daddaad.d",
      ".da..dad...",
      ".....dd...."
    ]
  ],
  cripto: [
    [
      "..d..a",
      "..dd.a",
      ".ddbbb",
      ".dbbll",
      "dbbeew",
      "dbbbbb",
      "a.dbbb",
      ".dbbaa",
      ".dbb.d",
      "..dd.."
    ],
    [
      ".d......",
      ".dd.....",
      "..dd.ddd",
      "...ddbll",
      "...dbewb",
      "...dbbbb",
      "d..ddbaa",
      "dd.dbbbb",
      "ddddbbbl",
      ".dddbbbl",
      "..ddbbbl",
      "....dbbb",
      "...dbd.d",
      "..dd..dd"
    ],
    [
      "..d.......a",
      "..dd......a",
      "...dd..dddd",
      "....ddddbbl",
      "d....ddbbll",
      "dd...dbewbb",
      "ddd..dbbbbb",
      "dddd.ddbaaa",
      "ddddd.dbbbb",
      "dddddddbbbl",
      ".ddddddbbll",
      "..dddddbbbl",
      "...ddddbbbb",
      "....dddbbbl",
      ".....dbbbbl",
      "....dbbd.db",
      "...dbbd...d",
      "..ddd.....a",
      ".a.......a."
    ]
  ],
  sonhos: [
    [
      ".....g",
      "....gg",
      "...ggg",
      "gggggg",
      ".gggeg",
      "..gggg",
      "..gggg",
      ".gg.gg",
      ".g...g",
      "......"
    ],
    [
      "...ggggg",
      "..g.....",
      ".....ddd",
      "....dbll",
      "....dbew",
      "...ddbbb",
      "ll..dbaa",
      "lll.dbbb",
      "dlll.dbb",
      ".dlll.db",
      "..dlldbb",
      "...ddbbb",
      "....dbbb",
      "...ddddd"
    ],
    [
      "...ggggggg.",
      "..g.......g",
      "...........",
      "........ddd",
      ".......dbll",
      ".......dbew",
      "a.....ddbbb",
      "ll....dbbaa",
      "lll...dbbbb",
      "dlll.dbbbgb",
      ".dllldbbbbg",
      "..dllldbbbb",
      "...dllldbbb",
      "....dlldbbb",
      ".....ddbbbb",
      "......dbbbb",
      ".....dbbbbb",
      "....dbbbbbb",
      "...ddddddd."
    ]
  ]
};

export const NOMES_EPICOS = {
  reserva: ["Pedrisco", "Bastião", "Égide, o Titã"],
  rendafixa: ["Gotícula", "Maré Constante", "Leviatã dos Juros"],
  acoes: ["Fagulha", "Ígneo", "Fênix Rubra"],
  fiis: ["Tijolim", "Torre Viva", "Cidadela"],
  exterior: ["Brisa", "Grifo Errante", "Rei da Tempestade"],
  previdencia: ["Semente Antiga", "Druida-Tronco", "Ent Milenar"],
  cripto: ["Glitch", "Wyrm Volátil", "Dragão do Caos"],
  sonhos: ["Estrelinha", "Arauto", "Celestial"]
};

// Monta a matriz completa (espelhada) de um desenho
export function matriz(meia) {
  return meia.map((linha) => linha + linha.slice(0, -1).split("").reverse().join(""));
}

// Desenha num canvas 2D: tamanho fixo T×T, encostado embaixo e centralizado
export function desenhar(ctx, id, estagio, T = 24, x0 = 0, y0 = 0) {
  const pal = PALETAS[id], m = matriz(DESENHOS[id][estagio]);
  const h = m.length, w = m[0].length;
  const ox = x0 + Math.floor((T - w) / 2), oy = y0 + (T - h - 1);
  const cheio = (x, y) => y >= 0 && y < h && x >= 0 && x < w && m[y][x] !== ".";
  ctx.fillStyle = pal.o;
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    if (cheio(x, y)) continue;
    if (cheio(x - 1, y) || cheio(x + 1, y) || cheio(x, y - 1) || cheio(x, y + 1)) ctx.fillRect(ox + x, oy + y, 1, 1);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = m[y][x];
    if (c === ".") continue;
    ctx.fillStyle = pal[c] || pal.b;
    ctx.fillRect(ox + x, oy + y, 1, 1);
  }
}

// Ovo pixelado (com pintas na cor do tipo)
export function desenharOvo(ctx, id, T = 24) {
  const pal = PALETAS[id];
  const meia = ["....ww", "...wll", "..wlll", "..llal", ".llaal", ".lllll", ".llall", ".lllll", "..llll", "...lll"];
  const m = matriz(meia);
  const cores = { w: "#ffffff", l: "#f3ead2", a: pal.b };
  const h = m.length, w = m[0].length, ox = Math.floor((T - w) / 2), oy = T - h - 1;
  const cheio = (x, y) => y >= 0 && y < h && x >= 0 && x < w && m[y][x] !== ".";
  ctx.fillStyle = "#2a2440";
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) if (!cheio(x, y) && (cheio(x - 1, y) || cheio(x + 1, y) || cheio(x, y - 1) || cheio(x, y + 1))) ctx.fillRect(ox + x, oy + y, 1, 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y][x] !== ".") { ctx.fillStyle = cores[m[y][x]]; ctx.fillRect(ox + x, oy + y, 1, 1); }
}
