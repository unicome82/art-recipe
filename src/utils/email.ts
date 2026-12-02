// A quick shape check before sign-in buttons turn on; the server still decides.
export function looksLikeEmail(value: string) {
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value.trim());
}
