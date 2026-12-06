import { useId, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { closeSheet } from '../../utils/sheetDialogs';
import Icon from '../Icon';
import OptionChoices from './OptionChoices';
import SelectedOptions from './SelectedOptions';
import Panel from '../Panel';
import BuilderSettings from './BuilderSettings';
import BuilderSelect from './BuilderSelect';
import type { BuilderOptions } from '../../utils/builderOptions';
import SelectionSummary from '../SelectionSummary';
import { mobileQuery, useMediaQuery } from '../../utils/useMediaQuery';
import { useAfterFirstPaint } from '../../utils/useAfterFirstPaint';

/** Number of 'Mockup subject example N' strings in each locale. */
const subjectExampleCount = 8;
import {
  activeColorOption,
  builderCategories,
  isBriefPrompt,
  promptImageCount,
  promptImageCounts,
  colorCategories,
  colorCount,
  colorIntensity,
  contrast,
  palette,
  isLegacyContrast,
  legacyPalettes,
  depictionDefault,
  composition,
  textHierarchy,
  isCustomOption,
  isTypographyEnabled,
  hasBackground,
  hasSubject,
  optionLimit,
  optionOrder,
} from '../../utils/promptBuilder';
import type { BuilderVersion, ImageType, Option, Selection } from '../../utils/promptBuilder';
interface Props {
  catalog: Option[];
  visibleCatalog: Option[];
  settings: BuilderOptions;
  /** Every option of this Builder, hidden ones included, for its settings. */
  settingsCatalog: Option[];
  paid: boolean;
  hasDraft: boolean;
  resetDraft: () => void;
  saveSettings: (options: BuilderOptions) => boolean;
  filterCatalog: Option[];
  pending: Selection;
  pendingSelection: Selection;
  choosePending: (category: string, id: string) => void;
  applyPending: () => void;
  selection: Selection;
  toggle: (category: string, id: string) => void;
  removeOption: (category: string, id: string) => void;
  fields: Record<string, string>;
  setFields: (fields: Record<string, string>) => void;
  photo: boolean;
  type: ImageType;
  setType: (type: ImageType) => void;
  close: () => void;
  mockupPrompt: string;
  copy: (text: string) => void;
  editing: boolean;
  save: (stay?: boolean) => Promise<string | null>;
  version: BuilderVersion;
  setVersion: (version: BuilderVersion) => void;
}
// Option section titles; NEW categories drop the prefix and type, as in "Format".
const sectionTitle = (category: string) =>
  colorCategories.includes(category)
    ? category
    : category.startsWith('New ')
      ? (category.split(' ').at(-1) ?? category)
      : ['Illustration Style', 'Photo Style'].includes(category)
        ? 'Style'
        : category;
export default function Builder(p: Props) {
  const { t } = useTranslation();
  // Each opening suggests one of the gallery theme examples at random.
  const [subjectExample] = useState(() => 1 + Math.floor(Math.random() * subjectExampleCount));
  const [settingsType, setSettingsType] = useState<ImageType | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const settingsOpen = settingsType !== null;
  const exitSettings = () => setSettingsType(null);
  function close() {
    if (saving) return;
    if (confirming) setConfirming(false);
    else if (settingsOpen) exitSettings();
    else p.close();
  }
  // A draft is kept only by saving it first; otherwise settings open on a clean draft.
  function openSettings() {
    if (p.hasDraft) setConfirming(true);
    else setSettingsType(p.type);
  }
  function confirmSettings() {
    setConfirming(false);
    setSettingsType(p.type);
    p.resetDraft();
  }
  async function saveAndConfigure() {
    if (saving) return;
    setSaving(true);
    setSaveError('');
    const error = await p.save(true);
    setSaving(false);
    if (error) setSaveError(error);
    else confirmSettings();
  }
  async function savePrompt() {
    if (saving) return;
    setSaving(true);
    setSaveError('');
    const error = await p.save();
    if (error) {
      setSaveError(error);
      setSaving(false);
    }
  }
  const design = p.type === 'design';
  const pending = Object.entries(p.pending);
  const resolving = pending.length > 0;
  const canApply = pending.every(([category]) => {
    const count = p.pendingSelection[category]?.length ?? 0;
    return count > 0 && count <= optionLimit(category);
  });
  const tabsId = useId();
  const viewportRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);
  const warningRef = useRef<HTMLDialogElement>(null);
  const dismissWarning = () => closeSheet(warningRef.current, () => setConfirming(false));
  useLayoutEffect(() => {
    const dialog = warningRef.current;
    if (!confirming || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [confirming]);
  useLayoutEffect(() => {
    const heading = headingRef.current;
    if (!heading) return;
    const measure = () => {
      if (heading.offsetHeight > 0)
        viewportRef.current?.style.setProperty(
          '--composer-heading-height',
          `${heading.offsetHeight}px`,
        );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(heading);
    measure();
    return () => observer.disconnect();
  }, []);
  const mobile = useMediaQuery(mobileQuery);
  // The option lists after the type tabs follow a frame after the builder opens.
  const ready = useAfterFirstPaint();
  const imageCount = promptImageCount(p.fields);
  const [promptCollapsed, setPromptCollapsed] = useState(mobile && imageCount !== '1');
  const briefPrompt = isBriefPrompt(p.fields);
  const prompt = p.mockupPrompt;
  const types = [
    { id: 'illustration', label: 'Illustration' },
    { id: 'photo', label: 'Photo' },
    { id: 'design', label: 'Design' },
  ] as const;
  // The subject is shared by every type and sits above the type tabs; lead styles follow the tabs.
  const categories = builderCategories(p.photo, design, p.version);
  const leadCategories = [
    ...categories.filter(
      (category) => category.startsWith('New ') && !colorCategories.includes(category),
    ),
    'Illustration Style',
    'Photo Style',
    'Photo Technique',
    'Design Format',
    'Design Style',
    'Design Graphic',
  ];
  const lead = categories.filter((category) => leadCategories.includes(category));
  // Composition sits under the subject it spreads across the gallery.
  const rest = categories.filter(
    (category) =>
      !leadCategories.includes(category) && category !== composition && category !== textHierarchy,
  );
  const showColorDetails = activeColorOption(p.selection, colorCount, '');
  const counts = p.visibleCatalog.filter(
    (option) => option.category === colorCount && !isCustomOption(option),
  );
  const selectedCount = p.selection[colorCount]?.[0];
  const countIndex = counts.findIndex((option) => option.id === selectedCount);
  const count = counts[countIndex];
  const nextCount = counts[countIndex + 1];
  const changeCount = (direction: -1 | 1) => {
    const target = counts[countIndex + direction];
    if (target) p.toggle(colorCount, target.id);
    else if (selectedCount && direction === -1) p.removeOption(colorCount, selectedCount);
  };
  const typography = isTypographyEnabled(p.fields);
  const subjectOn = hasSubject(p.fields);
  const backgroundOn = hasBackground(p.fields);
  const isNew = p.version === 'new';
  // An on/off switch beside a title, shared by Subject Detail, Background and Typography.
  const toggleSwitch = (label: string, on: boolean, flip: () => void) => (
    <button
      className="option-switch"
      role="switch"
      aria-label={t(label)}
      aria-checked={on}
      onClick={flip}
    >
      <span />
    </button>
  );
  const typographySwitch = toggleSwitch('Typography', typography, () =>
    p.setFields({ ...p.fields, 'Typography Enabled': typography ? 'false' : 'true' }),
  );
  // Subject and background store only the off state; they start on.
  const flipField = (field: string, on: boolean) =>
    p.setFields({ ...p.fields, [field]: on ? 'true' : '' });
  const customGroups = new Map(
    p.visibleCatalog.flatMap((option) =>
      option.groupLabel ? [[option.category, option.groupLabel]] : [],
    ),
  );
  // Free text naming what the subject or background shows; the level sets how finely.
  // Each note is optional; its placeholder says an empty one is left to chance.
  const note = (field: string, label: string, placeholder: string) => (
    <input
      className="option-note"
      aria-label={t(label)}
      placeholder={t(placeholder)}
      maxLength={200}
      value={p.fields[field] ?? ''}
      onChange={(e) => p.setFields({ ...p.fields, [field]: e.target.value })}
    />
  );
  const choiceRow = (category: string, groupLabel?: string, showHeading = true) => (
    <OptionChoices
      key={category}
      showHeading={showHeading}
      title={groupLabel ?? sectionTitle(category)}
      customTitle={Boolean(groupLabel)}
      options={p.visibleCatalog
        .filter(
          (o) =>
            o.category === category &&
            (category !== colorCount || isCustomOption(o)) &&
            (category !== palette ||
              !legacyPalettes.includes(o.id) ||
              p.selection[palette]?.includes(o.id)) &&
            !(
              isNew &&
              category === 'Tone' &&
              isLegacyContrast(o.id) &&
              !p.selection.Tone?.includes(o.id)
            ),
        )
        .map((o) =>
          isCustomOption(o) ? o : { id: o.id, label: o.label.replace(' Modern', ''), category },
        )}
      selected={p.selection[category] ?? []}
      maxSelected={optionLimit(category) > 1 ? optionLimit(category) : undefined}
      choose={(id) => p.toggle(category, id)}
      helpCategory={showHeading ? category : undefined}
      summaryInHeading
    />
  );
  const choices = (category: string, groupLabel?: string) => (
    <section className="option-section" key={category}>
      {choiceRow(category, groupLabel)}
    </section>
  );
  const typeTabs = (active: ImageType, choose: (type: ImageType) => void) => (
    <div className="type-tabs" role="group" aria-label={t('Type')}>
      {types.map((type) => (
        <button key={type.id} aria-pressed={active === type.id} onClick={() => choose(type.id)}>
          {t(type.label)}
        </button>
      ))}
    </div>
  );
  return (
    <Panel
      className={'builder builder-fullscreen' + (resolving ? ' no-output' : '')}
      label={t('Prompt Builder')}
      fullscreen
      close={close}
    >
      <div className="builder-viewport" ref={viewportRef}>
        <div className="builder-wrap builder-heading sticky-heading" ref={headingRef}>
          <div className="builder-title-row">
            <h2 className="builder-title">
              {resolving ? t('Refine filter choices') : t('Which style should we make?')}
            </h2>
            {/* The OLD Builder stays as a backup; an edit in progress keeps its version. */}
            <div className="builder-version" role="group" aria-label={t('Builder version')}>
              {(['old', 'new'] as const).map((version) => (
                <button
                  key={version}
                  aria-pressed={p.version === version}
                  disabled={p.editing || saving}
                  onClick={() => p.setVersion(version)}
                >
                  {version}
                </button>
              ))}
            </div>
          </div>
          <div className="builder-composer-close">
            {/* OLD and NEW each keep their own Builder settings. */}
            <button
              className="icon-button"
              aria-label={t('Builder settings')}
              onClick={openSettings}
              aria-haspopup="dialog"
              disabled={saving}
            >
              <Icon name="settings" size="20" className="fill" />
            </button>
            <button
              className="icon-button close-button"
              aria-label={t('Close Builder')}
              onClick={close}
              disabled={saving}
            >
              <Icon name="close" size="24" className="w200" />
            </button>
          </div>
        </div>
        <div className="builder-scroll">
          <div className="builder-wrap">
            {resolving ? (
              <section className="builder-resolution">
                <p>{t('Choose builder options to generate a prompt.')}</p>
                {pending.map(([category, ids]) => (
                  <section className="option-section" key={category}>
                    <OptionChoices
                      title={sectionTitle(category)}
                      options={ids.map((id) => ({
                        id,
                        label: (
                          p.filterCatalog.find(
                            (option) => option.category === category && option.id === id,
                          )?.label ?? id
                        ).replace(' Modern', ''),
                        category,
                      }))}
                      selected={p.pendingSelection[category] ?? []}
                      maxSelected={optionLimit(category) > 1 ? optionLimit(category) : undefined}
                      choose={(id) => p.choosePending(category, id)}
                      collapsible={false}
                    />
                  </section>
                ))}
                <button
                  className="primary builder-resolution-action"
                  disabled={!canApply}
                  onClick={p.applyPending}
                >
                  {t('Apply choices')}
                </button>
              </section>
            ) : (
              <>
                <section className="option-section">
                  <h3>
                    <label htmlFor={`${tabsId}-subject`}>{t('Subject')}</label>
                  </h3>
                  <input
                    id={`${tabsId}-subject`}
                    className="builder-subject"
                    placeholder={t('Mockup subject placeholder', {
                      example: t(`Mockup subject example ${subjectExample}`),
                    })}
                    maxLength={500}
                    value={p.fields.Subject ?? ''}
                    onChange={(e) => p.setFields({ ...p.fields, Subject: e.target.value })}
                  />
                </section>
                {typeTabs(p.type, p.setType)}
                {/* The NEW Builder sets the subject and background first, then the look. */}
                {ready && p.version === 'old' && lead.map((category) => choices(category))}
                {ready && (
                  <>
                    <section className="option-section">
                      <OptionChoices
                        title="Depiction"
                        options={p.visibleCatalog.filter((o) => o.category === 'Depiction')}
                        selected={p.selection.Depiction ?? [depictionDefault(p.selection)]}
                        choose={(id) => p.toggle('Depiction', id)}
                        helpCategory="Depiction"
                        summaryInHeading
                        showOptions={!isNew || subjectOn}
                        headerControl={
                          isNew &&
                          toggleSwitch('Depiction', subjectOn, () =>
                            flipField('No Subject', subjectOn),
                          )
                        }
                      />
                      {(!isNew || subjectOn) &&
                        note('Subject Note', 'Subject description', 'Subject note placeholder')}
                    </section>
                    {/* The background level shares the subject's five levels; the NEW Builder requires one. */}
                    <section className="option-section">
                      <OptionChoices
                        title="Background"
                        options={p.visibleCatalog.filter((o) => o.category === 'Background')}
                        selected={p.selection.Background ?? []}
                        choose={(id) => p.toggle('Background', id)}
                        helpCategory="Background"
                        summaryInHeading
                        showOptions={!isNew || backgroundOn}
                        headerControl={
                          isNew &&
                          toggleSwitch('Background', backgroundOn, () =>
                            flipField('No Background', backgroundOn),
                          )
                        }
                      />
                      {(!isNew || backgroundOn) &&
                        note(
                          'Background Note',
                          'Background description',
                          'Background note placeholder',
                        )}
                    </section>
                    {/* Composition hides when the subject controls are switched off. */}
                    {categories.includes(composition) && subjectOn && choices(composition)}
                    {p.version === 'new' && lead.map((category) => choices(category))}
                    {isNew && (
                      <section className="option-section">
                        <h3 className="option-heading">{t('Color controls')}</h3>
                        <div className="color-row color-tone">
                          {showColorDetails && (
                            <>
                              <div
                                className="color-count"
                                role="group"
                                aria-label={t('New Color Count')}
                              >
                                <button
                                  type="button"
                                  className="option-choice"
                                  aria-label={t('Decrease color count')}
                                  disabled={!selectedCount}
                                  onClick={() => changeCount(-1)}
                                >
                                  <Icon name="remove" size="16" />
                                </button>
                                <output aria-live="polite">
                                  {count?.id === 'fourplus'
                                    ? '4+'
                                    : count
                                      ? optionOrder[colorCount].indexOf(count.id) + 1
                                      : t('Auto')}
                                </output>
                                <button
                                  type="button"
                                  className="option-choice"
                                  aria-label={t('Increase color count')}
                                  disabled={!nextCount}
                                  onClick={() => changeCount(1)}
                                >
                                  <Icon name="add" size="16" />
                                </button>
                              </div>
                              {p.visibleCatalog.some(
                                (option) =>
                                  option.category === colorCount && isCustomOption(option),
                              ) && choiceRow(colorCount, undefined, false)}
                            </>
                          )}
                          {choiceRow(contrast, undefined, false)}
                        </div>
                        {showColorDetails && (
                          <div className="color-row">
                            {choiceRow(colorIntensity, undefined, false)}
                          </div>
                        )}
                        <div className="color-row">{choiceRow(palette, undefined, false)}</div>
                      </section>
                    )}
                    {rest
                      .filter(
                        (category) =>
                          !isNew || (category !== 'Color' && !colorCategories.includes(category)),
                      )
                      .map((category) => choices(category))}
                    {/* Typography only adds an optional text; each image picks its own typeface. */}
                    {/* The NEW Builder adds an optional text hierarchy row above the text. */}
                    <section className="option-section">
                      {categories.includes(textHierarchy) ? (
                        <OptionChoices
                          title="Typography"
                          options={p.visibleCatalog.filter((o) => o.category === textHierarchy)}
                          selected={p.selection[textHierarchy] ?? []}
                          choose={(id) => p.toggle(textHierarchy, id)}
                          helpCategory={textHierarchy}
                          summaryInHeading
                          showOptions={typography}
                          headerControl={typographySwitch}
                        />
                      ) : (
                        <h3 className="option-heading">
                          {t('Typography')}
                          <span className="option-heading-actions">{typographySwitch}</span>
                        </h3>
                      )}
                      {typography && note('Text', 'Typography text', 'Text (random if empty)')}
                    </section>
                    {[...customGroups].map(([category, label]) => choices(category, label))}
                  </>
                )}
              </>
            )}
          </div>
        </div>
        {!resolving && (
          <div className="builder-fullscreen-output">
            <div className="builder-fullscreen-output-scroll">
              {!mobile && (
                <SelectionSummary label={t('Selected')}>
                  <SelectedOptions
                    catalog={p.catalog}
                    selection={p.selection}
                    fields={p.fields}
                    photo={p.photo}
                    design={design}
                    remove={p.removeOption}
                    mockup
                  />
                </SelectionSummary>
              )}
              <section
                className={'builder-fullscreen-prompt' + (promptCollapsed ? ' collapsed' : '')}
              >
                <div className="prompt-heading">
                  <h3>{t('Prompt')}</h3>
                  <BuilderSelect
                    className="collection-sort"
                    label={t('Prompt output')}
                    value={imageCount}
                    change={(value) => {
                      p.setFields({ ...p.fields, 'Image Count': value });
                      setPromptCollapsed(false);
                    }}
                    options={promptImageCounts.map((value) => ({
                      value,
                      label:
                        value === '9+'
                          ? t('9 or more images')
                          : t('{{count}} images', { count: Number(value) }),
                    }))}
                  />
                  <span className="prompt-mode">
                    {t('Brief prompt')}
                    {toggleSwitch('Brief prompt', briefPrompt, () =>
                      flipField('Brief Prompt', !briefPrompt),
                    )}
                  </span>
                  <button
                    className="choice-toggle"
                    aria-label={t(
                      promptCollapsed ? 'Expand {{title}} section' : 'Collapse {{title}} section',
                      { title: t('Prompt') },
                    )}
                    aria-expanded={!promptCollapsed}
                    aria-controls={`${tabsId}-prompt-content`}
                    onClick={() => setPromptCollapsed(!promptCollapsed)}
                  >
                    <Icon name={promptCollapsed ? 'expand_more' : 'expand_less'} size="16" />
                  </button>
                </div>
                <div
                  id={`${tabsId}-prompt-content`}
                  className="builder-fullscreen-prompt-content"
                  hidden={promptCollapsed}
                >
                  <div
                    className="prompt-textarea"
                    aria-label={t('Builder prompt')}
                    role="region"
                    tabIndex={0}
                  >
                    {prompt}
                  </div>
                </div>
              </section>
            </div>
            {saveError && (
              <p className="builder-save-error" role="alert">
                {t(saveError)}
              </p>
            )}
            <div className="prompt-actions builder-actions">
              <button className="secondary action-button" onClick={() => p.copy(prompt)}>
                <Icon name="content_copy" size="16" />
                {t('Copy prompt')}
              </button>
              <button
                className="primary action-button"
                disabled={saving || confirming}
                onClick={() => void savePrompt()}
              >
                <Icon name="bookmark_add" size="16" />
                {t(saving ? 'Saving…' : p.editing ? 'Save changes' : 'Save prompt')}
              </button>
            </div>
          </div>
        )}
      </div>
      {confirming && (
        <dialog
          ref={warningRef}
          className="modal builder-warning"
          aria-labelledby={`${tabsId}-warning`}
          data-own-cancel=""
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            event.stopPropagation();
            dismissWarning();
          }}
          onCancel={(event) => {
            event.preventDefault();
            event.stopPropagation();
            dismissWarning();
          }}
        >
          <div className="builder-warning-heading">
            <h3 id={`${tabsId}-warning`}>
              {t('Your draft prompt and selected options will be reset. Save before continuing?')}
            </h3>
            <button
              className="icon-button close-button"
              aria-label={t('Close dialog')}
              autoFocus
              disabled={saving}
              onClick={dismissWarning}
            >
              <Icon name="close" size="24" className="w200" />
            </button>
          </div>
          {saveError && <p role="alert">{t(saveError)}</p>}
          <div className="prompt-actions builder-actions">
            <button className="secondary action-button" disabled={saving} onClick={confirmSettings}>
              {t('Reset and open settings')}
            </button>
            <button
              className="primary action-button"
              disabled={saving}
              onClick={() => void saveAndConfigure()}
            >
              {t(saving ? 'Saving…' : 'Save and open settings')}
            </button>
          </div>
        </dialog>
      )}
      {settingsType && (
        <BuilderSettings
          catalog={p.settingsCatalog}
          version={p.version}
          options={p.settings}
          paid={p.paid}
          type={settingsType}
          tabs={typeTabs(settingsType, setSettingsType)}
          cancel={exitSettings}
          save={(options) => {
            if (!p.saveSettings(options)) return false;
            exitSettings();
            return true;
          }}
        />
      )}
    </Panel>
  );
}
