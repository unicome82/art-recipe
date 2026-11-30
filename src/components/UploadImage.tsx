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

interface QueuedImage {
  id: string;
  file: File;
  promptId: string;
  retry?: boolean;
  error?: string;
}

const maxBatch = 5;

const uploadErrors: Record<string, string> = {
  image: 'Choose a valid JPEG, PNG, or WebP image.',
  size: 'Choose an image no larger than 10 MB.',
  auth: 'Your session expired. Sign in again.',
  limit: 'Your gallery has reached the 50-image limit.',
  prompt: 'The selected prompt is unavailable. Choose another prompt or continue without one.',
};

function UploadThumbnail({ file }: { file: File }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return src ? <img src={src} alt="" /> : null;
}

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
  const titleId = useId();
  const [queue, setQueue] = useState<QueuedImage[]>([]);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<{
    current: number;
    total: number;
    percent: number;
  } | null>(null);
  const uploading = progress !== null;
  const atLimit = imageCount !== undefined && imageCount >= freePlan.images;
  const full = queue.length >= maxBatch;
  const canUpload = queue.length > 0 && (!atLimit || queue.some((image) => image.retry));

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function addFiles(files: File[]) {
    if (uploading || !files.length) return;
    const valid = files.filter(
      (file) =>
        file.size > 0 &&
        file.size <= maxUploadBytes &&
        (!file.type || imageFormats.includes(file.type)),
    );
    const remaining = maxBatch - queue.length;
    const additions = valid.slice(0, remaining).map((file) => ({
      id: crypto.randomUUID(),
      file,
      promptId: '',
    }));
    setQueue([...queue, ...additions]);
    setError(
      valid.length > remaining
        ? 'You can attach up to five images at a time.'
        : files.some((file) => file.size > maxUploadBytes)
          ? uploadErrors.size
          : files.length !== valid.length
            ? uploadErrors.image
            : '',
    );
  }

  async function readClipboard() {
    setReading(true);
    try {
      const files = [];
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((format) => imageFormats.includes(format));
        if (type)
          files.push(
            new File([await item.getType(type)], `clipboard.${type.split('/')[1]}`, { type }),
          );
      }
      if (files.length) addFiles(files);
      else setError('Copy a JPEG, PNG, or WebP image first.');
    } catch {
      setError('Clipboard access is unavailable. Press Ctrl+V or ⌘V in this window.');
    } finally {
      setReading(false);
    }
  }

  async function submit() {
    if (!canUpload || uploading || reading) return;
    const batch = atLimit ? queue.filter((image) => image.retry) : queue;
    setError('');
    for (const [index, image] of batch.entries()) {
      const step = { current: index + 1, total: batch.length };
      setProgress({ ...step, percent: 0 });
      try {
        await uploadImage(image.file, image.id, image.promptId, (percent) =>
          setProgress({ ...step, percent }),
        );
        setQueue((current) => current.filter((item) => item.id !== image.id));
      } catch (failure) {
        const code = failure instanceof Error ? failure.message : '';
        setQueue((current) =>
          current.map((item) =>
            item.id === image.id
              ? {
                  ...item,
                  retry: item.retry || !['image', 'size', 'limit', 'prompt', 'auth'].includes(code),
                  error: uploadErrors[code] ?? 'Could not upload the image. Try again.',
                }
              : item,
          ),
        );
        // Keep the failed image and the rest of the batch for retry.
        setProgress(null);
        return;
      }
    }
    setProgress(null);
    if (batch.length === queue.length) saved();
  }

  return (
    <dialog
      ref={dialog}
      className="save-style-dialog upload-dialog"
      aria-labelledby={titleId}
      onPaste={(event) => {
        const files = Array.from(event.clipboardData.files).filter((file) =>
          file.type.startsWith('image/'),
        );
        if (!files.length) return;
        event.preventDefault();
        if (!reading) addFiles(files);
      }}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) {
          event.preventDefault();
          event.dataTransfer.dropEffect = uploading || reading || full ? 'none' : 'copy';
        }
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        if (!reading) addFiles(Array.from(event.dataTransfer.files));
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (!uploading) close();
      }}
    >
      <header className="panel-heading">
        <h2 id={titleId}>{t('Upload images')}</h2>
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
        <div className="upload-picker">
          <Icon name="cloud_upload" size="24" />
          <div className="upload-picker-actions">
            <label className="primary upload-picker-file">
              <span>{t('Choose images')}</span>
              <input
                type="file"
                multiple
                accept={imageFormats.join(',')}
                disabled={uploading || reading || full}
                ref={fileInput}
                onChange={(event) => {
                  addFiles(Array.from(event.currentTarget.files ?? []));
                  event.currentTarget.value = '';
                }}
              />
            </label>
            <button
              type="button"
              className="secondary"
              disabled={uploading || reading || full}
              onClick={() => void readClipboard()}
            >
              {t('Paste image')}
            </button>
          </div>
          <p>{t('Drop images here · Up to 5')}</p>
          <p>{t('JPEG, PNG, or WebP · Up to 10 MB each')}</p>
        </div>
        {queue.length > 0 && (
          <ul className="upload-queue">
            {queue.map((image) => (
              <li key={image.id}>
                <div className="upload-preview">
                  <UploadThumbnail file={image.file} />
                  <button
                    type="button"
                    className="icon-button upload-preview-remove"
                    aria-label={t('Remove {{name}}', { name: image.file.name })}
                    disabled={uploading || reading}
                    onClick={() => {
                      setQueue((current) => current.filter((item) => item.id !== image.id));
                      setError('');
                      requestAnimationFrame(() => fileInput.current?.focus());
                    }}
                  >
                    <Icon name="close" size="20" />
                  </button>
                </div>
                <label className="upload-file">
                  <span className="upload-filename" title={image.file.name}>
                    {image.file.name}
                  </span>
                  <select
                    aria-label={t('Saved prompt for {{name}}', { name: image.file.name })}
                    value={image.promptId}
                    disabled={uploading || image.retry || promptState !== 'ready'}
                    onChange={(event) => {
                      const promptId = event.target.value;
                      setQueue((current) =>
                        current.map((item) =>
                          item.id === image.id ? { ...item, promptId, error: undefined } : item,
                        ),
                      );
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
                {image.error && <p role="alert">{t(image.error)}</p>}
              </li>
            ))}
          </ul>
        )}
        {promptState === 'loading' && queue.length > 0 && (
          <p role="status">{t('Loading saved prompts…')}</p>
        )}
        {promptState === 'error' && queue.length > 0 && (
          <button type="button" className="secondary" onClick={retryPrompts} disabled={uploading}>
            {t('Reload saved prompts')}
          </button>
        )}
        {atLimit && <p role="status">{t('Delete an image to make room for another upload.')}</p>}
        {error && <p role="alert">{t(error)}</p>}
        {progress && (
          <div className="upload-progress">
            <p role="status">{t('Uploading image {{current}} of {{total}}', { ...progress })}</p>
            <progress aria-label={t('Upload progress')} max={100} value={progress.percent} />
          </div>
        )}
        <div className="save-style-actions">
          <button className="secondary" type="button" onClick={close} disabled={uploading}>
            {t('Cancel')}
          </button>
          <button className="primary" type="submit" disabled={!canUpload || uploading || reading}>
            {t('Upload {{count}} images', { count: queue.length })}
          </button>
        </div>
      </form>
    </dialog>
  );
}
