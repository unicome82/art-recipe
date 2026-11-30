import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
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
  const [showPaywall, setShowPaywall] = useState(false);
  const paywallTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(paywallTimer.current), []);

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
  const changes = new Map<
    string,
    { title: string; groups: Record<'Active' | 'Inactive' | 'Deleted', Option[]> }
  >();
  const previousKeys = new Set(previous.map(optionKey));
  const currentKeys = new Set(current.map(optionKey));

  function addChange(option: Option, status: 'Active' | 'Inactive' | 'Deleted') {
    const category = option.category;
    const heading = category.match(/^(Illustration|Photo|Design) (.+)$/);
    const title =
      option.groupLabel ??
      (heading
        ? `${t(heading[1])} > ${t(heading[2] === 'Style' ? 'Style' : category)}`
        : t(category));
    const change = changes.get(category) ?? {
      title,
      groups: { Active: [], Inactive: [], Deleted: [] },
    };
    change.groups[status].push(option);
    changes.set(category, change);
  }

  for (const option of current) {
    const key = optionKey(option);
    if (!previousKeys.has(key) || visible.has(key) !== previousVisible.has(key))
      addChange(option, visible.has(key) ? 'Active' : 'Inactive');
  }
  for (const option of previous)
    if (!currentKeys.has(optionKey(option))) addChange(option, 'Deleted');
  const label = (option: Option) =>
    isCustomOption(option) ? option.label : t(optionLabelKey(option));

  return (
    <>
      <div className="builder-scroll">
        <div className="builder-wrap builder-settings">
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
                          {label(option)}
                          {checked && <Icon name="check" size="16" />}
                        </button>
                        {!checked && isCustomOption(option) && (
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
                            <Icon name="delete" size="16" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <button
                    className="secondary add-option"
                    aria-label={t('Add option to {{category}}', { category: title })}
                    aria-expanded={adding === category}
                    onClick={() => setAdding(adding === category ? null : category)}
                  >
                    <Icon name="add" size="20" />
                  </button>
                </div>
                {adding === category && optionForm(category)}
              </section>
            );
          })}
          <section className="builder-settings-category">
            <button
              className="secondary add-option"
              aria-label={t('Add custom category')}
              aria-expanded={paid ? adding === '' : undefined}
              onClick={openCustomCategory}
            >
              <Icon name="add" size="20" />
            </button>
            {paid && adding === '' && optionForm()}
          </section>
        </div>
      </div>
      <div className="builder-fullscreen-output builder-settings-output">
        <div className="builder-fullscreen-output-scroll">
          <h3>{t('Settings changes')}</h3>
          {changes.size ? (
            <div className="changes">
              {[...changes].map(([category, { title, groups }]) => (
                <section key={category}>
                  <h4>{title}</h4>
                  <dl>
                    {Object.entries(groups).map(
                      ([status, options]) =>
                        options.length > 0 && (
                          <div key={status}>
                            <dt>{t(status)}</dt>
                            <dd>
                              <ul>
                                {options.map((option) => (
                                  <li key={optionKey(option)}>{label(option)}</li>
                                ))}
                              </ul>
                            </dd>
                          </div>
                        ),
                    )}
                  </dl>
                </section>
              ))}
            </div>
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
      {showPaywall && (
        <div className="toast" role="status">
          <span className="toast-message">{t('Custom categories require a paid plan.')}</span>
        </div>
      )}
    </>
  );
}
