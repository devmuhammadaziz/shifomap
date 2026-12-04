export function cn(...parts: Array<string | number | boolean | null | undefined>) {
  return parts.filter((p) => typeof p === 'string' && p.length > 0).join(' ')
}
