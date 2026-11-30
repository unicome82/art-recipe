// Keep the thumbnail visible under the full-size image while it loads.
export function imageStyle(image: { color: string; src?: string; thumb?: string }) {
  const layers = [image.src, image.thumb].filter(Boolean).map((url) => `url("${url}")`);
  return {
    backgroundColor: image.color,
    ...(layers.length ? { backgroundImage: layers.join(', ') } : {}),
  };
}
