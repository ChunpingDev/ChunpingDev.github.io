export type Direction = 'D' | 'L' | 'U' | 'R';
export type Token = 'A' | 'B' | 'C' | 'D' | 'X' | 'Y' | '*' | '#' | '.';
export interface Level {
  id: string;
  rows: string[];
  port: number;
  ports?: number[];
  buoy?: number;
  colors?: ('X' | 'Y')[];
  tide: string;
  energy: number;
  par: number;
  route?: number[];
}
export interface State {
  b: string;
  buoy?: number | null;
  reverse?: boolean;
  phase?: number;
  m: number;
  e: number;
  k: number;
}
export interface Group {
  a: number[];
  square: number;
  color: Token;
}
export type Status = 'play' | 'won' | 'flat' | 'stuck';
export interface Transition {
  g: Group;
  d: Direction;
  shifts: [number, number, Token][];
  sent: boolean;
  deliveries: number[];
  next: State;
}
export interface Engine {
  refill(state: State): State;
  start(l: Level): State;
  dir(l: Level, s: State, offset?: number): Direction;
  count(b: string): number;
  groups(b: string): Group[];
  dock(l: Level): number;
  docks(l: Level): number[];
  move(l: Level, s: State, i: number): Transition | null;
  advance(l: Level, s: State, g: Group, track?: boolean): Transition;
  status(s: State): Status;
}
export interface SaveV2 {
  version: 2;
  medals: Record<string, 1 | 2 | 3>;
  pref: { music: number; fx: number; reduce: boolean };
  night: { day: number; best: number };
}

export interface SaveV3 {
  version: 3;
  medals: SaveV2['medals'];
  night: SaveV2['night'];
  stats: {
    moves: number;
    deliveries: number;
    clears: number;
    wins: number;
    three: number;
    rated: number;
    storm: Record<string, number>;
    sea: number;
  };
  cats: number[];
  cosmetics: { owned: string[]; skin: number; outfit: number; boat: number };
  stars: number;
  streak: { lastDay: number; count: number };
  seenTips: Record<string, boolean>;
  settings: SaveV2['pref'] & {
    warn: boolean;
    stormWarn: boolean;
    haptics: boolean;
    colorblind: boolean;
    language: string;
  };
}
export interface Solver {
  solve(
    l: Level,
    s: State,
    options?: { limit?: number },
  ): { n: number; route: number[]; ways: number } | null | 'unknown';
  isWinnable(l: Level, s: State): boolean | 'unknown';
  nextHint(l: Level, s: State): number | null;
}

export interface SaveV4 extends Omit<SaveV3, 'version' | 'cosmetics'> {
  version: 4;
  coins: number;
  tokens: number;
  hintAdUntil: number;
  skips: Record<string, boolean>;
  failures: Record<string, number>;
  freeContinue: boolean;
  freeHints: Record<string, boolean>;
  gift: { day: number; index: number; extra: number };
  tasks: { day: number; list: { key: string; count: number; paid: boolean }[] };
  cosmetics: SaveV3['cosmetics'] & { sky: number };
}
