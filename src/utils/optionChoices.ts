/** Translation key for an option's shortened UI label. */
export function optionLabelKey(option: { label: string; category?: string }): string {
  // Subject and background levels share words such as Minimal with styles, so they get their own keys.
  // Subject levels run from simple to intricate, background levels from minimal to maximal.
  if (option.category === 'Depiction') return `Detail ${option.label}`;
  if (option.category === 'Background') return `Background ${option.label}`;
  // NEW options reuse labels such as Flat with other meanings, so they get their own keys.
  if (option.category?.startsWith('New ')) return `New ${option.label}`;
  return option.label.replace(' Modern', '').replace(/\s+illustration\b/gi, '');
}
