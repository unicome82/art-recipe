import {
  activeColorOption,
  builderCategories,
  imageCategories,
  selectionVersion,
  type Option,
  type Selection,
} from './promptBuilder.ts';
/** The summary mirrors active Builder categories (gallery images add texture, mockups the background level); hidden choices stay out. */
export function selectedBuilderOptions(
  catalog: Option[],
  selection: Selection,
  photo: boolean,
  design = false,
  image = false,
): Option[] {
  const categories = new Set([
    ...(image ? imageCategories : builderCategories)(photo, design, selectionVersion(selection)),
    ...(image ? [] : ['Background']),
    ...catalog.filter((option) => option.groupLabel).map((option) => option.category),
  ]);
  return [...categories].flatMap((category) =>
    (selection[category] ?? []).flatMap((id) =>
      catalog.filter(
        (option) =>
          option.category === category &&
          option.id === id &&
          activeColorOption(selection, category, id),
      ),
    ),
  );
}
