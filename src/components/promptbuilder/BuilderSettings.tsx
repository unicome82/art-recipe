import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import catalog from 'virtual:prompt-catalog';
import { optionKey, visibleBuilderOptions, type BuilderOptions } from '../../utils/builderOptions';
import { optionLabelKey } from '../../utils/optionChoices';
import Icon from '../Icon';
import {
  builderCategories,
  isCustomOption,
  type ImageType,
  type Option,
} from '../../utils/promptBuilder';

interface Props {
  options: BuilderOptions;
  paid: boolean;
  type: ImageType;
  tabs: ReactNode;
  save: (options: BuilderOptions) => boolean;
  cancel: () => void;
}

export default function BuilderSettings({ options, paid, type, tabs, save, cancel }: Props) {
  const { t } = useTranslation();
  const [settings, setSettings] = useState(options);
  const [error, setError] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const customGroups = paid
    ? new Map(
        settings.custom.flatMap((option) =>
          option.groupLabel ? [[option.category, option.groupLabel]] : [],
        ),
      )
    : new Map<string, string>();
  const categories = builderCategories(type === 'photo', type === 'design');
  const detailIndex = categories.indexOf('Depth');
  categories.splice(detailIndex, 0, 'Depiction');
  const groups = new Map([
    ...categories.map(
      (category) =>
        [
          category,
          t(['Illustration Style', 'Photo Style'].includes(category) ? 'Style' : category),
        ] as const,
    ),
    ...customGroups,
  ]);
  const available = [...catalog, ...settings.custom];
  const visible = new Set(visibleBuilderOptions(available, settings.hidden).map(optionKey));

  function addOption(event: FormEvent<HTMLFormElement>, category?: string) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const label = String(data.get('label') ?? '');
    const prompt = String(data.get('prompt') ?? '');
    const groupLabel = category ? customGroups.get(category) : String(data.get('group') ?? '');
    if (
      !label.trim() ||
      !prompt.trim() ||
      (!category && !groupLabel?.trim()) ||
      (!category && !paid)
    )
      return;
    const option: Option = {
      id: `custom-${crypto.randomUUID()}`,
      category: category ?? `custom-${crypto.randomUUID()}`,
      label,
      prompt,
      path: '',
      ...(groupLabel ? { groupLabel } : {}),
    };
    setSettings((current) => ({ ...current, custom: [...current.custom, option] }));
    event.currentTarget.reset();
    setAdding(null);
  }

  function optionForm(category?: string) {
    return (
      <form onSubmit={(event) => addOption(event, category)}>
        {!category && (
          <label>
            {t('Category name')}
            <input name="group" required />
          </label>
        )}
        <label>
          {t('Option name')}
          <input name="label" required />
        </label>
        <label>
          {t('Option prompt')}
          <textarea name="prompt" required rows={3} />
        </label>
        <button className="secondary" type="submit">
          {t(category ? 'Add option' : 'Add category')}
        </button>
      </form>
    );
  }

  const previous = [...catalog, ...options.custom.filter((option) => paid || !option.groupLabel)];
  const current = [...catalog, ...settings.custom.filter((option) => paid || !option.groupLabel)];
  const previousVisible = new Set(visibleBuilderOptions(previous, options.hidden).map(optionKey));
  const changes = [
    ...current.flatMap((option) => {
      const key = optionKey(option);
      if (!previous.some((saved) => optionKey(saved) === key))
        return [{ option, status: 'Option added' }];
      if (visible.has(key) === previousVisible.has(key)) return [];
      return [{ option, status: visible.has(key) ? 'Option shown' : 'Option hidden' }];
    }),
    ...previous
      .filter((option) => !current.some((saved) => optionKey(saved) === optionKey(option)))
      .map((option) => ({ option, status: 'Option deleted' })),
  ];
  const label = (option: Option) =>
    isCustomOption(option) ? option.label : t(optionLabelKey(option));

  return (
    <>
      <div className="builder-scroll">
        <div className="builder-wrap builder-settings">
          {tabs}
          <p>{t('Keep at least one option visible in each group.')}</p>
          {[...groups].map(([category, title]) => {
            const groupOptions = available.filter((option) => option.category === category);
            const count = groupOptions.filter((option) => visible.has(optionKey(option))).length;
            return (
              <section className="option-section" key={category}>
                <h3 className="option-heading">
                  {title}
                  <button
                    className="icon-button"
                    aria-label={t('Add option to {{category}}', { category: title })}
                    aria-expanded={adding === category}
                    onClick={() => setAdding(adding === category ? null : category)}
                  >
                    <Icon name="add" size="20" />
                  </button>
                </h3>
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
                          {label(option)}
                          <Icon name="check" size="16" />
                        </button>
                        {isCustomOption(option) && (
                          <button
                            type="button"
                            className="icon-button remove"
                            aria-label={t('Remove {{label}} option', { label: label(option) })}
                            onClick={() => {
                              const fallback =
                                lastVisible && groupOptions.find((item) => item !== option);
                              setSettings((current) => ({
                                hidden: current.hidden.filter(
                                  (id) => id !== key && (!fallback || id !== optionKey(fallback)),
                                ),
                                custom: current.custom.filter((item) => item.id !== option.id),
                              }));
                            }}
                          >
                            <Icon name="delete" size="16" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                {adding === category && optionForm(category)}
              </section>
            );
          })}
          <section className="builder-settings-category">
            <button
              className="secondary"
              disabled={!paid}
              aria-expanded={adding === ''}
              onClick={() => setAdding(adding === '' ? null : '')}
            >
              {t('Add custom category')}
            </button>
            {!paid && <p>{t('Custom categories require a paid plan.')}</p>}
            {paid && adding === '' && optionForm()}
          </section>
        </div>
      </div>
      <div className="builder-fullscreen-output builder-settings-output">
        <div className="builder-fullscreen-output-scroll">
          <h3>{t('Settings changes')}</h3>
          {changes.length ? (
            <ul>
              {changes.map(({ option, status }) => (
                <li key={optionKey(option)}>
                  <span>
                    {option.groupLabel ?? t(option.category)} · {label(option)}
                  </span>
                  <span>{t(status)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>{t('No settings changes yet.')}</p>
          )}
          {error && <p role="alert">{t('Could not save builder settings.')}</p>}
        </div>
        <div className="prompt-actions">
          <button className="secondary" onClick={cancel}>
            {t('Cancel')}
          </button>
          <button className="primary" onClick={() => setError(!save(settings))}>
            {t('Save settings')}
          </button>
        </div>
      </div>
    </>
  );
}
