import { useTranslation } from 'react-i18next';
import Icon from '../Icon';
import PaletteSwatch from './PaletteSwatch';
import {
  depictionDefault,
  detailCategories,
  isCustomOption,
  isTypographyEnabled,
  hasBackground,
  hasSubject,
  isRequired,
  composition,
  palette,
  textHierarchy,
  selectionVersion,
  type Option,
  type Selection,
} from '../../utils/promptBuilder';
import { selectedBuilderOptions } from '../../utils/selectedOptions';
import { optionLabelKey } from '../../utils/optionChoices';
export interface SelectedOptionsProps {
  catalog: Option[];
  selection: Selection;
  fields: Record<string, string>;
  photo: boolean;
  design?: boolean;
  remove?: (category: string, id: string) => void;
  english?: boolean;
  hideType?: boolean;
  /** Mockup settings show the depiction level instead of a single image's ratio. */
  mockup?: boolean;
}
export default function SelectedOptions({
  catalog,
  selection,
  fields,
  photo,
  design = false,
  remove,
  english = false,
  hideType = false,
  mockup = false,
}: SelectedOptionsProps) {
  const { t } = useTranslation(undefined, english ? { lng: 'en' } : undefined);
  const subjectOn = hasSubject(fields);
  const backgroundOn = hasBackground(fields);
  // Disabled subject and background choices are hidden in every summary.
  const options = selectedBuilderOptions(catalog, selection, photo, design, !mockup).filter(
    (option) =>
      (remove || !detailCategories.includes(option.category)) &&
      (subjectOn || !['Depiction', composition].includes(option.category)) &&
      (backgroundOn || option.category !== 'Background') &&
      (isTypographyEnabled(fields) || option.category !== textHierarchy),
  );
  const depiction = catalog.find(
    (option) =>
      option.category === 'Depiction' &&
      option.id === (selection.Depiction?.[0] ?? depictionDefault(selection)),
  );
  const optionLabel = (option: Option) =>
    isCustomOption(option) ? option.label : t(optionLabelKey(option));
  const categoryLabel = (option: Option) => option.groupLabel ?? t(option.category);
  // Subject and background share level names, so their chips name what they describe.
  const chipLabel = (option: Option) =>
    option.category === 'Background'
      ? t('Background level {{label}}', { label: optionLabel(option) })
      : optionLabel(option);
  const fixedOptions = [
    ...(hideType
      ? []
      : [
          {
            key: 'type',
            title: t('Type'),
            label: t(design ? 'Design' : photo ? 'Photo' : 'Illustration'),
          },
        ]),
    ...(mockup || !fields['Aspect Ratio']
      ? []
      : [{ key: 'ratio', title: t('Aspect ratio'), label: fields['Aspect Ratio'] }]),
    // Typography has no style to pick, so its switch shows as one fixed chip.
    ...(isTypographyEnabled(fields)
      ? [{ key: 'typography', title: t('Typography'), label: t('Typography') }]
      : []),
    ...(remove && mockup && depiction && subjectOn
      ? [
          {
            key: 'depiction',
            title: t('Depiction'),
            label: t('Subject level {{label}}', { label: optionLabel(depiction) }),
          },
        ]
      : []),
  ];
  if (!remove) {
    if (mockup) {
      options.sort((a, b) => Number(a.category === palette) - Number(b.category === palette));
    }
    const tags = [
      ...fixedOptions,
      ...options.map((option) => ({
        key: `${option.category}:${option.id}`,
        title: `${categoryLabel(option)}: ${optionLabel(option)}`,
        label:
          option.category === palette && !isCustomOption(option) ? (
            <PaletteSwatch id={option.id} label={optionLabel(option)} />
          ) : (
            chipLabel(option)
          ),
      })),
    ];
    const isComposition = (tag: (typeof tags)[number]) => tag.key.startsWith(`${composition}:`);
    tags.sort((a, b) => Number(isComposition(b)) - Number(isComposition(a)));
    return (
      <div className="option-tags" role="group" aria-label={t('Selected options')}>
        {tags.map((tag) => (
          <span key={tag.key} title={tag.title}>
            {tag.label}
          </span>
        ))}
      </div>
    );
  }
  // The editable Builder summary also shows which sections are switched off.
  const inactiveOptions = [
    ...(!subjectOn ? [{ key: 'no-subject', title: t('Depiction'), label: t('No subject') }] : []),
    ...(!backgroundOn
      ? [{ key: 'no-background', title: t('Background'), label: t('No background') }]
      : []),
  ];
  return (
    <div className="selected-options" role="group" aria-label={t('Selected options')}>
      {[...fixedOptions, ...inactiveOptions].map((option) => (
        <span className="selected-option fixed-option" key={option.key} title={option.title}>
          {option.label}
        </span>
      ))}
      {options.map((option) => {
        const label = chipLabel(option);
        const required =
          isRequired(option.category, selectionVersion(selection)) &&
          selection[option.category]?.length === 1;
        return (
          <span
            className={'selected-option' + (required ? ' fixed-option' : '')}
            key={`${option.category}:${option.id}`}
            title={`${categoryLabel(option)}: ${optionLabel(option)}`}
          >
            <span className="selected-option-label">{label}</span>
            {/* Required styles always keep a choice, so their chips cannot be removed. */}
            {!required && (
              <button
                className="selected-option-remove"
                aria-label={t('Remove {{label}} option', { label })}
                onClick={() => remove(option.category, option.id)}
              >
                <Icon name="close" size="16" />
              </button>
            )}
          </span>
        );
      })}
    </div>
  );
}
