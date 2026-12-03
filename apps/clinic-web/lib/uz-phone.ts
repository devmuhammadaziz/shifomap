function paint(digits: string): string {
  const parts = [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 7), digits.slice(7, 9)].filter(Boolean)
  return ['+998', ...parts].join(' ')
}

/** Digits after 998. An Uzbekistan mobile number is 9 digits. */
export function uzNationalDigits(value: string): string {
  let digits = value.replace(/\D/g, '')
  if (digits.startsWith('998')) digits = digits.slice(3)
  return digits.slice(0, 9)
}

/**
 * Keeps +998 fixed and groups the rest as +998 99 999 99 99.
 * `previous` lets Backspace remove a digit when the key only deletes a space.
 */
export function formatUzPhone(raw: string, previous = ''): string {
  const prev = uzNationalDigits(previous)
  const rawDigits = raw.replace(/\D/g, '')

  if (!rawDigits.startsWith('998')) {
    if (prev.length === 0) {
      if (raw.includes('+') || rawDigits.length < 2) return '+998'
      return paint(rawDigits.slice(0, 9))
    }
    if (rawDigits.length > 0 && !raw.includes('+')) return paint(rawDigits.slice(0, 9))
    return paint(prev)
  }

  let digits = rawDigits.slice(3)
  if (previous && digits === prev && raw.length < previous.length) digits = prev.slice(0, -1)
  return paint(digits.slice(0, 9))
}

export function uzPhoneOrNull(value: string): string | null {
  const digits = uzNationalDigits(value)
  if (digits.length !== 9) return null
  return paint(digits)
}
