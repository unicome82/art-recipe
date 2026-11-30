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
  upload: (promptId: string) => void;
  edit: (preset: StylePreset) => void;
  remove: (id: string) => Promise<boolean>;
  loadState: 'loading' | 'ready' | 'error';
  retry: () => void;
  localCount: number;
  importing: boolean;
  importLocal: () => Promise<void>;
  copy: (prompt: string) => void;
  gallery: (promptId?: string) => ReactNode;
}
// The image type leads every title in English, whatever the UI language.
const typePrefix = { illustration: 'Illust', photo: 'Photo', design: 'Design' };

export default function Presets(p: Props) {
  const { t } = useTranslation();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>([]);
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
      {p.loadState === 'ready' && items.length === 0 && (
        <div className="empty-state" role="status">
          <h2>{t('No saved mockups')}</h2>
          <p>{t('Save a mockup prompt to collect it here.')}</p>
        </div>
      )}
      {items.map((item, index) => {
        const id = item.preset.id;
        const isExpanded = !collapsed.includes(id);
        const gallery = p.gallery(id);
        const panelId = `${detailId}-${index}`;
        return (
          <article className="preset-item" key={id} aria-label={item.title}>
            <div className="preset-item-heading">
              <h3 className="preset-name">
                <span className="preset-type">{typePrefix[item.type]}</span>
                {item.title}
              </h3>
              <div className="preset-item-actions">
                {deleting === id ? (
                  <>
                    <button
                      className="primary"
                      aria-label={t('Confirm delete {{name}}', { name: item.title })}
                      disabled={removing}
                      onClick={async () => {
                        if (removing) return;
                        setRemoving(true);
                        if (await p.remove(id)) setDeleting(null);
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
                  <>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={t('Upload images for {{name}}', { name: item.title })}
                      title={t('Upload images')}
                      disabled={removing}
                      onClick={() => p.upload(id)}
                    >
                      <Icon name="cloud_upload" size="16" />
                    </button>
                    <button
                      className="icon-button"
                      aria-label={t('Edit {{name}} settings', { name: item.title })}
                      title={t('Edit mockup')}
                      disabled={removing}
                      onClick={() => p.edit(item.preset)}
                    >
                      <Icon name="edit" size="16" />
                    </button>
                    <button
                      className="icon-button"
                      aria-label={t('Delete {{name}}', { name: item.title })}
                      title={t('Delete mockup')}
                      disabled={removing}
                      onClick={() => setDeleting(id)}
                    >
                      <Icon name="delete" size="16" />
                    </button>
                  </>
                )}
                <button
                  className="choice-toggle"
                  aria-label={t(
                    isExpanded ? 'Collapse {{title}} section' : 'Expand {{title}} section',
                    { title: item.title },
                  )}
                  aria-expanded={isExpanded}
                  aria-controls={panelId}
                  onClick={() =>
                    setCollapsed((current) =>
                      isExpanded ? [...current, id] : current.filter((entry) => entry !== id),
                    )
                  }
                >
                  <Icon name={isExpanded ? 'expand_less' : 'expand_more'} size="16" />
                </button>
              </div>
            </div>
            {deleting === id && (
              <p className="preset-delete-note" role="status">
                {t('Linked images and their saved settings will stay in your gallery.')}
              </p>
            )}
            <div id={panelId} className="preset-detail" hidden={!isExpanded}>
              <div className="preset-selected">
                <SelectedOptions
                  catalog={item.catalog}
                  selection={item.preset.selection}
                  fields={item.preset.fields}
                  photo={item.preset.photo}
                  design={item.preset.design}
                  mockup
                />
              </div>
              <div className="prompt-box">
                <div
                  className="prompt-textarea"
                  aria-label={t('{{name}} prompt', { name: item.title })}
                  role="region"
                  tabIndex={0}
                >
                  {item.prompt}
                </div>
                <button
                  className="icon-button"
                  aria-label={t('Copy {{name}} prompt', { name: item.title })}
                  title={t('Copy prompt')}
                  onClick={() => p.copy(item.prompt)}
                >
                  <Icon name="content_copy" size="16" />
                </button>
              </div>
            </div>
            {gallery && <div className="preset-gallery">{gallery}</div>}
          </article>
        );
      })}
      {p.loadState === 'ready' && p.gallery()}
    </section>
  );
}
