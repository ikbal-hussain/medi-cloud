import type { ZodType } from 'zod';

export type FieldErrors = Partial<Record<string, string>>;

/**
 * Checks form values with the same zod schema the API uses, so the form refuses exactly what the API would, with
 * the same messages. Returns the first message per field, or null when the values pass.
 */
export function validate(schema: ZodType, values: unknown): FieldErrors | null {
  const result = schema.safeParse(values);
  if (result.success) return null;
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? 'form');
    errors[field] ??= issue.message;
  }
  return errors;
}

/** Today as YYYY-MM-DD in the visitor's own time zone (toISOString would give UTC's date). */
export const today = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

/** "28 Nov 2026" in the visitor's locale. */
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
