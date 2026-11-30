import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import { freePlan } from '../utils/freePlan';
import { imageFormats, maxUploadBytes } from '../utils/uploadLimits';
import { uploadImage } from '../utils/uploadImage';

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
  const fileInput = useRef<HTMLInputElement>(null);
  const uploadId = useRef('');
  const titleId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [pasted, setPasted] = useState(false);
  const [reading, setReading] = useState(false);
  const [promptId, setPromptId] = useState('');
  const [invalid, setInvalid] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const uploading = progress !== null;
  const hasPastedImage = pasted && !!file && !invalid;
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

  function selectFile(next: File | null, fromClipboard = false) {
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
    setPasted(fromClipboard && !problem);
    if (fromClipboard && fileInput.current) fileInput.current.value = '';
  }

  async function readClipboard() {
    setReading(true);
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((format) => imageFormats.includes(format));
        if (!type) continue;
        const blob = await item.getType(type);
        selectFile(new File([blob], `clipboard.${type.split('/')[1]}`, { type }), true);
        return;
      }
      setError('Copy a JPEG, PNG, or WebP image first.');
    } catch {
      setError('Clipboard access is unavailable. Press Ctrl+V or ⌘V in this window.');
    } finally {
      setReading(false);
    }
  }

  async function submit() {
    if (!file || !ready || invalid || uploading || reading || atLimit) return;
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
      onPaste={(event) => {
        const files = Array.from(event.clipboardData.files);
        const image =
          files.find((item) => imageFormats.includes(item.type)) ??
          files.find((item) => item.type.startsWith('image/'));
        if (!image) return;
        event.preventDefault();
        if (!uploading && !reading) selectFile(image, true);
      }}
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
        {!hasPastedImage && (
          <div className="upload-picker">
            <Icon name="cloud_upload" size="24" />
            <div className="upload-picker-actions">
              <label className="primary upload-picker-file">
                <span>{t('Choose an image')}</span>
                <input
                  type="file"
                  accept={imageFormats.join(',')}
                  disabled={uploading || reading}
                  ref={fileInput}
                  onChange={(event) => selectFile(event.currentTarget.files?.[0] ?? null)}
                />
              </label>
              <button
                type="button"
                className="secondary"
                disabled={uploading || reading}
                onClick={() => void readClipboard()}
              >
                {t('Paste image')}
              </button>
            </div>
            <p>{t('JPEG, PNG, or WebP · Up to 10 MB')}</p>
            {file && <p className="upload-picker-name">{file.name}</p>}
          </div>
        )}
        {hasPastedImage && <p role="status">{t('Pasted image ready to preview.')}</p>}
        {preview && !invalid && (
          <div className="upload-preview">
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
            {hasPastedImage && (
              <button
                type="button"
                className="icon-button upload-preview-remove"
                aria-label={t('Remove pasted image')}
                title={t('Remove pasted image')}
                disabled={uploading}
                onClick={() => {
                  selectFile(null);
                  requestAnimationFrame(() => fileInput.current?.focus());
                }}
              >
                <Icon name="close" size="20" />
              </button>
            )}
          </div>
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
        {atLimit && <p role="status">{t('Delete an image to make room for another upload.')}</p>}
        {error && <p role="alert">{t(error)}</p>}
        {progress !== null && (
          <div className="upload-progress">
            <p role="status">{progress === 0 ? t('Processing image…') : t('Uploading image…')}</p>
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
            disabled={!ready || invalid || uploading || reading || atLimit}
          >
            {t('Upload image')}
          </button>
        </div>
      </form>
    </dialog>
  );
}
