import type { EnemyKind } from './types';

export interface SpritePair {
  normal: HTMLCanvasElement;
  flash: HTMLCanvasElement;
  width: number;
  height: number;
}

const PALETTES: Record<string, Record<string, string>> = {
  hero: {
    '.': '',
    'K': '#0F1115', // dark outline
    'A': '#9CA3AF', // steel armor
    'L': '#D1D5DB', // steel highlight
    'D': '#4B5563', // steel shadow
    'C': '#991B1B', // crimson cape
    'G': '#D97706', // bronze/amber visor trim
    'V': '#F59E0B', // glowing visor eye
    'B': '#451A03', // leather boots
  },
  slime: {
    '.': '',
    'K': '#0D1F12',
    'G': '#22C55E',
    'D': '#15803D',
    'L': '#86EFAC',
    'E': '#FEF08A',
  },
  skeleton: {
    '.': '',
    'K': '#111318',
    'W': '#E7E5E4',
    'S': '#A8A29E',
    'E': '#EF4444',
    'B': '#78350F',
  },
  zombie: {
    '.': '',
    'K': '#0E1410',
    'Z': '#4D7C0F',
    'D': '#365314',
    'C': '#57534E',
    'E': '#FACC15',
  },
  goblin: {
    '.': '',
    'K': '#11160E',
    'G': '#65A30D',
    'D': '#3F6212',
    'L': '#8B5A2B',
    'E': '#F97316',
    'M': '#CBD5E1',
  },
  orc: {
    '.': '',
    'K': '#160E0D',
    'O': '#7F1D1D',
    'B': '#991B1B',
    'S': '#57534E',
    'T': '#FDE68A',
    'E': '#FB923C',
  },
  demon: {
    '.': '',
    'K': '#140814',
    'R': '#B91C1C',
    'P': '#581C87',
    'H': '#F59E0B',
    'E': '#FDE047',
  },
  shadow_beast: {
    '.': '',
    'K': '#07070A',
    'P': '#3B0764',
    'D': '#1E1B4B',
    'E': '#C084FC',
    'C': '#6B21A8',
  },
  elite: {
    '.': '',
    'K': '#0C0A09',
    'A': '#334155',
    'G': '#FBBF24',
    'C': '#DC2626',
    'E': '#F97316',
  },
  boss: {
    '.': '',
    'K': '#09070B',
    'A': '#1F2937',
    'R': '#991B1B',
    'G': '#F59E0B',
    'F': '#EA580C',
    'P': '#7E22CE',
    'E': '#FDE047',
  },
};

const SPRITE_GRIDS: Record<string, string[]> = {
  hero: [
    '....KKKKKK....',
    '...KCCCCCCK...',
    '...KAAKKAAK...',
    '..KALLGGLLAK..',
    '..KADKVVKDKK..',
    '...KDDDDDDK...',
    '..KCCAAAACCK..',
    '.KCCALLLLACCk.'.replace('k', 'K'),
    '.KCKADDDDAKCK.',
    '..KKAAAAAAKK..',
    '...KDDKKDDK...',
    '...KBBKKBBK...',
    '..KBBK..KBBK..',
    '..KKK....KKK..',
  ],
  slime: [
    '..............',
    '..............',
    '....KKKKKK....',
    '..KKLLLLGGKK..',
    '.KLLGGGGGGGGK.',
    '.KLGGGGGGGGDK.',
    'KGGKEKGGKEKGDK',
    'KGGKEKGGKEKGDK',
    'KGGGGGGGGGGDDK',
    'KGGDDDDDDDDDDK',
    '.KDDDDDDDDDDK.',
    '..KKKKKKKKKK..',
  ],
  skeleton: [
    '....KKKKKK....',
    '...KWWWWWWK...',
    '..KWWKEKKEWWK.',
    '..KWWKWWKWWWK.',
    '...KWSWWSWSK..',
    '....KKKKKK....',
    '..KKWWKKWWKK..',
    '.KWSKWWWWKWSK.',
    '.KWK.KSSK.KWK.',
    '.....KWWK.....',
    '....KWKKWK....',
    '....KWKKWK....',
    '...KSSKKSSK...',
  ],
  zombie: [
    '....KKKKKK....',
    '...KZZZZZZK...',
    '..KZZKEKKEZK..',
    '..KZZZZZZZZK..',
    '...KZDZZDZK...',
    '.KKKKCCCCKKKK.',
    'KZZZKCCCCKZZZK',
    'KZZK.KCCK.KZZK',
    '.....KCCK.....',
    '....KDKKDK....',
    '....KDKKDK....',
    '...KDDKKDDK...',
  ],
  goblin: [
    '.KK........KK.',
    'KGGKK....KKGGK',
    '.KGGKKKKKKGGK.',
    '..KGGKEKEGGK..',
    '..KGGGGGGGGK..',
    '...KDDDDDDK...',
    '..KLLGGGGLLK..',
    '.KMMLKLLKLK...',
    '.KMM.KLLK.....',
    '....KDK.KDK...',
    '...KDDK.KDDK..',
  ],
  orc: [
    '..KK......KK..',
    '.KTTKKKKKKTTK.',
    '.KBBBOOOOBBBK.',
    'KBBKEKOOKEKBBK',
    'KOOOTOOOOOTOO.',
    'KSSSSSSSSSSSSK',
    'KBOOOOOOOOOOBK',
    'KBBKSSSSSSKBBK',
    '.KK.KSSSSK.KK.',
    '....KBBKBBK...',
    '...KSSK.KSSK..',
  ],
  demon: [
    '.KH........HK.',
    'KHHK......KHHK',
    '.KHHKKKKKKHHK.',
    '.KPPKRRRRKPPK.',
    'KPPPRKEKERPPPK',
    'KPPKRRRRRRKPPK',
    'KPK.KRRRRK.KPK',
    '.K..KPPPPK..K.',
    '....KRKKRK....',
    '...KPPKKPPK...',
  ],
  shadow_beast: [
    '..KK......KK..',
    '.KCPK....KPCK.',
    '.KPPKKKKKKPPK.',
    'KPPPKEKKKEPPPK',
    'KPPPPPPPPPPPPK',
    'KDDDDCCCCDDDDK',
    '.KDDKPPPPKDDK.',
    '.KDK.KDDK.KDK.',
    '.KK..KDDK..KK.',
  ],
  elite: [
    '..KG.KGGK.GK..',
    '..KGGKGGKGGK..',
    '...KAAAAAAK...',
    '..KAAKEEKAAK..',
    '.KCCAAAAAACCk.'.replace('k', 'K'),
    'KCCAGGGGGACCK.',
    'KCK.KAAAAK.KCK',
    '....KAAKAAK...',
    '...KAAK.KAAK..',
  ],
  boss: [
    '.KGG......GGK.',
    'KGGGKKKKKKGGGK',
    '.KGGKAAAAGGK..',
    'KAAAKREKERAAAK',
    'KAAKFFFFFFKAAK',
    'KRRKAAFFAAKRRK',
    'KRRAPPPPPPARRK',
    'KRAAPGGGGPAARK',
    '.KK.KAAAAK.KK.',
    '....KAAKAAK...',
    '...KRRK.KRRK..',
  ],
};

function renderGridToCanvas(grid: string[], palette: Record<string, string>, scale: number, flashOnly: boolean): HTMLCanvasElement {
  const rows = grid.length;
  const cols = grid[0]?.length ?? 12;
  const canvas = document.createElement('canvas');
  canvas.width = cols * scale;
  canvas.height = rows * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  for (let y = 0; y < rows; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = flashOnly ? '#FFFFFF' : color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return canvas;
}

export class PixelSpriteBank {
  private cache = new Map<string, SpritePair>();

  public getHeroSprite(): SpritePair {
    return this.getOrCreate('hero', 3);
  }

  public getEnemySprite(kind: EnemyKind): SpritePair {
    const scale = kind === 'boss' ? 5 : kind === 'elite' || kind === 'orc' ? 3.5 : 3;
    return this.getOrCreate(kind, scale);
  }

  private getOrCreate(key: string, scale: number): SpritePair {
    const existing = this.cache.get(key);
    if (existing) return existing;

    const grid = SPRITE_GRIDS[key] ?? SPRITE_GRIDS.slime;
    const palette = PALETTES[key] ?? PALETTES.slime;
    const pixelScale = Math.round(scale);
    const normal = renderGridToCanvas(grid, palette, pixelScale, false);
    const flash = renderGridToCanvas(grid, palette, pixelScale, true);

    const pair: SpritePair = {
      normal,
      flash,
      width: normal.width,
      height: normal.height,
    };
    this.cache.set(key, pair);
    return pair;
  }

  public createGroundTilePattern(): HTMLCanvasElement {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    // Dark medieval mossy stone courtyard base
    ctx.fillStyle = '#181B20';
    ctx.fillRect(0, 0, size, size);

    const tileSize = 64;
    for (let gy = 0; gy < 4; gy++) {
      for (let gx = 0; gx < 4; gx++) {
        const px = gx * tileSize;
        const py = gy * tileSize;
        const shade = ((gx * 7 + gy * 13) % 3);
        ctx.fillStyle = shade === 0 ? '#1C2026' : shade === 1 ? '#191C22' : '#1E2228';
        ctx.fillRect(px + 2, py + 2, tileSize - 4, tileSize - 4);

        // Subtle stone bevel highlight & mortar shadow
        ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
        ctx.fillRect(px + 2, py + 2, tileSize - 4, 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.fillRect(px, py + tileSize - 2, tileSize, 2);
        ctx.fillRect(px + tileSize - 2, py, 2, tileSize);

        // Occasional moss patch & cracked pebbles
        if ((gx + gy * 3) % 5 === 0) {
          ctx.fillStyle = '#243B2B';
          ctx.fillRect(px + 8, py + 44, 14, 8);
          ctx.fillStyle = '#2F4F38';
          ctx.fillRect(px + 12, py + 46, 6, 4);
        }
        if ((gx * 3 + gy) % 4 === 1) {
          ctx.fillStyle = '#2A2F38';
          ctx.fillRect(px + 34, py + 18, 6, 3);
          ctx.fillRect(px + 38, py + 21, 5, 2);
        }
      }
    }

    return canvas;
  }
}
