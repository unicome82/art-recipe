import { useTranslation } from 'react-i18next';
import Icon from '../Icon';
import { useId, useState, type ReactNode } from 'react';
import SelectedOptions from './SelectedOptions';
import type { StylePreset } from '../../utils/presets';
import { optionLabelKey } from '../../utils/optionChoices';
import {
  builderCategories,
  imageType,
  makeMockupPrompt,
  isCustomOption,
  type Option,
} from '../../utils/promptBuilder';
interface Props {
  presets: StylePreset[];
  catalog: Option[];
  upload: (id: string) => void;
  remove: (id: string) => Promise<boolean>;
  loadState: 'loading' | 'ready' | 'error';
  retry: () => void;
  localCount: number;
  importing: boolean;
  importLocal: () => Promise<void>;
  copy: (prompt: string) => void;
  selected: string | null;
  select: (id: string | null) => void;
  imageCount: (promptId: string) => number;
  gallery: ReactNode;
}
// The image type leads every title in English, whatever the UI language.
const typePrefix = { illustration: 'Illust', photo: 'Photo', design: 'Design' };

export default function Presets(p: Props) {
  const { t } = useTranslation();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const detailId = useId();

  // Rebuild from saved settings and the canonical catalog; never duplicate prompt bodies in storage.
  const items = p.presets.map((preset) => {
    const type = imageType(preset.photo, preset.design);
    const catalog = [...p.catalog, ...(preset.customOptions ?? [])];
    const prompt = makeMockupPrompt(catalog, preset.selection, preset.fields, type);
    // A saved mockup is named after its Subject, or its lead style when the Subject is empty.
    const subject = preset.fields.Subject?.trim();
    const lead = builderCategories(preset.photo, preset.design)
      .flatMap((category) =>
        (preset.selection[category] ?? []).map((id) =>
          catalog.find((o) => o.category === category && o.id === id),
        ),
      )
      .find(Boolean);
    const title =
      subject ||
      (lead ? (isCustomOption(lead) ? lead.label : t(optionLabelKey(lead))) : t('Untitled mockup'));
    return { preset, type, catalog, prompt, title };
  });
  const active = items.find((item) => item.preset.id === p.selected);

  function choose(id: string | null) {
    p.select(id);
    setDeleting(null);
    setExpanded(false);
  }

  return (
    <section className="presets-page" aria-label={t('Saved mockups')}>
      {p.loadState === 'loading' && <p role="status">{t('Loading saved prompts…')}</p>}
      {p.loadState === 'error' && (
        <div className="empty-state">
          <p role="alert">{t('Could not load saved prompts.')}</p>
          <button className="secondary" onClick={p.retry}>
            {t('Try again')}
          </button>
        </div>
      )}
      {p.loadState === 'ready' && p.localCount > 0 && (
        <div className="preset-item-actions">
          <button className="secondary" disabled={p.importing} onClick={() => void p.importLocal()}>
            {t(p.importing ? 'Importing prompts…' : 'Import prompts from this browser')}
          </button>
        </div>
      )}
      {p.loadState === 'ready' && items.length > 0 && (
        <div className="preset-tabs" role="group" aria-label={t('Saved prompts')}>
          <button aria-pressed={!active} onClick={() => choose(null)}>
            {t('All')}
          </button>
          {items.map(({ preset, title }) => (
            <button
              key={preset.id}
              aria-pressed={active?.preset.id === preset.id}
              onClick={() => choose(preset.id)}
            >
              {title}
              <span className="preset-tab-count">{p.imageCount(preset.id)}</span>
            </button>
          ))}
        </div>
      )}
      {p.loadState === 'ready' && items.length === 0 && (
        <div className="empty-state" role="status">
          <h2>{t('No saved mockups')}</h2>
          <p>{t('Save a mockup prompt to collect it here.')}</p>
        </div>
      )}
      {active && (
        <article className="preset-item" aria-label={active.title}>
          <div className="preset-item-heading">
            <h3 className="preset-name">
              <span className="preset-type">{typePrefix[active.type]}</span>
              {active.title}
            </h3>
            <div className="preset-item-actions">
              {deleting === active.preset.id ? (
                <>
                  <button
                    className="primary"
                    aria-label={t('Confirm delete {{name}}', { name: active.title })}
                    disabled={removing}
                    onClick={async () => {
                      if (removing) return;
                      setRemoving(true);
                      if (await p.remove(active.preset.id)) choose(null);
                      setRemoving(false);
                    }}
                  >
                    {t('Delete')}
                  </button>
                  <button
                    className="secondary"
                    disabled={removing}
                    onClick={() => setDeleting(null)}
                  >
                    {t('Cancel')}
                  </button>
                </>
              ) : (
                <button
                  className="icon-button"
                  aria-label={t('Delete {{name}}', { name: active.title })}
                  title={t('Delete mockup')}
                  disabled={removing}
                  onClick={() => setDeleting(active.preset.id)}
                >
                  <Icon name="delete" size="16" />
                </button>
              )}
              <button
                className="choice-toggle"
                aria-label={t(
                  expanded ? 'Collapse {{title}} section' : 'Expand {{title}} section',
                  { title: active.title },
                )}
                aria-expanded={expanded}
                aria-controls={detailId}
                onClick={() => setExpanded(!expanded)}
              >
                <Icon name={expanded ? 'expand_less' : 'expand_more'} size="16" />
              </button>
            </div>
          </div>
          {deleting === active.preset.id && (
            <p className="preset-delete-note" role="status">
              {t('Linked images and their saved settings will stay in your gallery.')}
            </p>
          )}
          <div id={detailId} className="preset-detail" hidden={!expanded}>
            <div className="preset-selected">
              <SelectedOptions
                catalog={active.catalog}
                selection={active.preset.selection}
                fields={active.preset.fields}
                photo={active.preset.photo}
                design={active.preset.design}
                mockup
              />
            </div>
            <div className="prompt-box">
              <div
                className="prompt-textarea"
                aria-label={t('{{name}} prompt', { name: active.title })}
                role="region"
                tabIndex={0}
              >
                {active.prompt}
              </div>
              <button
                className="icon-button"
                aria-label={t('Copy {{name}} prompt', { name: active.title })}
                title={t('Copy prompt')}
                onClick={() => p.copy(active.prompt)}
              >
                <Icon name="content_copy" size="16" />
              </button>
            </div>
            <footer className="preset-item-footer">
              <button
                type="button"
                className="secondary"
                onClick={() => p.upload(active.preset.id)}
              >
                <Icon name="image" size="20" />
                {t('Upload images')}
              </button>
            </footer>
          </div>
        </article>
      )}
      {p.loadState === 'ready' && p.gallery}
    </section>
  );
}
