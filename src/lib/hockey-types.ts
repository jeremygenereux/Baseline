/**
 * Types du domaine hockey, sans dépendance serveur.
 *
 * Séparés de `lib/data/hockey.ts`, qui porte `server-only` : les composants
 * clients ont besoin de ces formes, pas de la couche d'accès aux données.
 */

export interface GameSummary {
  id: string;
  playedOn: string;
  weekNo: number | null;
  opponent: string | null;
  isHome: boolean | null;
  scoreFor: number | null;
  scoreAgainst: number | null;
  shiftCount: number;
  toiS: number;
  iceShare: number | null;
  avgShiftS: number | null;
  longestShiftS: number | null;
  restAvgS: number | null;
  /** `null` = colonne non renseignée à la source. Zéro mesuré ≠ absence. */
  ozS: number | null;
  dzS: number | null;
  goals: number;
  assists: number;
  points: number;
  sog: number;
  blocks: number;
  hits: number;
  giveaways: number;
  plusMinus: number;
  distanceTotalM: number | null;
  distanceAvgM: number | null;
  vmaxAvg: number | null;
  explosivityAvg: number | null;
  hrMaxAvg: number | null;
  kcalTotal: number | null;
}

export interface SeasonTotals {
  season: string;
  calibre: string | null;
  games: number;
  shiftCount: number;
  toiS: number;
  toiAvgS: number | null;
  points: number;
  sog: number;
  blocks: number;
  hits: number;
  giveaways: number;
  plusMinus: number;
  passPct: number | null;
  distanceTotalM: number | null;
  vmaxAvg: number | null;
  explosivityAvg: number | null;
  kcalTotal: number | null;
}

export interface Period {
  label: string;
  seq: number;
  ytStartS: number | null;
  ytEndS: number | null;
  durationS: number | null;
  scoreHome: number | null;
  scoreAway: number | null;
}

export interface Shift {
  id: string;
  periodLabel: string | null;
  shiftNo: number | null;
  htId: number | null;
  startTime: string | null;
  endTime: string | null;
  durationS: number | null;
  restS: number | null;
  timeOzS: number | null;
  timeDzS: number | null;
  goals: number;
  assists: number;
  points: number;
  sog: number;
  blocks: number;
  passesAttempted: number;
  passesCompleted: number;
  hits: number;
  giveaways: number;
  teamGf: number;
  teamGa: number;
  plusMinus: number;
  bodychecks: number;
  pimS: number;
  manpower: string | null;
  distanceM: number | null;
  avgSpeedKmh: number | null;
  maxSpeedKmh: number | null;
  explosivityIndex: number | null;
  hrMin: number | null;
  hrMax: number | null;
  hrAmplitude: number | null;
  calories: number | null;
  ytStartS: number | null;
  ytEndS: number | null;
  highlight: boolean;
  observation: string | null;
}

export interface GameDetail {
  id: string;
  playedOn: string;
  startTime: string | null;
  league: string | null;
  season: string | null;
  calibre: string | null;
  weekNo: number | null;
  venue: string | null;
  surface: string | null;
  city: string | null;
  teamHome: string | null;
  teamAway: string | null;
  scoreHome: number | null;
  scoreAway: number | null;
  isHome: boolean | null;
  videoUrl: string | null;
  periods: Period[];
  shifts: Shift[];
  summary: GameSummary | null;
}

/** Le nom d'équipe du sujet — sert à nommer l'adversaire. */
export const MY_TEAM = "La Puck Patrouille";
