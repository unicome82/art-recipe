import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import catalog from 'virtual:prompt-catalog';
import {
  builderGroups,
  optionKey,
  visibleBuilderOptions,
  type BuilderOptions,
} from '../../utils/builderOptions';
import { optionLabelKey } from '../../utils/optionChoices';
import { isCustomOption, type Option } from '../../utils/promptBuilder';

interface Props {
  options: BuilderOptions;
  paid: boolean;
  save: (options: BuilderOptions) => boolean;
  cancel: () => void;
}

export default function BuilderSettings({ options, paid, save, cancel }: Props) {
  const { t } = useTranslation();
  const [settings, setSettings] = useState(options);
  const [error, setError] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const customGroups = paid
    ? new Map(
        settings.custom.flatMap((option) =>
          option.groupLabel ? [[option.category, option.groupLabel]] : [],
        ),
      )
    : new Map<string, string>();
  const groups = new Map([
    ...builderGroups.map((category) => [category, t(category)] as const),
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
    if (!category) setShowNewGroup(false);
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

  return (
    <div className="builder-settings">
      <p>{t('Keep at least one option visible in each group.')}</p>
      {[...groups].map(([category, title]) => {
        const groupOptions = available.filter((option) => option.category === category);
        const count = groupOptions.filter((option) => visible.has(optionKey(option))).length;
        return (
          <details key={category}>
            <summary>{title}</summary>
            {groupOptions.map((option) => {
              const key = optionKey(option);
              const checked = visible.has(key);
              return (
                <label className="visibility" key={key}>
                  <span>{isCustomOption(option) ? option.label : t(optionLabelKey(option))}</span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={checked}
                    disabled={checked && count === 1}
                    onChange={() =>
                      setSettings((current) => {
                        const hidden = new Set(current.hidden);
                        if (checked) hidden.add(key);
                        else hidden.delete(key);
                        return { ...current, hidden: [...hidden] };
                      })
                    }
                  />
                </label>
              );
            })}
            <details>
              <summary>{t('Add custom option')}</summary>
              {optionForm(category)}
            </details>
          </details>
        );
      })}
      <section className="builder-settings-category">
        <button
          className="secondary"
          disabled={!paid}
          aria-expanded={showNewGroup}
          onClick={() => setShowNewGroup(!showNewGroup)}
        >
          {t('Add custom category')}
        </button>
        {!paid && <p>{t('Custom categories require a paid plan.')}</p>}
        {paid && showNewGroup && optionForm()}
      </section>
      {error && <p role="alert">{t('Could not save builder settings.')}</p>}
      <div className="prompt-actions">
        <button className="secondary" onClick={cancel}>
          {t('Cancel')}
        </button>
        <button className="primary" onClick={() => setError(!save(settings))}>
          {t('Save settings')}
        </button>
      </div>
    </div>
  );
}
