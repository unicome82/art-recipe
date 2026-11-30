import { useTranslation } from 'react-i18next';
import type { ImageVisibility } from '../types';
import Icon from './Icon';
import BuilderSelect from './promptbuilder/BuilderSelect';

interface Props {
  visibility: ImageVisibility;
  setVisibility: (visibility: ImageVisibility) => void;
  promptId: string;
  setPromptId: (id: string) => void;
  prompts: { id: string; name: string }[];
  filename: string;
  disabled?: boolean;
  promptDisabled?: boolean;
}

export default function ImagePromptField(p: Props) {
  const { t } = useTranslation();
  const isPrivate = p.visibility === 'private';
  const options = [
    { value: '', label: t('No prompt') },
    ...p.prompts.map(({ id, name }) => ({ value: id, label: name })),
  ];
  if (p.promptId && !options.some(({ value }) => value === p.promptId)) {
    options.push({ value: p.promptId, label: t('Current prompt') });
  }
  return (
    <div className="image-prompt-field">
      <button
        type="button"
        className="icon-button"
        aria-label={t('Private (only me)')}
        title={t(isPrivate ? 'Private (only me)' : 'Public')}
        aria-pressed={isPrivate}
        disabled={p.disabled}
        onClick={() => p.setVisibility(isPrivate ? 'public' : 'private')}
      >
        <Icon
          name={isPrivate ? 'lock' : 'lock_open'}
          size="20"
          className={isPrivate ? 'fill' : ''}
        />
      </button>
      <BuilderSelect
        label={t('Saved prompt for {{name}}', { name: p.filename })}
        value={p.promptId}
        change={p.setPromptId}
        disabled={p.disabled || p.promptDisabled}
        options={options}
      />
    </div>
  );
}
