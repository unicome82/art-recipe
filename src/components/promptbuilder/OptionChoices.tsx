import { useTranslation } from 'react-i18next';
import { optionLabelKey } from '../../utils/optionChoices';
import Icon from '../Icon';
import { isCustomOption, palette } from '../../utils/promptBuilder';
import OptionSummary from './OptionSummary';
import { useEffect, useLayoutEffect, useId, useRef, useState, type ReactNode } from 'react';
interface Choice {
  id: string;
  label: string;
  category?: string;
  prompt?: string;
  description?: string;
}
interface Props {
  title: string;
  customTitle?: boolean;
  headerControl?: ReactNode;
  /** Catalog category whose option definitions open from a help button beside the title. */
  helpCategory?: string;
  afterHeading?: ReactNode;
  showOptions?: boolean;
  showHeading?: boolean;
  collapsible?: boolean;
  /** Builder categories show the collapsed summary beside the title; filters keep it below. */
  summaryInHeading?: boolean;
  allIsUnfiltered?: boolean;
  options: Choice[];
  selected: string[];
  choose: (id: string) => void;
}
export default function OptionChoices({
  title,
  customTitle,
  options,
  selected,
  choose,
  headerControl,
  helpCategory,
  afterHeading,
  showOptions = true,
  showHeading = true,
  collapsible = true,
  summaryInHeading = false,
  allIsUnfiltered = false,
}: Props) {
  const { t } = useTranslation();
  const rowId = useId();
  const [expanded, setExpanded] = useState(true);
  const isExpanded = !showHeading || !collapsible || expanded;
  const canCollapse = collapsible && showOptions && options.length > 0;
  const heading = customTitle ? title : t(title);
  const label = (option: Choice) =>
    isCustomOption(option) ? option.label : t(optionLabelKey(option));
  const labels = options.filter((option) => selected.includes(option.id)).map(label);
  const list = (items: Choice[], chosen: string[], pick: (id: string) => void) => (
    <div className="option-list">
      {items.map((option) => {
        const name = label(option);
        const swatch = option.category === palette && !isCustomOption(option);
        return (
          <button
            className="option-choice"
            key={option.id}
            aria-label={swatch ? name : undefined}
            aria-pressed={chosen.includes(option.id)}
            onClick={() => pick(option.id)}
          >
            {swatch ? (
              <>
                <span className="palette-swatch" data-palette={option.id} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                  <span />
                  <span />
                </span>
                <span className="palette-label" aria-hidden="true">
                  {name}
                </span>
              </>
            ) : (
              name
            )}
          </button>
        );
      })}
    </div>
  );
  const helpRows = (items: Choice[], category: string) =>
    items.map((option) => (
      <tr key={option.id}>
        <th scope="row">{label(option)}</th>
        <td>
          {isCustomOption(option)
            ? (option.description ?? option.prompt)
            : t(`Help ${category} ${option.id}`)}
        </td>
      </tr>
    ));
  const helpId = useId();
  const helpRef = useRef<HTMLSpanElement>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpAbove, setHelpAbove] = useState(false);
  useLayoutEffect(() => {
    if (!helpOpen) return;
    const position = () => {
      const button = helpRef.current?.querySelector('button');
      if (!button) return;
      const bounds = button.getBoundingClientRect();
      setHelpAbove(bounds.top + bounds.height / 2 > window.innerHeight / 2);
    };
    position();
    window.addEventListener('resize', position);
    document.addEventListener('scroll', position, true);
    return () => {
      window.removeEventListener('resize', position);
      document.removeEventListener('scroll', position, true);
    };
  }, [helpOpen]);
  useEffect(() => {
    if (!helpOpen) return;
    const outside = (event: PointerEvent) => {
      if (!helpRef.current?.contains(event.target as Node)) setHelpOpen(false);
    };
    // Capture Escape before the dialog so it closes the definitions, not the Builder.
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      setHelpOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape, true);
    };
  }, [helpOpen]);
  const unfiltered = allIsUnfiltered && (labels.length === 0 || labels.length === options.length);
  const summary = (
    <OptionSummary
      id={summaryInHeading ? rowId : undefined}
      labels={unfiltered ? [] : labels}
      fallback={t(unfiltered ? 'All' : 'None selected')}
    />
  );
  return (
    <>
      {showHeading && (
        <h3 className="option-heading" aria-label={heading}>
          {canCollapse ? (
            <button
              className="option-heading-label"
              aria-expanded={expanded}
              aria-controls={rowId}
              onClick={() => setExpanded(!expanded)}
            >
              {heading}
            </button>
          ) : (
            heading
          )}
          {helpCategory && (
            <span className="option-heading-actions option-help" ref={helpRef}>
              <button
                className="option-help-button"
                aria-label={t('Show {{title}} definitions', { title: heading })}
                aria-expanded={helpOpen}
                aria-controls={helpId}
                onClick={() => setHelpOpen(!helpOpen)}
              >
                <Icon name="help" size="16" className="w300" />
              </button>
              {helpOpen && (
                <div
                  className="option-help-popup"
                  id={helpId}
                  role="tooltip"
                  data-placement={helpAbove ? 'top' : 'bottom'}
                >
                  <div className="option-help-scroll">
                    <table>
                      <tbody>{helpRows(options, helpCategory)}</tbody>
                    </table>
                  </div>
                </div>
              )}
            </span>
          )}
          {headerControl && <span className="option-heading-actions">{headerControl}</span>}
          {showOptions && !isExpanded && summaryInHeading && summary}
          {canCollapse && (
            <button
              className="choice-toggle"
              aria-label={t(expanded ? 'Collapse {{title}} options' : 'Expand {{title}} options', {
                title: heading,
              })}
              aria-expanded={expanded}
              aria-controls={rowId}
              onClick={() => setExpanded(!expanded)}
            >
              <Icon name={expanded ? 'expand_less' : 'expand_more'} size="16" />
            </button>
          )}
        </h3>
      )}
      {showOptions && isExpanded && afterHeading}
      {showOptions && (isExpanded || !summaryInHeading) && (
        <div className="option-choices" id={rowId} role="group" aria-label={heading}>
          {isExpanded ? list(options, selected, choose) : summary}
        </div>
      )}
    </>
  );
}
