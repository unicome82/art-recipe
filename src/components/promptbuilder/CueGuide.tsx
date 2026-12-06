import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { closeSheet } from '../../utils/sheetDialogs';
import { optionLabelKey } from '../../utils/optionChoices';
import cueKo from '../../locales/cueKo';
import Icon from '../Icon';
import {
  colorCount,
  colorIntensity,
  composition,
  contrast,
  isCustomOption,
  palette,
  textHierarchy,
  type ImageType,
  type Option,
} from '../../utils/promptBuilder';

interface Props {
  catalog: Option[];
  type: ImageType;
  tabs: ReactNode;
  close: () => void;
}
const typeName = { illustration: 'Illustration', photo: 'Photo', design: 'Design' } as const;
/** Builder categories in Builder order, each with the title the Builder shows for it. */
export function cueGuideCategories(type: ImageType): [string, string][] {
  const prefix = `New ${typeName[type]}`;
  return [
    ['Depiction', 'Depiction'],
    ['Background', 'Background'],
    [composition, composition],
    [`${prefix} Style`, 'Style'],
    ...(type === 'design' ? [[`${prefix} Format`, 'Format'] as [string, string]] : []),
    [`${prefix} Technique`, 'Technique'],
    [colorCount, colorCount],
    [colorIntensity, colorIntensity],
    [palette, palette],
    [contrast, contrast],
    ['Tone', 'Tone'],
    [textHierarchy, textHierarchy],
  ];
}
// Every option's prompt Cue, with its Korean reading when the page is in Korean.
export default function CueGuide({ catalog, type, tabs, close }: Props) {
  const { t, i18n } = useTranslation();
  const korean = i18n.resolvedLanguage === 'ko';
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dismiss = () => closeSheet(dialogRef.current, close);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className="modal builder-settings-dialog builder-cue-guide"
      aria-labelledby={titleId}
      data-own-cancel=""
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        dismiss();
      }}
    >
      <div className="builder-settings-heading">
        <h2 id={titleId}>{t('Cue guide')}</h2>
        <button
          className="icon-button close-button"
          aria-label={t('Close dialog')}
          onClick={dismiss}
        >
          <Icon name="close" size="24" className="w200" />
        </button>
      </div>
      {tabs}
      <div className="builder-settings-scroll">
        {cueGuideCategories(type).map(([category, title]) => {
          const options = catalog.filter((option) => option.category === category);
          if (!options.length) return null;
          return (
            <section className="option-section" key={category}>
              <h3 className="option-heading">{t(title)}</h3>
              <dl className="cue-list">
                {options.map((option) => {
                  const custom = isCustomOption(option);
                  const reading = custom ? '' : cueKo[`${category}:${option.id}`];
                  return (
                    <div key={option.id}>
                      <dt>{custom ? option.label : t(optionLabelKey(option))}</dt>
                      <dd>
                        <span lang="en">{custom ? option.prompt : option.cue}</span>
                        {korean && reading && <span lang="ko">{reading}</span>}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          );
        })}
      </div>
    </dialog>
  );
}
