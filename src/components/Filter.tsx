import { useTranslation } from 'react-i18next';
import Panel from './Panel';
import SelectionSummary from './SelectionSummary';
import Icon from './Icon';
import OptionChoices from './promptbuilder/OptionChoices';
import ResizeHandle from './promptbuilder/ResizeHandle';
import type { Option, Selection } from '../utils/promptBuilder';
import { filterCategories } from '../utils/filters';
import { mobileQuery, useMediaQuery } from '../utils/useMediaQuery';
import { useAfterFirstPaint } from '../utils/useAfterFirstPaint';
import { optionLabelKey } from '../utils/optionChoices';

interface Props {
  width: number;
  resize: (width: number) => void;
  catalog: Option[];
  filters: Selection;
  effectiveFilters: Selection;
  toggle: (category: string, id: string) => void;
  reset: () => void;
  close: () => void;
  closing: boolean;
  closed: () => void;
  compose: () => void;
}

const filterTitles: Record<string, string> = {
  'New Illustration Style': 'Filter illustration style',
  'New Illustration Technique': 'Filter illustration technique',
  'New Photo Style': 'Filter photo style',
  'New Photo Technique': 'Filter photo technique',
  'New Design Format': 'Filter design format',
  'New Design Style': 'Filter design style',
  'New Design Technique': 'Filter design technique',
};

export default function Filter(p: Props) {
  const { t } = useTranslation();
  const mobile = useMediaQuery(mobileQuery);
  const selectedFilters = p.effectiveFilters;
  const ready = useAfterFirstPaint();
  return (
    <Panel
      className="builder filter-panel"
      label={t('Filter')}
      close={p.close}
      drawer
      closing={p.closing}
      closed={p.closed}
    >
      <ResizeHandle width={p.width} resize={p.resize} />
      <div className="builder-viewport">
        <div className="builder-wrap builder-heading sticky-heading">
          <div className="builder-title">
            <span>{t('Filter')}</span>
            <button
              className="icon-button"
              aria-label={t('Reset filters')}
              title={t('Reset filters')}
              onClick={p.reset}
            >
              <Icon name="refresh" size="20" />
            </button>
          </div>
          <div className="builder-mobile-close">
            <button
              className="icon-button close-button"
              aria-label={t('Close filters')}
              onClick={p.close}
            >
              <Icon name="close" size="24" className="w200" />
            </button>
          </div>
        </div>
        <div className="builder-scroll">
          <div className="builder-wrap">
            {ready &&
              filterCategories(p.filters)
                .filter((category) => p.catalog.some((option) => option.category === category))
                .map((category) => (
                  <section className="option-section" key={category}>
                    <OptionChoices
                      // Styles of several types can show together, so each title names its type.
                      title={filterTitles[category] ?? category}
                      options={p.catalog
                        .filter((option) => option.category === category)
                        .map((option) => ({
                          id: option.id,
                          label: option.label.replace(' Modern', ''),
                          category,
                        }))}
                      allIsUnfiltered={!selectedFilters[category]?.length}
                      selected={p.filters[category] ?? []}
                      choose={(id) => p.toggle(category, id)}
                    />
                  </section>
                ))}
          </div>
        </div>
        <div className="builder-footer">
          <div className="builder-wrap">
            {mobile && Object.keys(selectedFilters).length > 0 && (
              <SelectionSummary label={t('Selected filters')}>
                <SelectedFilters catalog={p.catalog} filters={selectedFilters} remove={p.toggle} />
              </SelectionSummary>
            )}
            <div className="filter-actions">
              <button
                className="primary generate-prompt"
                aria-label={t('Generate prompt')}
                title={t('Generate prompt')}
                onClick={p.compose}
              >
                <Icon name="auto_awesome" size="20" className="fill" />
                {!mobile && t('Generate prompt')}
              </button>
              {mobile && (
                <button className="secondary filter-view-images" onClick={p.close}>
                  {t('Apply filters')}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </Panel>
  );
}

export function SelectedFilters({
  catalog,
  filters,
  remove,
}: Pick<Props, 'catalog' | 'filters'> & { remove: Props['toggle'] }) {
  const { t } = useTranslation();
  const options = catalog.filter((option) => filters[option.category]?.includes(option.id));
  if (!options.length) return null;
  return (
    <div className="filter-summary">
      <div className="selected-options" role="group" aria-label={t('Selected filters')}>
        {options.map((option) => {
          const label = t(optionLabelKey(option));
          return (
            <span
              className="selected-option"
              key={`${option.category}:${option.id}`}
              title={`${t(option.category)}: ${label}`}
            >
              <span className="selected-option-label">{label}</span>
              <button
                className="selected-option-remove"
                aria-label={t('Remove {{label}} option', { label })}
                onClick={() => remove(option.category, option.id)}
              >
                <Icon name="close" size="16" />
              </button>
            </span>
          );
        })}
      </div>
    </div>
  );
}
