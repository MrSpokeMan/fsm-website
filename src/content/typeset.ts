/** Polish typography: a one-letter word must not end a line. */
export function typeset<T>(value: T): T {
  if (typeof value === 'string') return value.replace(/(?<=^|\s)([aiouwz])\s+/gi, '$1\u00a0') as T;
  if (Array.isArray(value)) return value.map(typeset) as T;
  return Object.fromEntries(Object.entries(value as object).map(([key, item]) => [key, typeset(item)])) as T;
}
