import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { closeSheet } from '../../utils/sheetDialogs';
import Toast from '../Toast';
import {
  optionKey,
  settingsCategories,
  visibleBuilderOptions,
  type BuilderOptions,
} from '../../utils/builderOptions';
import { optionLabelKey } from '../../utils/optionChoices';
import Icon from '../Icon';
import {
  colorCategories,
  isCustomOption,
  legacyPalettes,
  palette,
  type BuilderVersion,
  type ImageType,
  type Option,
} from '../../utils/promptBuilder';

interface Props {
  /** The catalog of the Builder being set up; OLD and NEW keep separate settings. */
  catalog: Option[];
  version: BuilderVersion;
  options: BuilderOptions;
  paid: boolean;
  type: ImageType;
  tabs: ReactNode;
  save: (options: BuilderOptions) => boolean;
  cancel: () => void;
}

export default function BuilderSettings({
  catalog,
  version,
  options,
  paid,
  type,
  tabs,
  save,
  cancel,
}: Props) {
  const { t } = useTranslation();
  const [settings, setSettings] = useState(options);
  const [error, setError] = useState(false);
  const [adding, setAddingCategory] = useState<string | null>(null);
  const [optionReady, setOptionReady] = useState(false);
  function setAdding(category: string | null) {
    setOptionReady(false);
    setAddingCategory(category);
  }
  const [showPaywall, setShowPaywall] = useState(false);
  const paywallTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(paywallTimer.current), []);
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  // The sheet slides down before the builder removes it.
  const dismiss = () => closeSheet(dialogRef.current, cancel);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  function openCustomCategory() {
    if (paid) {
      setAdding(adding === '' ? null : '');
      return;
    }
    window.clearTimeout(paywallTimer.current);
    setShowPaywall(true);
    paywallTimer.current = window.setTimeout(() => setShowPaywall(false), 2800);
  }
  const customGroups = paid
    ? new Map(
        settings.custom.flatMap((option) =>
          option.groupLabel ? [[option.category, option.groupLabel]] : [],
        ),
      )
    : new Map<string, string>();
  const categories = settingsCategories(type, version);
  const groups = new Map([
    ...categories.map(
      (category) =>
        [
          category,
          t(
            ['Illustration Style', 'Photo Style'].includes(category)
              ? 'Style'
              : category.startsWith('New ') && !colorCategories.includes(category)
                ? (category.split(' ').at(-1) ?? category)
                : category,
          ),
        ] as const,
    ),
    ...customGroups,
  ]);
  const available = [...catalog, ...settings.custom].filter(
    (option) => option.category !== palette || !legacyPalettes.includes(option.id),
  );
  const visible = new Set(visibleBuilderOptions(available, settings.hidden).map(optionKey));

  function addOption(event: FormEvent<HTMLFormElement>, category?: string) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const label = String(data.get('label') ?? '');
    const prompt = String(data.get('prompt') ?? '');
    const description = String(data.get('description') ?? '').trim();
    const groupLabel = category ? customGroups.get(category) : String(data.get('group') ?? '');
    if (
      !label.trim() ||
      !prompt.trim() ||
      !description ||
      (!category && !groupLabel?.trim()) ||
      (!category && !paid)
    )
      return;
    const option: Option = {
      id: `custom-${crypto.randomUUID()}`,
      category: category ?? `custom-${crypto.randomUUID()}`,
      label,
      prompt,
      description,
      path: '',
      ...(groupLabel ? { groupLabel } : {}),
    };
    setSettings((current) => ({ ...current, custom: [...current.custom, option] }));
    event.currentTarget.reset();
    setAdding(null);
  }

  function optionForm(category?: string) {
    return (
      <form
        className="option-form"
        onInput={(event) => {
          const values = new FormData(event.currentTarget);
          setOptionReady(
            [...values.values()].every((value) => typeof value === 'string' && value.trim()),
          );
        }}
        onSubmit={(event) => addOption(event, category)}
      >
        {!category && (
          <label className="group">
            <span>{t('Category name')}</span>
            <input name="group" required maxLength={60} />
          </label>
        )}
        <label className="title">
          <span>{t('Option name')}</span>
          <input name="label" required maxLength={60} />
        </label>
        <label className="description">
          <span>{t('Option description')}</span>
          <input name="description" required maxLength={200} />
        </label>
        <label className="prompt">
          <span>{t('Option prompt')}</span>
          <textarea name="prompt" required rows={4} maxLength={1000} />
        </label>
        {optionReady && (
          <button className="primary action-button" type="submit">
            {t(category ? 'Add option' : 'Add category')}
          </button>
        )}
      </form>
    );
  }

  const label = (option: Option) =>
    isCustomOption(option) ? option.label : t(optionLabelKey(option));

  return (
    <dialog
      ref={dialogRef}
      className="modal builder-settings-dialog"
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
        <h2 id={titleId}>{t('Create your own options')}</h2>
        <button
          className="icon-button close-button"
          aria-label={t('Close dialog')}
          onClick={dismiss}
        >
          <Icon name="close" size="24" className="w200" />
        </button>
      </div>
      <div className="builder-settings-scroll">
        <div className="builder-settings">
          {tabs}
          {[...groups].map(([category, title]) => {
            const groupOptions = available.filter((option) => option.category === category);
            const count = groupOptions.filter((option) => visible.has(optionKey(option))).length;
            return (
              <section className="option-section" key={category}>
                <h3 className="option-heading">{title}</h3>
                <div className="option-list">
                  {groupOptions.map((option) => {
                    const key = optionKey(option);
                    const checked = visible.has(key);
                    const lastVisible = checked && count === 1;
                    return (
                      <div className="visibility" key={key}>
                        <button
                          type="button"
                          className="option-choice"
                          aria-pressed={checked}
                          aria-disabled={lastVisible}
                          onClick={() => {
                            if (lastVisible) return;
                            setSettings((current) => ({
                              ...current,
                              hidden: checked
                                ? [...current.hidden, key]
                                : current.hidden.filter((id) => id !== key),
                            }));
                          }}
                        >
                          <span>{label(option)}</span>
                        </button>
                        {isCustomOption(option) && (
                          <button
                            type="button"
                            className="icon-button remove"
                            aria-label={t('Remove {{label}} option', { label: label(option) })}
                            onClick={() =>
                              setSettings((current) => ({
                                hidden: current.hidden.filter((id) => id !== key),
                                custom: current.custom.filter((item) => item.id !== option.id),
                              }))
                            }
                          >
                            <Icon name="close" size="16" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <button
                    className="secondary add-option"
                    aria-label={t(
                      adding === category ? 'Cancel adding option' : 'Add option to {{category}}',
                      { category: title },
                    )}
                    aria-expanded={adding === category}
                    onClick={() => setAdding(adding === category ? null : category)}
                  >
                    <Icon name={adding === category ? 'remove' : 'add'} size="20" />
                  </button>
                </div>
                {adding === category && optionForm(category)}
              </section>
            );
          })}
          <section className="builder-settings-category">
            <button
              className="secondary add-category"
              aria-label={t('Add custom category')}
              aria-expanded={paid ? adding === '' : undefined}
              onClick={openCustomCategory}
            >
              <Icon name={adding === '' ? 'remove' : 'add'} size="20" />
              {t('Category')}
            </button>
            {paid && adding === '' && optionForm()}
          </section>
        </div>
      </div>
      <div className="builder-settings-output">
        {error && <p role="alert">{t('Could not save builder settings.')}</p>}
        <div className="prompt-actions builder-actions">
          <button className="secondary action-button" onClick={dismiss}>
            {t('Cancel')}
          </button>
          <button className="primary action-button" onClick={() => setError(!save(settings))}>
            {t('Save settings')}
          </button>
        </div>
      </div>
      {showPaywall && <Toast message={t('Custom categories require a paid plan.')} icon={null} />}
    </dialog>
  );
}
