/**
 * BASELINE — import d'un export Apple Santé (v0.2)
 *
 * L'export est un ZIP contenant un `export.xml` qui pèse couramment de 200 Mo
 * à 1 Go. Deux conséquences qui décident de l'architecture :
 *
 * 1. **Le fichier ne monte jamais sur le serveur.** Le navigateur le lit en
 *    flux depuis le disque, en extrait l'agrégat quotidien — quelques milliers
 *    de lignes — et n'envoie que ça. L'export brut ne quitte pas la machine.
 *
 * 2. **Aucun analyseur DOM.** On balaie le texte par morceaux, en gardant le
 *    reliquat entre deux morceaux : une balise peut être coupée en deux.
 *
 * Fonctions pures, testées.
 */

import {
  METRIC_BY_KEY,
  metricsFor,
  normalizeUnit,
  stripPrefix,
  type Agg,
} from "@/lib/health-import/catalog";

/** Un enregistrement brut, tel qu'Apple l'écrit. */
export interface AppleRecord {
  type: string;
  sourceName: string;
  unit: string | null;
  startDate: string;
  endDate: string;
  value: string;
}

/** Une séance, avec ses statistiques éventuelles. */
export interface AppleWorkout {
  activityType: string;
  sourceName: string;
  duration: number | null;
  durationUnit: string | null;
  startDate: string;
  endDate: string;
  /** `WorkoutStatistics` imbriqués, indexés par type HealthKit abrégé. */
  stats: Record<string, { sum: number | null; average: number | null; maximum: number | null; unit: string | null }>;
}

const ATTR_RE = /([\w:]+)="([^"]*)"/g;

function attributes(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  let m: RegExpExecArray | null;
  ATTR_RE.lastIndex = 0;
  while ((m = ATTR_RE.exec(raw)) !== null) out[m[1]] = m[2];
  return out;
}

function num(v: string | undefined): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

const RECORD_RE = /<Record\s([^>]*?)\/?>/g;
const WORKOUT_OPEN = "<Workout ";
const WORKOUT_CLOSE = "</Workout>";
const STATS_RE = /<WorkoutStatistics\s([^>]*?)\/?>/g;

/**
 * Balayeur incrémental, pour les enregistrements comme pour les séances.
 *
 * Une séance n'est pas une balise auto-fermante : depuis iOS 16, ses distances
 * et ses calories vivent dans des `<WorkoutStatistics>` imbriqués. Il faut donc
 * garder le bloc entier, qui peut s'étaler sur plusieurs morceaux.
 */
export class ExportScanner {
  private tail = "";

  push(chunk: string): { records: AppleRecord[]; workouts: AppleWorkout[] } {
    const text = this.tail + chunk;
    const records: AppleRecord[] = [];
    const workouts: AppleWorkout[] = [];
    let consumed = 0;

    let m: RegExpExecArray | null;
    RECORD_RE.lastIndex = 0;
    while ((m = RECORD_RE.exec(text)) !== null) {
      const a = attributes(m[1]);
      if (a.type && a.startDate) {
        records.push({
          type: a.type,
          sourceName: a.sourceName ?? "",
          unit: a.unit ?? null,
          startDate: a.startDate,
          endDate: a.endDate ?? a.startDate,
          value: a.value ?? "",
        });
      }
      consumed = Math.max(consumed, m.index + m[0].length);
    }

    // Les séances, bloc par bloc.
    let openAt = text.indexOf(WORKOUT_OPEN);
    let firstUnterminated = -1;
    while (openAt !== -1) {
      const block = readWorkoutBlock(text, openAt);
      if (block == null) {
        // Bloc incomplet : il appartient au morceau suivant, entier.
        firstUnterminated = openAt;
        break;
      }
      const parsed = parseWorkout(block.raw);
      if (parsed) workouts.push(parsed);
      consumed = Math.max(consumed, block.end);
      openAt = text.indexOf(WORKOUT_OPEN, block.end);
    }

    // Le dernier `<` peut ouvrir une balise que ce morceau ne referme pas :
    // on le garde pour le morceau suivant. `>=` et non `>` — sans quoi un
    // morceau qui commence par `<` sans rien contenir d'autre voit son tampon
    // jeté, et l'enregistrement est perdu.
    const lastOpen = text.lastIndexOf("<");
    const keepFrom =
      firstUnterminated !== -1
        ? firstUnterminated
        : lastOpen >= consumed
          ? lastOpen
          : -1;

    this.tail = keepFrom === -1 ? "" : text.slice(keepFrom);
    return { records, workouts };
  }

  flush(): { records: AppleRecord[]; workouts: AppleWorkout[] } {
    const rest = this.push("");
    this.tail = "";
    return rest;
  }
}

/** Rend le bloc `<Workout …>` complet, ou `null` s'il est encore tronqué. */
function readWorkoutBlock(
  text: string,
  openAt: number,
): { raw: string; end: number } | null {
  const gt = text.indexOf(">", openAt);
  if (gt === -1) return null;

  // Balise auto-fermante : le bloc s'arrête là.
  if (text[gt - 1] === "/") return { raw: text.slice(openAt, gt + 1), end: gt + 1 };

  const close = text.indexOf(WORKOUT_CLOSE, gt);
  if (close === -1) return null;
  const end = close + WORKOUT_CLOSE.length;
  return { raw: text.slice(openAt, end), end };
}

function parseWorkout(raw: string): AppleWorkout | null {
  const headEnd = raw.indexOf(">");
  const a = attributes(raw.slice(WORKOUT_OPEN.length, headEnd));
  if (!a.startDate || !a.workoutActivityType) return null;

  const stats: AppleWorkout["stats"] = {};
  let m: RegExpExecArray | null;
  STATS_RE.lastIndex = 0;
  while ((m = STATS_RE.exec(raw)) !== null) {
    const s = attributes(m[1]);
    if (!s.type) continue;
    stats[stripPrefix(s.type)] = {
      sum: num(s.sum),
      average: num(s.average),
      maximum: num(s.maximum),
      unit: s.unit ?? null,
    };
  }

  return {
    activityType: a.workoutActivityType,
    sourceName: a.sourceName ?? "",
    duration: num(a.duration),
    durationUnit: a.durationUnit ?? null,
    startDate: a.startDate,
    endDate: a.endDate ?? a.startDate,
    // Les exports antérieurs à iOS 16 portent distance et calories en attributs.
    stats: {
      ...(a.totalDistance
        ? {
            Distance: {
              sum: num(a.totalDistance),
              average: null,
              maximum: null,
              unit: a.totalDistanceUnit ?? null,
            },
          }
        : {}),
      ...(a.totalEnergyBurned
        ? {
            ActiveEnergyBurned: {
              sum: num(a.totalEnergyBurned),
              average: null,
              maximum: null,
              unit: a.totalEnergyBurnedUnit ?? null,
            },
          }
        : {}),
      ...stats,
    },
  };
}

// ─────────────────────────────────────────────────────────────
// Dates
// ─────────────────────────────────────────────────────────────

/**
 * Apple écrit `2026-07-01 23:00:00 -0400` — ni de l'ISO 8601, ni quelque chose
 * que `Date.parse` sache lire. Il manque le `T` et les deux-points du décalage.
 * Une nuit mesurée avec `Date.parse` brut vaut zéro minute, en silence.
 */
export function parseAppleDate(value: string): number {
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\s*([+-]\d{2}):?(\d{2})|\s*Z)?$/.exec(
    value.trim(),
  );
  if (!m) return NaN;
  const [, date, time, offsetHours, offsetMinutes] = m;
  const zone = offsetHours != null ? `${offsetHours}:${offsetMinutes}` : "Z";
  return Date.parse(`${date}T${time}${zone}`);
}

export function minutesBetween(startIso: string, endIso: string): number {
  const ms = parseAppleDate(endIso) - parseAppleDate(startIso);
  return Number.isFinite(ms) ? Math.max(0, ms / 60_000) : 0;
}

/** Heure locale décimale — 23 h 30 devient 23,5. Sert au graphe de régularité. */
export function localHour(value: string): number | null {
  const m = /^\d{4}-\d{2}-\d{2}[ T](\d{2}):(\d{2})/.exec(value.trim());
  if (!m) return null;
  return Number(m[1]) + Number(m[2]) / 60;
}

// ─────────────────────────────────────────────────────────────
// Sommeil
// ─────────────────────────────────────────────────────────────

const SLEEP_STAGE: Record<string, "core" | "deep" | "rem" | "awake" | "unspecified"> = {
  HKCategoryValueSleepAnalysisAsleepUnspecified: "unspecified",
  HKCategoryValueSleepAnalysisAsleepCore: "core",
  HKCategoryValueSleepAnalysisAsleepDeep: "deep",
  HKCategoryValueSleepAnalysisAsleepREM: "rem",
  HKCategoryValueSleepAnalysisAwake: "awake",
};

/**
 * Une nuit se range au matin où elle se termine — la convention d'Apple comme
 * de Bevel.
 *
 * Mais tous les segments d'une nuit ne franchissent pas minuit : le « au lit »
 * de 22 h à 23 h se termine la veille. Le ranger à sa date de fin en ferait une
 * nuit distincte, et le tableau afficherait deux nuits là où il n'y en a
 * qu'une, dont l'une sans une minute de sommeil.
 *
 * Un segment qui se termine en soirée appartient donc à la nuit du lendemain.
 */
export const EVENING_HOUR = 18;

/** Au-delà, un « segment de sommeil » est une anomalie, pas une nuit. */
export const MAX_SLEEP_SEGMENT_MIN = 16 * 60;

export function sleepDay(endDateIso: string): string {
  const hour = localHour(endDateIso);
  const date = endDateIso.slice(0, 10);
  if (hour == null || hour < EVENING_HOUR) return date;
  return new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

export interface SleepNight {
  day: string;
  totalMin: number;
  coreMin: number;
  deepMin: number;
  remMin: number;
  awakeMin: number;
  inBedMin: number;
  /** Premier endormissement et dernier réveil, en heures locales décimales. */
  bedtimeHour: number | null;
  wakeHour: number | null;
  segments: number;
}

// ─────────────────────────────────────────────────────────────
// Agrégation quotidienne
// ─────────────────────────────────────────────────────────────

export interface DailyValue {
  day: string;
  /** Clé du catalogue. */
  metric: string;
  value: number;
  /** Sources ayant contribué, pour tracer une valeur douteuse. */
  sources: string[];
  samples: number;
}

/**
 * On garde des cumuls, jamais la liste des échantillons : une journée de pas
 * peut compter des centaines de relevés, et cinq ans d'export en feraient des
 * millions à retenir sans raison.
 */
interface Bucket {
  sum: number;
  count: number;
  min: number;
  max: number;
  sources: Set<string>;
  agg: Agg;
  lastAt: string;
  lastValue: number;
}

interface NightAccumulator {
  totalMin: number;
  coreMin: number;
  deepMin: number;
  remMin: number;
  awakeMin: number;
  inBedMin: number;
  firstAsleep: string | null;
  lastAsleepEnd: string | null;
  segments: number;
}

/**
 * Priorité entre sources quand plusieurs écrivent la même donnée.
 *
 * Apple Santé accumule la montre, le téléphone, Withings et Bevel pour une
 * même journée. Additionner les pas de la montre et du téléphone doublerait
 * le compte : on retient la source la plus fiable présente ce jour-là.
 */
export const SOURCE_PRIORITY = [/withings/i, /watch|montre/i, /bevel/i, /iphone/i];

export function preferredSource(sources: string[]): string | null {
  for (const rank of SOURCE_PRIORITY) {
    const match = sources.find((s) => rank.test(s));
    if (match) return match;
  }
  return sources[0] ?? null;
}

export interface WorkoutSession {
  activity: string;
  startedAt: string;
  endedAt: string;
  durationMin: number;
  distanceKm: number | null;
  energyKcal: number | null;
  avgHr: number | null;
  maxHr: number | null;
  source: string;
}

/**
 * Événements de catégorie : la valeur n'est pas un nombre mais un état
 * (« Stood », une sévérité de symptôme, un type d'alerte). Ce qui se compte,
 * c'est l'événement lui-même — un par enregistrement.
 */
const CATEGORY_EVENTS: Record<string, string> = {
  HKCategoryTypeIdentifierHandwashingEvent: "handwashing_count",
  HKCategoryTypeIdentifierToothbrushingEvent: "toothbrushing_count",
  HKCategoryTypeIdentifierAudioExposureEvent: "audio_exposure_events",
  HKCategoryTypeIdentifierHighHeartRateEvent: "high_hr_events",
  HKCategoryTypeIdentifierSexualActivity: "sexual_activity",
};

/**
 * Les symptômes d'Apple, regroupés sous une seule clé quotidienne.
 *
 * Neuf types pour vingt-deux enregistrements en cinq ans : une clé par
 * symptôme ferait neuf séries mortes. Ce qui se croise, c'est le signal
 * « quelque chose ne va pas ce jour-là » — le détail reste dans l'export.
 */
const SYMPTOM_TYPES = new Set([
  "HKCategoryTypeIdentifierHeadache",
  "HKCategoryTypeIdentifierSoreThroat",
  "HKCategoryTypeIdentifierFatigue",
  "HKCategoryTypeIdentifierSinusCongestion",
  "HKCategoryTypeIdentifierRunnyNose",
  "HKCategoryTypeIdentifierNightSweats",
  "HKCategoryTypeIdentifierDiarrhea",
  "HKCategoryTypeIdentifierChestTightnessOrPain",
  "HKCategoryTypeIdentifierWheezing",
]);

/**
 * Écartés en connaissance de cause — jamais mêlés aux « non catalogués »,
 * qui sont une question ouverte. Même distinction que côté Withings.
 */
export const DELIBERATELY_SKIPPED: Record<string, string> = {
  HKQuantityTypeIdentifierHeight:
    "taille — constante du profil, pas une série quotidienne",
  HKDataTypeSleepDurationGoal:
    "objectif de durée de sommeil — un réglage, pas une mesure",
};

export interface AggregateResult {
  values: DailyValue[];
  sleep: SleepNight[];
  workouts: WorkoutSession[];
  /** Types rencontrés mais non catalogués, avec leur volume. */
  unmapped: { type: string; count: number }[];
  /** Écartés volontairement, avec leur raison — pas une question ouverte. */
  excluded: { type: string; reason: string; count: number }[];
  /** Valeurs écartées faute de savoir convertir leur unité. */
  badUnits: { type: string; unit: string; count: number }[];
  /** Segments de sommeil trop longs pour être vrais. */
  implausibleSleep: number;
  /** Séances en double dans l'export, écartées avant écriture. */
  duplicateWorkouts: number;
  recordsSeen: number;
}

/**
 * Agrégateur incrémental.
 *
 * Un export de cinq ans contient plusieurs millions d'enregistrements — on ne
 * peut pas les garder pour les traiter à la fin. On les consomme au vol, et
 * seul l'agrégat quotidien survit : quelques dizaines de milliers d'entrées.
 */
export class Aggregator {
  private buckets = new Map<string, Bucket>();
  private nights = new Map<string, NightAccumulator>();
  private unmappedTypes = new Map<string, number>();
  private excludedTypes = new Map<string, number>();
  private badUnitTypes = new Map<string, number>();
  private sessions = new Map<string, WorkoutSession>();
  private duplicateWorkouts = 0;
  private implausibleSleep = 0;
  private seen = 0;

  add(records: Iterable<AppleRecord>): void {
    for (const r of records) {
      this.seen++;

      if (r.type === "HKCategoryTypeIdentifierSleepAnalysis") {
        this.addSleep(r);
        continue;
      }

      if (DELIBERATELY_SKIPPED[r.type]) {
        this.excludedTypes.set(r.type, (this.excludedTypes.get(r.type) ?? 0) + 1);
        continue;
      }

      // Une heure debout est un état, pas une quantité : seule « Stood »
      // compte pour une heure — « Idle » est l'absence de l'événement.
      if (r.type === "HKCategoryTypeIdentifierAppleStandHour") {
        if (r.value === "HKCategoryValueAppleStandHourStood") {
          this.push(r.startDate.slice(0, 10), "stand_hours", 1, "sum", r);
        }
        continue;
      }

      const eventKey = CATEGORY_EVENTS[r.type];
      if (eventKey) {
        this.push(r.startDate.slice(0, 10), eventKey, 1, "sum", r);
        continue;
      }

      if (SYMPTOM_TYPES.has(r.type)) {
        this.push(r.startDate.slice(0, 10), "symptom_count", 1, "sum", r);
        continue;
      }

      const metrics = metricsFor(r.type);
      if (metrics.length === 0) {
        this.unmappedTypes.set(r.type, (this.unmappedTypes.get(r.type) ?? 0) + 1);
        continue;
      }

      const raw = Number(r.value);
      if (!Number.isFinite(raw)) continue;

      const day = r.startDate.slice(0, 10);
      for (const metric of metrics) {
        const converted = normalizeUnit(raw, r.unit, metric.unit);
        if (converted == null) {
          // Une unité qu'on ne sait pas convertir se signale : la retenir
          // telle quelle donnerait une valeur fausse d'apparence normale.
          const key = `${r.type}|${r.unit ?? "?"}`;
          this.badUnitTypes.set(key, (this.badUnitTypes.get(key) ?? 0) + 1);
          continue;
        }
        this.push(day, metric.key, converted * (metric.scale ?? 1), metric.agg, r);
      }
    }
  }

  private push(day: string, metricKey: string, value: number, agg: Agg, r: AppleRecord) {
    const key = `${day}|${metricKey}`;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = {
        sum: 0,
        count: 0,
        min: Infinity,
        max: -Infinity,
        sources: new Set<string>(),
        agg,
        lastAt: "",
        lastValue: value,
      };
      this.buckets.set(key, bucket);
    }
    bucket.sum += value;
    bucket.count++;
    if (value < bucket.min) bucket.min = value;
    if (value > bucket.max) bucket.max = value;
    bucket.sources.add(r.sourceName);
    if (r.startDate > bucket.lastAt) {
      bucket.lastAt = r.startDate;
      bucket.lastValue = value;
    }
  }

  private addSleep(r: AppleRecord) {
    const day = sleepDay(r.endDate);
    const minutes = minutesBetween(r.startDate, r.endDate);

    // Un segment de plus de seize heures n'est pas une phase de sommeil : c'est
    // un enregistrement corrompu, ou deux nuits fusionnées par un changement de
    // fuseau. Le retenir donnerait « 21 h de sommeil en moyenne », un chiffre
    // faux mais assez plausible pour ne pas alerter.
    if (minutes > MAX_SLEEP_SEGMENT_MIN) {
      this.implausibleSleep++;
      return;
    }
    const night =
      this.nights.get(day) ??
      {
        totalMin: 0,
        coreMin: 0,
        deepMin: 0,
        remMin: 0,
        awakeMin: 0,
        inBedMin: 0,
        firstAsleep: null,
        lastAsleepEnd: null,
        segments: 0,
      };

    const stage = SLEEP_STAGE[r.value];

    if (r.value === "HKCategoryValueSleepAnalysisInBed") {
      night.inBedMin += minutes;
    } else if (stage === "awake") {
      night.awakeMin += minutes;
    } else if (stage) {
      night.totalMin += minutes;
      night.segments++;
      if (stage === "core") night.coreMin += minutes;
      if (stage === "deep") night.deepMin += minutes;
      if (stage === "rem") night.remMin += minutes;
      if (night.firstAsleep == null || r.startDate < night.firstAsleep) {
        night.firstAsleep = r.startDate;
      }
      if (night.lastAsleepEnd == null || r.endDate > night.lastAsleepEnd) {
        night.lastAsleepEnd = r.endDate;
      }
    }

    this.nights.set(day, night);
  }

  addWorkouts(workouts: Iterable<AppleWorkout>): void {
    for (const w of workouts) {
      const durationMin =
        w.duration != null
          ? (normalizeUnit(w.duration, w.durationUnit, "min") ?? 0)
          : minutesBetween(w.startDate, w.endDate);

      const distanceStat =
        w.stats.DistanceWalkingRunning ??
        w.stats.DistanceCycling ??
        w.stats.DistanceSwimming ??
        w.stats.DistanceDownhillSnowSports ??
        w.stats.Distance ??
        null;

      const energy = w.stats.ActiveEnergyBurned ?? null;
      const hr = w.stats.HeartRate ?? null;

      const session: WorkoutSession = {
        activity: w.activityType.replace("HKWorkoutActivityType", ""),
        startedAt: w.startDate,
        endedAt: w.endDate,
        durationMin: Math.round(durationMin * 10) / 10,
        distanceKm:
          distanceStat?.sum == null
            ? null
            : normalizeUnit(distanceStat.sum, distanceStat.unit, "km"),
        energyKcal:
          energy?.sum == null ? null : normalizeUnit(energy.sum, energy.unit, "kcal"),
        avgHr: hr?.average == null ? null : Math.round(hr.average),
        maxHr: hr?.maximum == null ? null : Math.round(hr.maximum),
        source: w.sourceName,
      };

      // Un export Apple contient des séances strictement identiques — même
      // instant, même activité, même appareil. Les envoyer telles quelles fait
      // échouer TOUT le lot : Postgres refuse un `ON CONFLICT DO UPDATE` dont
      // la même clé apparaît deux fois dans une seule instruction.
      //
      // On garde la plus renseignée : entre deux doublons, l'un porte parfois
      // les statistiques que l'autre n'a pas.
      const key = `${session.startedAt}|${session.activity}|${session.source}`;
      const existing = this.sessions.get(key);
      if (existing) {
        this.duplicateWorkouts++;
        if (richness(session) <= richness(existing)) continue;
      }
      this.sessions.set(key, session);
    }
  }

  get recordsSeen(): number {
    return this.seen;
  }

  get workoutCount(): number {
    return this.sessions.size;
  }

  result(): AggregateResult {
    const values: DailyValue[] = [];

    for (const [key, b] of this.buckets) {
      const sep = key.indexOf("|");
      const day = key.slice(0, sep);
      const metricKey = key.slice(sep + 1);
      let value: number;
      switch (b.agg) {
        case "sum":
          value = b.sum;
          break;
        case "mean":
          value = b.sum / b.count;
          break;
        case "max":
          value = b.max;
          break;
        case "min":
          value = b.min;
          break;
        case "last":
          value = b.lastValue;
          break;
      }
      const decimals = METRIC_BY_KEY.get(metricKey)?.decimals ?? 2;
      values.push({
        day,
        metric: metricKey,
        value: Number(value.toFixed(decimals)),
        sources: [...b.sources],
        samples: b.count,
      });
    }

    values.sort((a, b) => a.day.localeCompare(b.day) || a.metric.localeCompare(b.metric));

    const sleep: SleepNight[] = [...this.nights.entries()]
      .map(([day, n]) => ({
        day,
        totalMin: Math.round(n.totalMin),
        coreMin: Math.round(n.coreMin),
        deepMin: Math.round(n.deepMin),
        remMin: Math.round(n.remMin),
        awakeMin: Math.round(n.awakeMin),
        inBedMin: Math.round(n.inBedMin),
        bedtimeHour: n.firstAsleep ? localHour(n.firstAsleep) : null,
        wakeHour: n.lastAsleepEnd ? localHour(n.lastAsleepEnd) : null,
        segments: n.segments,
      }))
      .filter((n) => n.totalMin > 0 || n.inBedMin > 0)
      .sort((a, b) => a.day.localeCompare(b.day));

    return {
      values,
      sleep,
      workouts: [...this.sessions.values()].sort((a, b) =>
        a.startedAt.localeCompare(b.startedAt),
      ),
      unmapped: [...this.unmappedTypes.entries()]
        .map(([type, count]) => ({ type, count }))
        .sort((a, b) => b.count - a.count),
      excluded: [...this.excludedTypes.entries()]
        .map(([type, count]) => ({
          type,
          reason: DELIBERATELY_SKIPPED[type],
          count,
        }))
        .sort((a, b) => b.count - a.count),
      badUnits: [...this.badUnitTypes.entries()]
        .map(([key, count]) => {
          const [type, unit] = key.split("|");
          return { type, unit, count };
        })
        .sort((a, b) => b.count - a.count),
      implausibleSleep: this.implausibleSleep,
      duplicateWorkouts: this.duplicateWorkouts,
      recordsSeen: this.seen,
    };
  }
}

/** Combien de champs une séance renseigne — sert à départager deux doublons. */
function richness(s: WorkoutSession): number {
  return [s.distanceKm, s.energyKcal, s.avgHr, s.maxHr].filter((v) => v != null).length;
}

/** Passe unique — pratique pour les tests et les petits exports. */
export function aggregate(
  records: Iterable<AppleRecord>,
  workouts: Iterable<AppleWorkout> = [],
): AggregateResult {
  const a = new Aggregator();
  a.add(records);
  a.addWorkouts(workouts);
  return a.result();
}
