export default function PaletteSwatch({ id, label }: { id: string; label?: string }) {
  return (
    <span
      className="palette-swatch"
      data-palette={id}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span />
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}
