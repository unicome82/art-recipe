import { useTranslation } from 'react-i18next';
import Icon from '../Icon';
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { closeSheet } from '../../utils/sheetDialogs';
import SelectedOptions from './SelectedOptions';
import type { StylePreset } from '../../utils/presets';
import { optionLabelKey } from '../../utils/optionChoices';
import {
  imageType,
  leadCategory,
  selectionVersion,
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
  hasLinkedImages: (id: string) => boolean;
  gallery: (promptId?: string) => ReactNode;
}
// The image type leads every title in English, whatever the UI language.
const typePrefix = { illustration: 'Illust', photo: 'Photo', design: 'Design' };

export default function Presets(p: Props) {
  const { t } = useTranslation();
  const [deleting, setDeleting] = useState<{ id: string; title: string } | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const deleteRef = useRef<HTMLDialogElement>(null);
  const [removing, setRemoving] = useState(false);
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const detailId = useId();
  // Prompts saved in the OLD Builder open in the NEW one only after the user agrees.
  const [outdated, setOutdated] = useState<StylePreset | null>(null);
  const outdatedRef = useRef<HTMLDialogElement>(null);
  const dismissOutdated = () => closeSheet(outdatedRef.current, () => setOutdated(null));
  useLayoutEffect(() => {
    const dialog = outdatedRef.current;
    if (!outdated || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [outdated]);
  useLayoutEffect(() => {
    const dialog = deleteRef.current;
    if (!deleting || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [deleting]);

  function dismissDelete() {
    if (removing) return;
    closeSheet(deleteRef.current, () => setDeleting(null));
  }

  async function confirmDelete() {
    if (!deleting || removing || deleteRef.current?.hasAttribute('data-closing')) return;
    setRemoving(true);
    setDeleteFailed(false);
    if (await p.remove(deleting.id)) closeSheet(deleteRef.current, () => setDeleting(null));
    else setDeleteFailed(true);
    setRemoving(false);
  }

  function edit(preset: StylePreset) {
    if (selectionVersion(preset.selection) === 'new') p.edit(preset);
    else setOutdated(preset);
  }

  // Rebuild from saved settings and the canonical catalog; never duplicate prompt bodies in storage.
  const items = p.presets.map((preset) => {
    const type = imageType(preset.photo, preset.design);
    const catalog = [...p.catalog, ...(preset.customOptions ?? [])];
    const prompt = makeMockupPrompt(catalog, preset.selection, preset.fields, type);
    // A saved mockup is named after its Subject, or its lead style when the Subject is empty.
    const subject = preset.fields.Subject?.trim();
    const category = leadCategory(preset.photo, preset.design, selectionVersion(preset.selection));
    const lead = catalog.find(
      (o) => o.category === category && o.id === preset.selection[category]?.[0],
    );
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
                  title={t('Edit')}
                  disabled={removing}
                  onClick={() => edit(item.preset)}
                >
                  <Icon name="edit" size="16" />
                </button>
                <button
                  className="icon-button"
                  aria-label={t('Delete {{name}}', { name: item.title })}
                  title={t('Delete')}
                  disabled={removing}
                  onClick={() => {
                    setDeleteFailed(false);
                    setDeleting({ id, title: item.title });
                  }}
                >
                  <Icon name="delete" size="16" />
                </button>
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
            <div id={panelId} className="preset-detail" hidden={!isExpanded}>
              <div className="preset-selected">
                <SelectedOptions
                  catalog={item.catalog}
                  selection={item.preset.selection}
                  fields={item.preset.fields}
                  photo={item.preset.photo}
                  design={item.preset.design}
                  mockup
                  hideType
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
      {deleting && (
        <dialog
          ref={deleteRef}
          className="modal builder-warning"
          aria-labelledby={`${detailId}-delete`}
          aria-describedby={`${detailId}-delete-note`}
          data-own-cancel=""
          onCancel={(event) => {
            event.preventDefault();
            dismissDelete();
          }}
        >
          <h3 id={`${detailId}-delete`}>
            {t('Confirm delete {{name}}', { name: deleting.title })}
          </h3>
          <p id={`${detailId}-delete-note`}>
            {t(
              p.hasLinkedImages(deleting.id)
                ? 'Linked images and their saved settings will stay in your gallery.'
                : 'This prompt cannot be recovered after deletion.',
            )}
          </p>
          {deleteFailed && <p role="alert">{t('Could not delete the prompt. Try again.')}</p>}
          <div className="prompt-actions builder-actions">
            <button
              className="secondary action-button"
              autoFocus
              disabled={removing}
              onClick={dismissDelete}
            >
              {t('Cancel')}
            </button>
            <button
              className="primary action-button"
              disabled={removing}
              onClick={() => void confirmDelete()}
            >
              {t('Delete')}
            </button>
          </div>
        </dialog>
      )}
      {outdated && (
        <dialog
          ref={outdatedRef}
          className="modal builder-warning"
          aria-labelledby={`${detailId}-outdated`}
          data-own-cancel=""
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            dismissOutdated();
          }}
          onCancel={(event) => {
            event.preventDefault();
            event.stopPropagation();
            dismissOutdated();
          }}
        >
          <div className="builder-warning-heading">
            <h3 id={`${detailId}-outdated`}>
              {t('The Builder was updated. Outdated options will be removed. Edit this prompt?')}
            </h3>
            <button
              className="icon-button close-button"
              aria-label={t('Close dialog')}
              autoFocus
              onClick={dismissOutdated}
            >
              <Icon name="close" size="24" className="w200" />
            </button>
          </div>
          <div className="prompt-actions builder-actions">
            <button className="secondary action-button" onClick={dismissOutdated}>
              {t('Cancel')}
            </button>
            <button
              className="primary action-button"
              onClick={() => {
                const preset = outdated;
                setOutdated(null);
                p.edit(preset);
              }}
            >
              {t('OK')}
            </button>
          </div>
        </dialog>
      )}
    </section>
  );
}
