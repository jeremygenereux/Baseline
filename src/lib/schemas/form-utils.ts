import type { ZodError, ZodType } from "zod";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

/**
 * Les champs numériques sont saisis en texte ; les schémas de `entry.ts` font
 * la conversion. On valide donc à la soumission puis on reporte les problèmes
 * sur les champs concernés.
 */
export function applyZodIssues<T extends FieldValues>(
  error: ZodError,
  setError: UseFormSetError<T>,
): void {
  for (const issue of error.issues) {
    const path = issue.path.join(".");
    if (!path) continue;
    setError(path as Path<T>, { type: "zod", message: issue.message });
  }
}

export function applyServerFieldErrors<T extends FieldValues>(
  fieldErrors: Record<string, string[]> | undefined,
  setError: UseFormSetError<T>,
): void {
  for (const [path, messages] of Object.entries(fieldErrors ?? {})) {
    if (path === "_") continue;
    setError(path as Path<T>, { type: "server", message: messages[0] });
  }
}

/** Parse une valeur de champ en nombre, ou `null` si le champ est vide. */
export function toNumber(value: string | undefined | null): number | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function parseOr<T>(schema: ZodType<T>, value: unknown): T | null {
  const result = schema.safeParse(value);
  return result.success ? result.data : null;
}

/** Horodatage local au format attendu par `<input type="datetime-local">`. */
export function localDateTimeValue(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function localDateValue(date = new Date()): string {
  return localDateTimeValue(date).slice(0, 10);
}
