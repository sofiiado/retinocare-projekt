export function isValidPwz(value) {
  if (!/^\d{7}$/.test(value)) return false
  const digits = [...value].map(Number)
  const check = digits.slice(1).reduce((sum, digit, i) => sum + digit * (i + 1), 0) % 11
  return check !== 0 && check !== 10 && check === digits[0]
}

export const NIL_REGISTRY_URL = 'https://rejestr.nil.org.pl/'
