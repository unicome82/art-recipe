/** File names are data, never translation keys. Samples keep their original English labels. */
export function imageName(image: { fileName?: string; label: string; index?: number }): string {
  if (image.fileName) return image.fileName;
  return image.index === undefined
    ? image.label
    : `${image.label} ${String(image.index + 1).padStart(2, '0')}`;
}

export const minFilenamePrefixLength = 3;
export const maxFilenamePrefixLength = 8;

export function filenamePrefix(value: unknown) {
  const prefix = typeof value === 'string' ? value.trim() : '';
  return prefix.length >= minFilenamePrefixLength &&
    prefix.length <= maxFilenamePrefixLength &&
    /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(prefix)
    ? prefix
    : '';
}

// Derive a stable fallback from the random account ID, without using the email.
export function automaticFilenamePrefix(userId: string) {
  let hash = 2166136261;
  for (let index = 0; index < userId.length; index++) {
    hash = Math.imul(hash ^ userId.charCodeAt(index), 16777619);
  }
  let value = hash >>> 0;
  let prefix = '';
  for (let index = 0; index < 7; index++) {
    prefix = String.fromCharCode(97 + (value % 26)) + prefix;
    value = Math.floor(value / 26);
  }
  return prefix;
}
