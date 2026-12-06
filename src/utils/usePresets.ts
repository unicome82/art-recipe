import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { allCatalog } from './catalogs';
import { filterMetadata, matchesFilters, type FilterType } from './filters';
import { optionLabelKey } from './optionChoices';
import { parsePresets, presetKey, type StylePreset } from './presets';
import {
  compactFields,
  imageType,
  isCustomOption,
  isTypographyEnabled,
  type Selection,
} from './promptBuilder';
import type { PresetSettings } from './useBuilderDraft';
import { supabase } from './supabase';

const columns = 'id,type,options,subject,typography';
interface PromptRow {
  id: string;
  type: string;
  options: Selection;
  subject: string;
  typography: { enabled?: boolean; text?: string };
}

function readPresets(rows: PromptRow[]) {
  return parsePresets(
    JSON.stringify(
      rows.map((row) => ({
        id: row.id,
        photo: row.type === 'photo',
        design: row.type === 'design',
        selection: row.options,
        fields: {
          Subject: row.subject,
          'Typography Enabled': row.typography.enabled === true ? 'true' : '',
          Text: row.typography.text,
        },
      })),
    ),
    allCatalog,
  );
}

function promptValues(settings: PresetSettings) {
  const fields = compactFields(settings.fields);
  // Prompts have no note columns, so the subject and background notes ride in the options.
  const notes = {
    ...(fields['Subject Note'] ? { subject: fields['Subject Note'] } : {}),
    ...(fields['Background Note'] ? { background: fields['Background Note'] } : {}),
    ...(fields['No Subject'] ? { noSubject: 'true' } : {}),
    ...(fields['No Background'] ? { noBackground: 'true' } : {}),
    ...(fields['Brief Prompt'] ? { briefPrompt: 'true' } : {}),
    ...(fields['Image Count'] ? { imageCount: fields['Image Count'] } : {}),
  };
  return {
    type: imageType(settings.photo, settings.design),
    options: {
      ...settings.selection,
      ...(settings.customOptions?.length ? { __customOptions: settings.customOptions } : {}),
      ...(Object.keys(notes).length ? { __notes: notes } : {}),
    },
    subject: fields.Subject,
    typography: { enabled: isTypographyEnabled(fields), text: fields.Text ?? '' },
  };
}

const saveError = 'Could not save the prompt. Try again.';
const limitError = 'You can save up to 50 prompts. Delete one to make room.';

interface Options {
  userId?: string;
  filterType: FilterType;
  query: string;
  effectiveFilters: Selection;
  showToast: (message: string) => void;
}

export function usePresets({ userId, filterType, query, effectiveFilters, showToast }: Options) {
  const { t } = useTranslation();
  const storageKey = `${presetKey}:${userId}`;
  const [presets, setPresets] = useState<StylePreset[]>([]);
  const [localPresets, setLocalPresets] = useState(() => {
    try {
      return parsePresets(localStorage.getItem(storageKey), allCatalog);
    } catch {
      return [];
    }
  });
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadVersion, setLoadVersion] = useState(0);
  const [importing, setImporting] = useState(false);
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await supabase
          ?.from('prompts')
          .select(columns)
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .order('id')
          .abortSignal(controller.signal)
          .returns<PromptRow[]>();
        if (controller.signal.aborted) return;
        if (!response || response.error) {
          setLoadState('error');
          return;
        }
        setPresets(readPresets(response.data));
        setLoadState('ready');
      } catch {
        if (!controller.signal.aborted) setLoadState('error');
      }
    }
    void load();
    return () => controller.abort();
  }, [userId, loadVersion]);
  // Search matches the saved style names in either language.
  const matchesQuery = (preset: StylePreset) => {
    const text = Object.entries(preset.selection)
      .flatMap(([category, ids]) =>
        ids.map((id) =>
          [...allCatalog, ...(preset.customOptions ?? [])].find(
            (o) => o.category === category && o.id === id,
          ),
        ),
      )
      .flatMap((option) =>
        option
          ? [option.label, isCustomOption(option) ? option.label : t(optionLabelKey(option))]
          : [],
      )
      .join(' ')
      .toLowerCase();
    return text.includes(query.trim().toLowerCase());
  };
  const visiblePresets = presets.filter(
    (preset) =>
      (filterType === 'all' ||
        (preset.design
          ? filterType === 'design'
          : preset.photo
            ? filterType === 'photo'
            : filterType === 'illustration')) &&
      matchesQuery(preset) &&
      matchesFilters(
        filterMetadata(preset.selection, preset.photo, preset.design),
        effectiveFilters,
      ),
  );
  async function save(settings: PresetSettings, id?: string): Promise<string | null> {
    if (!supabase || !userId || loadState !== 'ready') return saveError;
    try {
      const table = supabase.from('prompts');
      const values = promptValues(settings);
      const request = id
        ? table.update(values).eq('id', id).eq('user_id', userId)
        : table.insert(values);
      const { data, error } = await request.select(columns).single<PromptRow>();
      if (error) return error.code === 'PT409' ? limitError : saveError;
      const [value] = readPresets([data]);
      if (!value) return saveError;
      setPresets((current) =>
        id ? current.map((item) => (item.id === id ? value : item)) : [value, ...current],
      );
      showToast(id ? 'Mockup updated' : 'Mockup saved');
      return null;
    } catch {
      return saveError;
    }
  }

  async function remove(id: string) {
    if (!userId) return false;
    try {
      const response = await supabase
        ?.from('prompts')
        .delete()
        .eq('id', id)
        .eq('user_id', userId)
        .select('id')
        .single();
      if (!response || response.error) throw new Error();
      setPresets((current) => current.filter((p) => p.id !== id));
      showToast('Mockup deleted');
      return true;
    } catch {
      showToast('Could not delete the prompt. Try again.');
      return false;
    }
  }

  async function importLocal() {
    if (!supabase || !userId || loadState !== 'ready' || importing) return;
    setImporting(true);
    let remaining = [...localPresets];
    try {
      for (const preset of localPresets) {
        // Stage 2 saves already have UUIDs. Reusing them makes import safe to retry.
        const { data: existing, error: lookupError } = await supabase
          .from('prompts')
          .select(columns)
          .eq('id', preset.id)
          .eq('user_id', userId)
          .maybeSingle<PromptRow>();
        if (lookupError) throw lookupError;
        if (!existing) {
          const { data, error } = await supabase
            .from('prompts')
            .insert({ id: preset.id, ...promptValues(preset) })
            .select(columns)
            .single<PromptRow>();
          if (error) throw error;
          const [value] = readPresets([data]);
          if (value)
            setPresets((current) =>
              current.some((p) => p.id === value.id) ? current : [value, ...current],
            );
        }
        remaining = remaining.filter((p) => p.id !== preset.id);
        localStorage.setItem(storageKey, JSON.stringify(remaining));
        setLocalPresets(remaining);
      }
      showToast('Browser prompts imported.');
    } catch (error) {
      showToast(
        error && typeof error === 'object' && 'code' in error && error.code === 'PT409'
          ? limitError
          : 'Could not finish importing browser prompts. Try again.',
      );
    } finally {
      setImporting(false);
    }
  }

  return {
    allPresets: presets,
    visiblePresets,
    save,
    remove,
    loadState,
    retry: () => {
      setLoadState('loading');
      setLoadVersion((version) => version + 1);
    },
    localCount: localPresets.length,
    importing,
    importLocal,
  };
}
