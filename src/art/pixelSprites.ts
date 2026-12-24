import { Suit } from '../engine/types';

export interface PixelRect {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
}

export interface SpriteData {
  width: number;
  height: number;
  rects: PixelRect[];
}

/**
 * Converts a character pixel grid into run-length-merged SVG rects
 * for crisp, lightweight 16-bit pixel art rendering.
 */
export function parsePixelGrid(grid: string[], palette: Record<string, string>): SpriteData {
  const height = grid.length;
  const width = grid[0]?.length ?? 0;
  const rects: PixelRect[] = [];

  for (let y = 0; y < height; y += 1) {
    const row = grid[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      const color = ch === '.' || ch === ' ' ? undefined : palette[ch];
      if (!color) {
        x += 1;
        continue;
      }
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) {
        run += 1;
      }
      rects.push({ x, y, w: run, h: 1, fill: color });
      x += run;
    }
  }

  return { width, height, rects };
}

// ============================================================
// Mini Suit Pips (7x7) for card corners
// ============================================================
const MINI_SUIT_GRIDS: Record<Suit, string[]> = {
  // Gigantes (Red battle gem / crest)
  red: [
    '..OOO..',
    '.OLLLO.',
    'OLHHMLO',
    'OLMMMMO',
    '.OMDMO.',
    '..ODO..',
    '...O...',
  ],
  // Anões (Yellow golden crown)
  yellow: [
    'O..O..O',
    'O.OLO.O',
    'OLOLOLO',
    'OHLLMMO',
    'OMMMMMO',
    '.ODDDDO',
    '..OOOO.',
  ],
  // Elfos (Green leaf)
  green: [
    '...OO..',
    '..OLHO.',
    '.OLHMO.',
    'OLLMMMO',
    'OMMMDO.',
    '.OODDO.',
    '..O....',
  ],
  // Humanos (Blue shield)
  blue: [
    '.OOOOO.',
    'OHLLMMO',
    'OLMLMMO',
    'OMMMMDO',
    '.OMDDO.',
    '..ODO..',
    '...O...',
  ],
};

// ============================================================
// Full Suit Icons (12x12) for card centers & trump indicators
// ============================================================
const SUIT_ICON_GRIDS: Record<Suit, string[]> = {
  // Gigantes: Faceted Crimson Flame-Ruby / Axe Emblem
  red: [
    '....OOOO....',
    '...OLHLOO...',
    '..OLHMLMOO..',
    '.OHLMMMLMOO.',
    'OLHMMMMMMDOO',
    'OLMMMMMMMDMO',
    'OLMMMMMMMDDO',
    '.OMMMMMMMDO.',
    '..OMMMMMDO..',
    '...OMMMDO...',
    '....OMDO....',
    '.....OO.....',
  ],
  // Anões: Gleaming Dwarven Crown with gems
  yellow: [
    '.....OO.....',
    '.O..OLHO..O.',
    'OLO.OHLO.OLO',
    'OLOOLLMOOLMO',
    'OHLMLHMLMLMO',
    'OLMMLMMLMMLO',
    'OMMMGMMMMGMO',
    'ODDDDDDDDDDO',
    'OHLLLLLLLLMO',
    'OMMMMMMMMMDO',
    '.OOOOOOOOOO.',
    '............',
  ],
  // Elfos: Emerald Star-Leaf Crest
  green: [
    '......OOOO..',
    '....OOLHHOO.',
    '...OLHHMLMO.',
    '..OLHHMMMDMO',
    '.OLLHMMMMDMO',
    '.OLMMHLMMDDO',
    'OLMMMLMMMDDO',
    'OMMMMMMDDDMO',
    '.OOMMMMDDDO.',
    '..OOMMDDDO..',
    '.OO..OOOO...',
    'OO..........',
  ],
  // Humanos: Royal Sapphire Heater Shield with Gold Cross
  blue: [
    '..OOOOOOOO..',
    '.OHLLLLLLMO.',
    'OLMMGGGGMMDO',
    'OLMMGHHGMMDO',
    'OGGGHHHHGGGO',
    'OGGGHGGHGGGO',
    'OLMMGGGGMMDO',
    '.OMMMGGMMDO.',
    '.OMMMGGMMDO.',
    '..OMMGGMDO..',
    '...OMGGDO...',
    '....OOOO....',
  ],
};

function suitPalette(suit: Suit): Record<string, string> {
  switch (suit) {
    case 'red':
      return {
        O: '#2e080b',
        D: '#7a161f',
        M: '#c92a35',
        L: '#f25c66',
        H: '#ffb3b8',
        G: '#ffe066',
      };
    case 'yellow':
      return {
        O: '#362103',
        D: '#8a5908',
        M: '#d99a16',
        L: '#f7c948',
        H: '#fff1a6',
        G: '#ff5d6c',
      };
    case 'green':
      return {
        O: '#072414',
        D: '#0f5c30',
        M: '#1e9e54',
        L: '#52d681',
        H: '#b8f7cd',
        G: '#ffe066',
      };
    case 'blue':
      return {
        O: '#091838',
        D: '#153a80',
        M: '#2b6cd4',
        L: '#63a4ff',
        H: '#cce2ff',
        G: '#f4c430',
      };
  }
}

export const MINI_SUIT_SPRITES: Record<Suit, SpriteData> = {
  red: parsePixelGrid(MINI_SUIT_GRIDS.red, suitPalette('red')),
  yellow: parsePixelGrid(MINI_SUIT_GRIDS.yellow, suitPalette('yellow')),
  green: parsePixelGrid(MINI_SUIT_GRIDS.green, suitPalette('green')),
  blue: parsePixelGrid(MINI_SUIT_GRIDS.blue, suitPalette('blue')),
};

export const SUIT_ICON_SPRITES: Record<Suit, SpriteData> = {
  red: parsePixelGrid(SUIT_ICON_GRIDS.red, suitPalette('red')),
  yellow: parsePixelGrid(SUIT_ICON_GRIDS.yellow, suitPalette('yellow')),
  green: parsePixelGrid(SUIT_ICON_GRIDS.green, suitPalette('green')),
  blue: parsePixelGrid(SUIT_ICON_GRIDS.blue, suitPalette('blue')),
};

// ============================================================
// Court Portraits (14x16) for ranks 11 (Cavaleiro), 12 (Rainha), 13 (Rei)
// ============================================================
const KNIGHT_GRID = [
  '.....OOOO.....',
  '....OSSSSO....',
  '...OOSssSOO...',
  '..OORRRRRROO..',
  '..ORsEEEEsRO..',
  '..ORsKKKKsRO..',
  '..OORSSSSROO..',
  '...OOSSSSOO...',
  '..OLLLLLLMMO..',
  '.OLMMGGGMMMD..',
  '.OLMMMMMMMDO..',
  'OOLLMMMMMLDOO.',
  'OOMMDMMMDMMOO.',
  '.OOOMMMMMOOO..',
  '..OODDDDMOO...',
  '...OOOOOOO....',
];

const QUEEN_GRID = [
  '...O.OOOO.O...',
  '..OGOGGGGOHO..',
  '..OGGGGGGGGO..',
  '..OORRRRRROO..',
  '.ORRFSSSSFRRO.',
  '.ORRFSEESFRRO.',
  '.ORRFSSSSFRRO.',
  '..OOFSMMSFOO..',
  '...OOGGGGOO...',
  '..OLLLLLLMMO..',
  '.OLMMGGGGMMDO.',
  '.OLMMGHHGMMDO.',
  'OOLMMMMMMMMDOO',
  'OOMMMMMMMMMMOO',
  '.OODDDDDDDDOO.',
  '..OOOOOOOOOO..',
];

const KING_GRID = [
  '..O..OOOO..O..',
  '..OGOGHHGOGO..',
  '.OGGGGGGGGGGO.',
  '.OOGGGrrGGGOO.',
  '..OOHHHHHHOO..',
  '..OHSSSSSSHO..',
  '..OHSEESSHHO..',
  '..OOWWWWWOO...',
  '.OOWWWWWWWO...',
  '.OLLWGGGWMMO..',
  'OLMMWWWWWMMOD.',
  'OLMMGGGGMMMOD.',
  'OLMMMMMMMMMDO.',
  'OOMMDDDDDMMOO.',
  '.OODDDDDDDDO..',
  '..OOOOOOOOOO..',
];

function courtPalette(suit: Suit): Record<string, string> {
  const sp = suitPalette(suit);
  const hairBySuit: Record<Suit, string> = {
    red: '#5e2318',
    yellow: '#a85b18',
    green: '#e8d88e',
    blue: '#4f3524',
  };
  return {
    O: '#1a1216',
    S: '#f5cfa0',
    s: '#c99768',
    E: '#1a1216',
    K: '#1a1216',
    W: '#e8eef5',
    F: hairBySuit[suit],
    R: sp.D,
    r: '#ff4d6a',
    G: '#f4c430',
    H: '#fff2a6',
    M: sp.M,
    L: sp.L,
    D: sp.D,
  };
}

export function getCourtSprite(suit: Suit, value: 11 | 12 | 13): SpriteData {
  const grid = value === 11 ? KNIGHT_GRID : value === 12 ? QUEEN_GRID : KING_GRID;
  return parsePixelGrid(grid, courtPalette(suit));
}

// ============================================================
// 4 Distinct Wizard Portraits (18x20)
// ============================================================
const WIZARD_GRIDS: string[][] = [
  // Variant 0: Arcane Blue Mage with pointed star hat & glowing staff
  [
    '........OO........',
    '.......OGGO.......',
    '......OMMGOO......',
    '.....OMLMMMO......',
    '....OMMGGMMMO.....',
    '...OMMLMMMLMMO....',
    '..OMMMMMMMMMMMO...',
    '.OOGGGGGGGGGGGGO..',
    'OOMMMMLMMMMMMMO...',
    '...OOSSEESOO......',
    '...OSSSSSSSO..OO..',
    '...OWWWWWWWOO.OAO.',
    '..OOWWWWWWWOO.OAO.',
    '..OWWWWWWWWWOO.OO.',
    '.OMMMWWWWWMMMO.OBO',
    'OMLMMGGGGGMMLO.OBO',
    'OMMMMMGGGMMMMO.OBO',
    'OMMMMDMMMDDMMO.OBO',
    '.OOMMMMMMMMMOO.OBO',
    '..OOOOOOOOOOO..OO.',
  ],
  // Variant 1: Crimson Fire Mage with flame orb
  [
    '.......OOOO.......',
    '......OMLLMO......',
    '.....OMMGGMMO.....',
    '....OMLMMMMMMO....',
    '...OMMMOOMMMMO.OO.',
    '..OMMLMGGMLMMOOFFO',
    '..OMMMMMMMMMOOFGFO',
    '.OOGGGGGGGGGGOOGGO',
    '..OOMMMMMMMOO..OO.',
    '...OOSSEESOO......',
    '...OSSSSSSSO...OO.',
    '..OOWsSSSSsWO..OBO',
    '..OWWWWWWWWWO..OBO',
    '..OOWWWWWWWOO..OBO',
    '.OMMMGGGGGGMMO.OBO',
    'OMLMMMMMMMMMLO.OBO',
    'OMMMMGHHGMMMMO.OBO',
    'OMMMMDDDDDDMMO.OBO',
    '.OOMMMMMMMMMOO.OBO',
    '..OOOOOOOOOOO..OO.',
  ],
  // Variant 2: Emerald Forest Mage with leaf-crowned hood
  [
    '..OO...OO...OO....',
    '.OAGO.OMMO.OGAO...',
    '..OO.OMLLMO.OO....',
    '....OMMGGMMO......',
    '...OMLMMMMMMO..OO.',
    '..OMMMHMMMMMMOOAAO',
    '..OMMMMMMMMMMOOGAO',
    '.OOGGGGGGGGGGO.OO.',
    '..OOMMMMMMMOO..OBO',
    '...OOSSEESOO...OBO',
    '...OSSSSSSSO...OBO',
    '..OOWWWWWWWOO..OBO',
    '..OWWWWWWWWWOO.OBO',
    '..OOWWWWWWWOO..OBO',
    '.OMMMGHHHGMMMO.OBO',
    'OMLMMMMMMMMMLO.OBO',
    'OMMMMMGGGMMMMO.OBO',
    'OMMMMDDDDDDMMO.OBO',
    '.OOMMMMMMMMMOO.OBO',
    '..OOOOOOOOOOO..OO.',
  ],
  // Variant 3: Golden Sun Archmage with solar halo
  [
    '....O..OO..O......',
    '...OGOOGGOOGO.....',
    '..O.OOMLLMO..O....',
    '...OOMMHHMMO......',
    '..OOMLMMMMMMO..OO.',
    '..OMMMGHHGMMMOOHHO',
    '..OMMMMMMMMMMOOAHO',
    '.OOMMMMMMMMMMO.OO.',
    '..OORRRRRRRRO..OBO',
    '...OOSSEESOO...OBO',
    '...OSSSSSSSO...OBO',
    '..OOWWWWWWWOO..OBO',
    '..OWWWWWWWWWOO.OBO',
    '..OOWWWWWWWOO..OBO',
    '.OMMMRHHHRMMMO.OBO',
    'OMLMMMMMMMMMLO.OBO',
    'OMMMMMRRRMMMMO.OBO',
    'OMMMMDDDDDDMMO.OBO',
    '.OOMMMMMMMMMOO.OBO',
    '..OOOOOOOOOOO..OO.',
  ],
];

const WIZARD_PALETTES: Record<string, string>[] = [
  {
    O: '#111124',
    M: '#2b5cd4',
    L: '#5c9bff',
    D: '#162d73',
    G: '#f4c430',
    H: '#fff2a6',
    S: '#f5cfa0',
    s: '#c99768',
    E: '#111124',
    W: '#eef2f7',
    A: '#7ef2ff',
    B: '#7a4b2a',
  },
  {
    O: '#240b0e',
    M: '#b82532',
    L: '#ef5350',
    D: '#631118',
    G: '#f7c948',
    H: '#fff5b0',
    F: '#ff7043',
    S: '#f5cfa0',
    s: '#c99768',
    E: '#1c0f12',
    W: '#d9dfe6',
    B: '#5c341e',
  },
  {
    O: '#0b2114',
    M: '#1d8a4e',
    L: '#52d681',
    D: '#0f4a2a',
    G: '#e6c242',
    H: '#d4ffd9',
    A: '#68f0b8',
    S: '#e8c193',
    s: '#ba8c5e',
    E: '#101f15',
    W: '#e8ebe3',
    B: '#6e4729',
  },
  {
    O: '#261a05',
    M: '#d99a16',
    L: '#ffe066',
    D: '#855606',
    G: '#fff3a1',
    H: '#ffffff',
    R: '#7b3fe4',
    A: '#ffdf6b',
    S: '#f0c597',
    s: '#c48f5c',
    E: '#1e160d',
    W: '#f4f0e6',
    B: '#7a4e26',
  },
];

export const WIZARD_SPRITES: SpriteData[] = WIZARD_GRIDS.map((grid, idx) =>
  parsePixelGrid(grid, WIZARD_PALETTES[idx]),
);

// ============================================================
// 4 Distinct Jester Portraits (18x20)
// ============================================================
const JESTER_GRID = [
  '.OO....OOOO....OO.',
  'OHO...OAMMAO...OHO',
  'OAO..OAMMMAAO..OAO',
  '.O..OOMMAAMMOO..O.',
  '...OAAOOMMOOAAO...',
  '..OAAOOMMMMOOAAO..',
  '..OAO.OAMMAO.OAO..',
  '...O..OAMMAO..O...',
  '.....OOSSSSOO.....',
  '....OSSSSSSSSO....',
  '....OSSEESSESO....',
  '....OSSsSSsSSO....',
  '....OSsKMMKsSO....',
  '.....OOSSSSOO.....',
  '..OOOOOAGGOOOOO...',
  '.OAAMGGAAAAGGMAAO.',
  '.OAOMMMAAAGMMMOOA.',
  '.O.OODDAMMDDAAO.O.',
  '...OODDAAMMDDDO...',
  '....OOOOOOOOOO....',
];

const JESTER_PALETTES: Record<string, string>[] = [
  {
    O: '#1e1218',
    A: '#d93840',
    M: '#f4c430',
    D: '#8a1c22',
    G: '#ffe066',
    H: '#fff5b8',
    S: '#f5cfa0',
    s: '#d99e75',
    E: '#1a1218',
    K: '#b5283a',
  },
  {
    O: '#121824',
    A: '#16a085',
    M: '#e84393',
    D: '#0b5e4d',
    G: '#f9ca24',
    H: '#fff5b8',
    S: '#f5cfa0',
    s: '#d99e75',
    E: '#121824',
    K: '#c0392b',
  },
  {
    O: '#141226',
    A: '#5f4bdb',
    M: '#55d682',
    D: '#2f2180',
    G: '#ffe066',
    H: '#fff5b8',
    S: '#f5cfa0',
    s: '#d99e75',
    E: '#141226',
    K: '#a6334a',
  },
  {
    O: '#21160d',
    A: '#e67e22',
    M: '#8e44ad',
    D: '#944b0c',
    G: '#ffe066',
    H: '#fff5b8',
    S: '#f5cfa0',
    s: '#d99e75',
    E: '#21160d',
    K: '#c0392b',
  },
];

export const JESTER_SPRITES: SpriteData[] = JESTER_PALETTES.map((palette) =>
  parsePixelGrid(JESTER_GRID, palette),
);

// ============================================================
// Card Back (18x24)
// ============================================================
const CARD_BACK_GRID = [
  'GGGGGGGGGGGGGGGGGG',
  'GDDDDDDDDDDDDDDDDG',
  'GDMMMMMMMMMMMMMMDG',
  'GDM.H..G..G..H.MDG',
  'GDM...GGGGGG...MDG',
  'GDM..GDDDDDDG..MDG',
  'GDM.GD.H..H.DG.MDG',
  'GDM.GD..GG..DG.MDG',
  'GDM..G.GHHG.G..MDG',
  'GDM...GGHHGG...MDG',
  'GDM.HGGAAAAAGG.MDG',
  'GDM..GGAAAAAGG.MDG',
  'GDM..GGAAAAAGG.MDG',
  'GDM.HGGAAAAAGG.MDG',
  'GDM...GGHHGG...MDG',
  'GDM..G.GHHG.G..MDG',
  'GDM.GD..GG..DG.MDG',
  'GDM.GD.H..H.DG.MDG',
  'GDM..GDDDDDDG..MDG',
  'GDM...GGGGGG...MDG',
  'GDM.H..G..G..H.MDG',
  'GDMMMMMMMMMMMMMMDG',
  'GDDDDDDDDDDDDDDDDG',
  'GGGGGGGGGGGGGGGGGG',
];

export const CARD_BACK_SPRITE: SpriteData = parsePixelGrid(CARD_BACK_GRID, {
  G: '#f4c430',
  D: '#101936',
  M: '#1d346b',
  H: '#fff2a6',
  A: '#5c9bff',
});

// ============================================================
// Player & Bot Avatars (12x12)
// ============================================================
const AVATAR_GRIDS: Record<string, { grid: string[]; palette: Record<string, string> }> = {
  hero: {
    grid: [
      '....OOOO....',
      '...OLLLLOO..',
      '..OLMMGGMO..',
      '.OOGGGGGGOO.',
      '..OSSSSSSO..',
      '..OSEESESO..',
      '..OSSSSSSO..',
      '..OOMMMMOO..',
      '.OLMGGGGMLO.',
      '.OLMMMMMMLO.',
      '..OMMDDMMO..',
      '..OOOOOOOO..',
    ],
    palette: { O: '#101426', L: '#63a4ff', M: '#2b6cd4', D: '#153a80', G: '#f4c430', S: '#f5cfa0', E: '#141426' },
  },
  'hero-witch': {
    grid: [
      '.....OO.....',
      '....OMMO....',
      '...OLLLLOO..',
      '.OOGGGGGGOO.',
      '..OHSSSSHO..',
      '..OHSEESHO..',
      '..OHSSSSHO..',
      '..OOMMMMOO..',
      '.OLMGGGGMLO.',
      '.OMMMMMMMMO.',
      '..ODDDDDDO..',
      '..OOOOOOOO..',
    ],
    palette: { O: '#1a0c24', L: '#c87eff', M: '#8e44ad', D: '#4a1b63', G: '#f4c430', H: '#e8c49e', S: '#f5cfa0', E: '#1a0c24' },
  },
  'hero-knight': {
    grid: [
      '....RRRR....',
      '..OOOOOOOO..',
      '.OLLHHHHLLO.',
      '.OLMMMMMMLO.',
      '.OMMEKKEMMO.',
      '.OMMKKKKMMO.',
      '..OMMMMMMO..',
      '..OOGGGGOO..',
      '.OLMGGGGMLO.',
      '.OLMMMMMMLO.',
      '..ODDDDDDO..',
      '..OOOOOOOO..',
    ],
    palette: { O: '#141722', L: '#d7e2f0', M: '#8c9fb5', D: '#4d5d73', H: '#ffffff', G: '#f4c430', R: '#d93840', K: '#1e222e', E: '#63a4ff' },
  },
  'hero-elf': {
    grid: [
      '...OOOOOO...',
      '..OLLLLLLO..',
      '.OLGGHHGGLO.',
      '.OSSEESSESO.',
      '.OSSSSSSSSO.',
      '..OOSSSSOO..',
      '..OOMMMMOO..',
      '.OLMGGGGMLO.',
      '.OLMMMMMMLO.',
      '..ODMMMMDO..',
      '..OODDDDOO..',
      '...OOOOOO...',
    ],
    palette: { O: '#0d2115', L: '#68e396', M: '#1e9e54', D: '#0f5c30', G: '#f7c948', H: '#fff3a1', S: '#f5cfa0', E: '#12291c' },
  },
  'hero-cat': {
    grid: [
      '.OO......OO.',
      'OGGO....OGGO',
      'OAGGOOOOGGAO',
      '.OAAHHHHAAO.',
      '.OAEEEEEEAO.',
      '.OAAAPPPAAO.',
      '..OAAAAAOO..',
      '..OOMMMMOO..',
      '.OLMGGGGMLO.',
      '.OLMMMMMMLO.',
      '..ODDDDDDO..',
      '..OOOOOOOO..',
    ],
    palette: { O: '#12101e', A: '#6a5b8c', H: '#b4a8d1', G: '#ffe066', E: '#68f0b8', P: '#ff8fb1', L: '#63a4ff', M: '#2b6cd4', D: '#153a80' },
  },
  'hero-crown': {
    grid: [
      '..O.OOOO.O..',
      '.OGOGHHGOGO.',
      '.OGGRGGRGGO.',
      '..OOGGGGOO..',
      '..OSSSSSSO..',
      '..OSEESESO..',
      '..OSSMMSSO..',
      '..OORRRROO..',
      '.OLLGGGGLLO.',
      '.ORRRRRRRRO.',
      '..ODDDDDDO..',
      '..OOOOOOOO..',
    ],
    palette: { O: '#261408', G: '#d99a16', H: '#fff3a1', R: '#c92a35', L: '#ff7878', D: '#6e161d', S: '#f5cfa0', E: '#1f120b', M: '#b8764f' },
  },
  'bot-aldric': {
    grid: [
      '..OOOOOOOO..',
      '.OLMMMMMMLO.',
      '.OMHMMMMHMO.',
      '.OOGGGGGGOO.',
      '..OSSSSSSO..',
      '..OSEESESO..',
      '..OWWWWWWO..',
      '..OOMMMMOO..',
      '.OLMGGGGMLO.',
      '.OLMMMMMMLO.',
      '..OMMDDMMO..',
      '..OOOOOOOO..',
    ],
    palette: { O: '#171722', L: '#c8d6e5', M: '#8395a7', D: '#576574', G: '#f4c430', H: '#ffffff', S: '#f0c597', E: '#141426', W: '#7f5539' },
  },
  'bot-lyra': {
    grid: [
      '...OOOOOO...',
      '..OLLMMLLO..',
      '.OLLLLLLLLO.',
      '.OLSSSSSSLO.',
      '.OLSEESESLO.',
      '..OSSSSSSO..',
      '..OOGGGGOO..',
      '.OMMLGGMMMO.',
      '.OMMMMMMMMO.',
      '..OMMDDMMO..',
      '...OMMMMO...',
      '...OOOOOO...',
    ],
    palette: { O: '#0f2419', L: '#68e396', M: '#1e9e54', D: '#0f5c30', G: '#ffe066', S: '#f5cfa0', E: '#102418' },
  },
  'bot-thorin': {
    grid: [
      '..OOOOOOOO..',
      '.OGMMMMMMGO.',
      '.OMHHHHHHMO.',
      '..OSSSSSSO..',
      '..OSEESESO..',
      '.OORRRRRRRO.',
      '.ORRRRRRRRO.',
      '.OORRRRRROO.',
      '.OLMGGGGMLO.',
      '.OLMMMMMMLO.',
      '..OMMDDMMO..',
      '..OOOOOOOO..',
    ],
    palette: { O: '#26140c', L: '#f7c948', M: '#d99a16', D: '#8a5908', G: '#ffe066', H: '#fff3a1', S: '#e8bc8f', E: '#1f120b', R: '#b84b27' },
  },
  'bot-morgana': {
    grid: [
      '..OOOOOOOO..',
      '.OMLLLLLLMO.',
      '.OMMMGGMMMO.',
      '.OOSSSSSSOO.',
      '.OMSEESESMO.',
      '.OMOSSSSOMO.',
      '..OOGGGGOO..',
      '.ODDMGGMDDO.',
      '.ODMMMMMMDO.',
      '..ODDDDDDO..',
      '...OODDOO...',
      '....OOOO....',
    ],
    palette: { O: '#1c0b24', L: '#c87eff', M: '#8e44ad', D: '#4a1b63', G: '#f4c430', S: '#efd1b9', E: '#1c0b24' },
  },
  'bot-bram': {
    grid: [
      '...OOOOOO...',
      '..ORRRRRRO..',
      '.ORRLLLRRRO.',
      '..OSSSSSSO..',
      '..OSEESESO..',
      '..OSSSSSSO..',
      '..OOGGGGOO..',
      '.ORRGGGGLLO.',
      '.ORRRRRRRLO.',
      '..ODDDDDDO..',
      '...OODDOO...',
      '....OOOO....',
    ],
    palette: { O: '#290c0e', R: '#c92a35', L: '#ff7878', D: '#6e161d', G: '#f4c430', S: '#f5cfa0', E: '#1e0e10' },
  },
};

export const AVATAR_SPRITES: Record<string, SpriteData> = Object.fromEntries(
  Object.entries(AVATAR_GRIDS).map(([key, { grid, palette }]) => [key, parsePixelGrid(grid, palette)]),
);

export const PLAYER_AVATARS: readonly { id: string; label: string }[] = [
  { id: 'hero', label: 'Mago' },
  { id: 'hero-witch', label: 'Feiticeira' },
  { id: 'hero-knight', label: 'Cavaleiro' },
  { id: 'hero-elf', label: 'Elfa' },
  { id: 'hero-cat', label: 'Gato Mago' },
  { id: 'hero-crown', label: 'Monarca' },
] as const;

// ============================================================
// UI Pixel Icons (12x12)
// ============================================================
const UI_ICON_DEFS: Record<string, { grid: string[]; palette: Record<string, string> }> = {
  trophy: {
    grid: [
      '..OOOOOOOO..',
      '.OGHHHHHHGO.',
      'OGGGHHHHGGGO',
      'OG.OGHHGO.GO',
      '.O.OGGGGO.O.',
      '...ODGGDO...',
      '....ODDO....',
      '....OGGO....',
      '...OGGGGO...',
      '..OGHHHHGO..',
      '..OOOOOOOO..',
      '............',
    ],
    palette: { O: '#2e1d04', G: '#d99a16', H: '#ffe57f', D: '#9e6b09' },
  },
  book: {
    grid: [
      '.OOOOOOOOOO.',
      'OMMMGHHGMMDO',
      'OMMGGHHGGMDO',
      'OMMMGHHGMMDO',
      'OMMMMMMMMMDO',
      'OMMLLLLLLMDO',
      'OMMMMMMMMMDO',
      'OMDDDDDDDDDO',
      'OLLLLLLLLLLO',
      'OMDDDDDDDDDO',
      '.OOOOOOOOOO.',
      '............',
    ],
    palette: { O: '#181326', M: '#2b6cd4', D: '#153a80', L: '#f4e8c1', G: '#f4c430', H: '#fff3a1' },
  },
  soundOn: {
    grid: [
      '....OO..W...',
      '...OHO...W..',
      '..OHHO.W..W.',
      'OOHHHO..W.W.',
      'OHHHHO..W.W.',
      'OHHHHO..W.W.',
      'OOHHHO..W.W.',
      '..OHHO.W..W.',
      '...OHO...W..',
      '....OO..W...',
      '............',
      '............',
    ],
    palette: { O: '#101426', H: '#f4e8c1', W: '#ffe57f' },
  },
  soundOff: {
    grid: [
      '....OO......',
      '...OHO.O..O.',
      '..OHHO..OO..',
      'OOHHHO..OO..',
      'OHHHHO.O..O.',
      'OHHHHO.O..O.',
      'OOHHHO..OO..',
      '..OHHO..OO..',
      '...OHO.O..O.',
      '....OO......',
      '............',
      '............',
    ],
    palette: { O: '#c92a35', H: '#9aa3bd' },
  },
  home: {
    grid: [
      '.....OO.....',
      '....ORRO....',
      '...ORRROO...',
      '..ORRLLRRO..',
      '.ORRRRRRRRO.',
      'OORRRRRRRROO',
      '..OMMMMMMO..',
      '..OMMDDMMO..',
      '..OMMDDMMO..',
      '..OMMDDMMO..',
      '..OOOOOOOO..',
      '............',
    ],
    palette: { O: '#12121e', R: '#d93840', L: '#ff7878', M: '#f4e8c1', D: '#7a4b2a' },
  },
  score: {
    grid: [
      '.OOOOOOOOOO.',
      'OLLLLLLLLLLO',
      'OLOOOLOOOLOO',
      'OLLLLLLLLLLO',
      'OLGGGLMMMLMO',
      'OLLLLLLLLLLO',
      'OLMMMLGGGLMO',
      'OLLLLLLLLLLO',
      'OLGGGLMMMLMO',
      'OLLLLLLLLLLO',
      '.OOOOOOOOOO.',
      '............',
    ],
    palette: { O: '#181426', L: '#f4e8c1', G: '#229954', M: '#2b6cd4' },
  },
  star: {
    grid: [
      '.....OO.....',
      '....OGGO....',
      '....OHHO....',
      '.OOOGHHGOOO.',
      'OGGGHHHHGGGO',
      '.OGGHHHHGGO.',
      '..OGGGGGGO..',
      '..OGGOOGGO..',
      '.OGGO..OGGO.',
      '.OOO....OOO.',
      '............',
      '............',
    ],
    palette: { O: '#3b2404', G: '#d99a16', H: '#fff1a6' },
  },
  music: {
    grid: [
      '.....OOOOO..',
      '....OGHHGGO.',
      '....OGGGGOO.',
      '....OGOOOGO.',
      '....OGO..GO.',
      '....OGO..GO.',
      '..OOOGO.OGO.',
      '.OGHHGOOGHGO',
      '.OGGGGOOGGGO',
      '..OOOO..OOO.',
      '............',
      '............',
    ],
    palette: { O: '#2b1803', G: '#d99a16', H: '#fff1a6' },
  },
  oracle: {
    grid: [
      '...OOOOOO...',
      '..OBHHHBB0..',
      '.OBHLLLLBBO.',
      '.OBLWWWLBOO.',
      '.OBLWWWLBOO.',
      '.OBBMMMBBBO.',
      '..OBBMMBBO..',
      '...OOOOOO...',
      '..OGGGGGGO..',
      '.OGHHHHHHGO.',
      '.OGGGGGGGGO.',
      '..OOOOOOOO..',
    ],
    palette: { O: '#18102b', B: '#5c3bb5', M: '#7b4fe8', L: '#9f7bff', H: '#d9caff', W: '#ffffff', '0': '#3b2478', G: '#d99a16' },
  },
  medal: {
    grid: [
      '.OORROORROO.',
      '.ORBBORBBRO.',
      '..ORROORRO..',
      '...OOOOOO...',
      '..OGHHHHGO..',
      '.OGGHHHHGGO.',
      '.OGGHHGGGGO.',
      '.OGGGHGGGGO.',
      '..OGGGGGGO..',
      '...ODGGDO...',
      '....OOOO....',
      '............',
    ],
    palette: { O: '#24140a', R: '#c92a35', B: '#2b6cd4', G: '#d99a16', H: '#fff1a6', D: '#8a5908' },
  },
  chat: {
    grid: [
      '.OOOOOOOOO..',
      'OHHHHHHHHHO.',
      'OHLLLLLLLHO.',
      'OHLPLPLPLHO.',
      'OHLLLLLLLHO.',
      'OHDDDDDDDHO.',
      '.OOODDOOOO..',
      '...ODDO.....',
      '..ODDO......',
      '..OOO.......',
      '............',
      '............',
    ],
    palette: { O: '#12121e', H: '#fff8df', L: '#f4e8c1', D: '#d8c593', P: '#243054' },
  },
  santaHat: {
    grid: [
      '.....OOOOOO.....',
      '....ORLLLLRO....',
      '...ORLRRRRRRO...',
      '..ORRRRRRRDDRO..',
      '..ORRRRRRDDROOO.',
      '.OORRRRRRDDOOWWO',
      '.OWWWWWWWWWWOWWO',
      'OWWWWWWWWWWWOOOO',
      '.OSSSSSSSSSO....',
      '..OOOOOOOOO.....',
    ],
    palette: {
      O: '#14111c',
      R: '#d92638',
      L: '#ff6b78',
      D: '#8c1220',
      W: '#ffffff',
      S: '#d8e3f2',
    },
  },
};

export const UI_ICON_SPRITES: Record<string, SpriteData> = Object.fromEntries(
  Object.entries(UI_ICON_DEFS).map(([key, { grid, palette }]) => [key, parsePixelGrid(grid, palette)]),
);
