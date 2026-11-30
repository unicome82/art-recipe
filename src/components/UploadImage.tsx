import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import { freePlan } from '../utils/freePlan';
import { imageFormats, maxUploadBytes } from '../utils/uploadLimits';
import { uploadEndpoint, uploadImage } from '../utils/uploadImage';

interface Props {
  close: () => void;
  saved: () => void;
  prompts: { id: string; name: string }[];
  imageCount?: number;
  promptState: 'loading' | 'ready' | 'error';
  retryPrompts: () => void;
}

const uploadErrors: Record<string, string> = {
  image: 'Choose a valid JPEG, PNG, or WebP image.',
  size: 'Choose an image no larger than 10 MB.',
  auth: 'Your session expired. Sign in again.',
  limit: 'Your gallery has reached the 50-image limit.',
  prompt: 'The selected prompt is unavailable. Choose another prompt or continue without one.',
};

export default function UploadImage({
  close,
  saved,
  prompts,
  imageCount,
  promptState,
  retryPrompts,
}: Props) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const uploadId = useRef('');
  const titleId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [promptId, setPromptId] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const uploading = progress !== null;
  const atLimit = imageCount !== undefined && imageCount >= freePlan.images && !uploadId.current;

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function submit() {
    if (!file || !ready || invalid || uploading || atLimit || !uploadEndpoint) return;
    uploadId.current ||= crypto.randomUUID();
    setError('');
    setProgress(0);
    try {
      await uploadImage(file, uploadId.current, promptId, setProgress);
      saved();
    } catch (failure) {
      const code = failure instanceof Error ? failure.message : '';
      setError(uploadErrors[code] ?? 'Could not upload the image. Try again.');
      setProgress(null);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="save-style-dialog upload-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!uploading) close();
      }}
    >
      <header className="panel-heading">
        <h2 id={titleId}>{t('Upload image')}</h2>
        <button
          className="icon-button close-button"
          aria-label={t('Close')}
          onClick={close}
          disabled={uploading}
        >
          <Icon name="close" size="20" />
        </button>
      </header>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label className="upload-file">
          <span>{t('Choose an image')}</span>
          <input
            type="file"
            accept={imageFormats.join(',')}
            disabled={uploading}
            onChange={(event) => {
              const next = event.currentTarget.files?.[0] ?? null;
              uploadId.current = '';
              setReady(false);
              setInvalid(false);
              const problem =
                next &&
                (!next.size || (next.type && !imageFormats.includes(next.type))
                  ? uploadErrors.image
                  : next.size > maxUploadBytes
                    ? uploadErrors.size
                    : '');
              setError(problem || '');
              setFile(problem ? null : next);
            }}
          />
        </label>
        {preview && !invalid && (
          <img
            key={preview}
            src={preview}
            alt={t('Image preview')}
            onLoad={() => setReady(true)}
            onError={() => {
              setInvalid(true);
              setError('This image could not be opened.');
            }}
          />
        )}
        <label className="upload-file">
          <span>{t('Saved prompt')}</span>
          <select
            value={promptId}
            disabled={uploading || promptState !== 'ready'}
            onChange={(event) => {
              setPromptId(event.target.value);
              uploadId.current = '';
              setError('');
            }}
          >
            <option value="">{t('No prompt')}</option>
            {prompts.map((prompt) => (
              <option key={prompt.id} value={prompt.id}>
                {prompt.name}
              </option>
            ))}
          </select>
        </label>
        {promptState === 'loading' && <p role="status">{t('Loading saved prompts…')}</p>}
        {promptState === 'error' && (
          <button type="button" className="secondary" onClick={retryPrompts} disabled={uploading}>
            {t('Reload saved prompts')}
          </button>
        )}
        {!uploadEndpoint && <p>{t('Image upload setup is required.')}</p>}
        {atLimit && <p role="status">{t('Delete an image to make room for another upload.')}</p>}
        {error && <p role="alert">{t(error)}</p>}
        {progress !== null && (
          <div className="upload-progress">
            <p role="status">{progress === 100 ? t('Processing image…') : t('Uploading image…')}</p>
            <progress aria-label={t('Upload progress')} max={100} value={progress} />
          </div>
        )}
        <div className="save-style-actions">
          <button className="secondary" type="button" onClick={close} disabled={uploading}>
            {t('Cancel')}
          </button>
          <button
            className="primary"
            type="submit"
            disabled={!ready || invalid || uploading || atLimit || !uploadEndpoint}
          >
            {t('Upload image')}
          </button>
        </div>
      </form>
    </dialog>
  );
}
