import type { ImageVisibility } from '../types';
import { useEffect, useLayoutEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { closeSheet } from '../utils/sheetDialogs';
import Icon from './Icon';
import ImagePromptField from './ImagePromptField';
import { formatBytes, freePlan } from '../utils/plans';
import { imageFormats, maxUploadBytes } from '../utils/uploadLimits';
import { previewUrl, uploadImage } from '../utils/uploadImage';
import { mobileQuery, useMediaQuery } from '../utils/useMediaQuery';

interface Props {
  close: () => void;
  saved: () => void;
  initialPromptId?: string;
  uploadPrefix: string;
  existingFileNames: string[];
  prompts: { id: string; name: string }[];
  // Image storage already used, in bytes.
  usedBytes?: number;
  promptState: 'loading' | 'ready' | 'error';
  retryPrompts: () => void;
}

interface QueuedImage {
  id: string;
  file: File;
  name: string;
  prefix: string;
  promptId: string;
  visibility: ImageVisibility;
  retry?: boolean;
  error?: string;
}

const maxBatch = 5;
const maxNameLength = 120;
const validName = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/;
const invalidName =
  'Use English letters, numbers, hyphens, or underscores. Start with a letter or number.';
const duplicateName = 'This filename is already in use.';

function baseName(filename: string) {
  return filename.replace(/\.[^.]+$/, '');
}

function nextName(filename: string, prefix: string, used: Set<string>) {
  const original =
    baseName(filename)
      .replace(/[^A-Za-z0-9_-]+/g, '-')
      .replace(/^[-_]+|[-_]+$/g, '') || 'image';
  const base = (prefix + original).slice(0, maxNameLength);
  let name = base;
  for (let count = 2; used.has(name.toLowerCase()); count++) {
    const suffix = `-${count}`;
    name = base.slice(0, maxNameLength - suffix.length) + suffix;
  }
  used.add(name.toLowerCase());
  return name;
}

const uploadErrors: Record<string, string> = {
  'invalid-name': invalidName,
  'duplicate-name': duplicateName,
  image: 'Choose a valid JPEG, PNG, or WebP image.',
  'image-dimensions': 'Choose an image with no more than 40 megapixels.',
  'webp-encoding': 'This browser could not convert the image to WebP.',
  size: 'Choose an image no larger than 10 MB.',
  auth: 'Your session expired. Sign in again.',
  limit: 'Your gallery has used its {{limit}} of image storage.',
  prompt: 'The selected prompt is unavailable. Choose another prompt or continue without one.',
};

function UploadThumbnail({ file }: { file: File }) {
  const [src, setSrc] = useState('');
  useLayoutEffect(() => {
    let active = true;
    let url = '';
    void previewUrl(file).then((preview) => {
      url = preview;
      if (active) setSrc(preview);
      else URL.revokeObjectURL(preview);
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file]);
  return src ? <img src={src} alt="" /> : null;
}

export default function UploadImage({
  close,
  saved,
  initialPromptId,
  uploadPrefix,
  existingFileNames,
  prompts,
  usedBytes,
  promptState,
  retryPrompts,
}: Props) {
  const { t, i18n } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  // Phones cannot drag files in, so they see no drag hint; the paste button reads the clipboard.
  const mobile = useMediaQuery(mobileQuery);
  const canReadClipboard = typeof navigator !== 'undefined' && Boolean(navigator.clipboard?.read);
  const titleId = useId();
  const [queue, setQueue] = useState<QueuedImage[]>([]);
  const [completedNames, setCompletedNames] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<{
    current: number;
    total: number;
    percent: number;
  } | null>(null);
  const uploading = progress !== null;
  const atLimit = usedBytes !== undefined && usedBytes >= freePlan.storageBytes;
  const full = queue.length >= maxBatch;
  const assignedNames = new Set(
    [...existingFileNames.map(baseName), ...completedNames].map((name) => name.toLowerCase()),
  );
  const countNames = new Map<string, number>();
  for (const image of queue) {
    const name = image.name.toLowerCase();
    countNames.set(name, (countNames.get(name) ?? 0) + 1);
  }
  function nameError(image: QueuedImage) {
    if (image.name.length <= image.prefix.length || !validName.test(image.name)) return invalidName;
    const name = image.name.toLowerCase();
    if ((countNames.get(name) ?? 0) > 1 || (!image.retry && assignedNames.has(name)))
      return duplicateName;
    return '';
  }
  const batch = atLimit ? queue.filter((image) => image.retry) : queue;
  const canUpload = batch.length > 0 && batch.every((image) => !nameError(image));

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  // The sheet slides down before the parent removes it.
  const dismiss = () => closeSheet(dialog.current, close);

  async function pasteFromClipboard() {
    setError('');
    try {
      const files: File[] = [];
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((entry) => entry.startsWith('image/'));
        if (!type) continue;
        const blob = await item.getType(type);
        files.push(new File([blob], `pasted-image.${type.split('/')[1] || 'png'}`, { type }));
      }
      if (files.length) addFiles(files);
      else setError('There is no image to paste. Copy an image first.');
    } catch {
      setError('Could not read the clipboard. Allow pasting and try again.');
    }
  }

  function addFiles(files: File[]) {
    if (uploading || !files.length) return;
    const valid = files.filter(
      (file) =>
        file.size > 0 &&
        file.size <= maxUploadBytes &&
        (!file.type || file.type === 'application/octet-stream' || file.type.startsWith('image/')),
    );
    const remaining = maxBatch - queue.length;
    const used = new Set([...assignedNames, ...countNames.keys()]);
    const prefix = uploadPrefix ? `${uploadPrefix}-` : '';
    const additions = valid.slice(0, remaining).map((file) => ({
      id: crypto.randomUUID(),
      visibility: 'public' as const,
      file,
      name: nextName(file.name, prefix, used),
      prefix,
      promptId:
        initialPromptId && prompts.some((prompt) => prompt.id === initialPromptId)
          ? initialPromptId
          : '',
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

  async function submit() {
    if (!canUpload || uploading) return;
    setError('');
    for (const [index, image] of batch.entries()) {
      const step = { current: index + 1, total: batch.length };
      setProgress({ ...step, percent: 0 });
      try {
        await uploadImage(
          image.file,
          image.id,
          `${image.name}.webp`,
          image.promptId,
          image.visibility,
          (percent) => setProgress({ ...step, percent }),
        );
        setCompletedNames((current) => [...current, image.name]);
        setQueue((current) => current.filter((item) => item.id !== image.id));
      } catch (failure) {
        const code = failure instanceof Error ? failure.message : '';
        setQueue((current) =>
          current.map((item) =>
            item.id === image.id
              ? {
                  ...item,
                  retry:
                    item.retry ||
                    ![
                      'image',
                      'image-dimensions',
                      'webp-encoding',
                      'size',
                      'limit',
                      'prompt',
                      'auth',
                      'invalid-name',
                      'duplicate-name',
                    ].includes(code),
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
    if (batch.length === queue.length) closeSheet(dialog.current, saved);
  }

  return (
    <dialog
      ref={dialog}
      className="save-style-dialog upload-dialog"
      aria-labelledby={titleId}
      onPaste={(event) => {
        const files = Array.from(event.clipboardData.files);
        if (!files.length) return;
        event.preventDefault();
        addFiles(files);
      }}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) {
          event.preventDefault();
          event.dataTransfer.dropEffect = uploading || full ? 'none' : 'copy';
        }
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        addFiles(Array.from(event.dataTransfer.files));
      }}
      data-own-cancel=""
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (!uploading) dismiss();
      }}
    >
      <header className="panel-heading">
        <h2 id={titleId}>{t('Upload images')}</h2>
        <button
          className="icon-button close-button"
          aria-label={t('Close')}
          onClick={dismiss}
          disabled={uploading}
        >
          <Icon name="close" size="24" className="w200" />
        </button>
      </header>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="upload-picker">
          <div className="upload-picker-buttons">
            <label className="secondary upload-picker-file">
              <Icon name="cloud_upload" size="16" />
              <span>{t('Choose images')}</span>
              <input
                type="file"
                multiple
                accept={imageFormats.join(',')}
                disabled={uploading || full}
                ref={fileInput}
                onChange={(event) => {
                  addFiles(Array.from(event.currentTarget.files ?? []));
                  event.currentTarget.value = '';
                }}
              />
            </label>
            {canReadClipboard && (
              <button
                className="secondary upload-picker-file"
                type="button"
                disabled={uploading || full}
                onClick={() => void pasteFromClipboard()}
              >
                <Icon name="content_paste" size="16" />
                <span>{t('Paste image')}</span>
              </button>
            )}
          </div>
          <div className="upload-instructions">
            {!mobile && <p>{t('Paste an image or drag files here.')}</p>}
            <p>{t('Up to 5 images · JPEG, PNG, WebP · 10 MB each')}</p>
          </div>
        </div>
        {queue.length > 0 && (
          <ul className="upload-queue">
            {queue.map((image) => {
              const errorMessage = nameError(image) || image.error;
              const nameId = `${titleId}-${image.id}`;
              return (
                <li key={image.id}>
                  <div className="upload-preview">
                    <UploadThumbnail file={image.file} />
                  </div>
                  <div className="upload-row-fields">
                    <ImagePromptField
                      filename={image.name}
                      visibility={image.visibility}
                      setVisibility={(visibility) =>
                        setQueue((current) =>
                          current.map((item) =>
                            item.id === image.id ? { ...item, visibility } : item,
                          ),
                        )
                      }
                      promptId={image.promptId}
                      disabled={uploading || image.retry}
                      promptDisabled={promptState !== 'ready'}
                      setPromptId={(promptId) =>
                        setQueue((current) =>
                          current.map((item) =>
                            item.id === image.id ? { ...item, promptId, error: undefined } : item,
                          ),
                        )
                      }
                      prompts={prompts}
                    />
                    <span className="image-name-input">
                      {image.prefix && <span id={`${nameId}-prefix`}>{image.prefix}</span>}
                      <input
                        type="text"
                        name="filename"
                        aria-label={t('Filename')}
                        placeholder={t('Filename')}
                        value={image.name.slice(image.prefix.length)}
                        maxLength={maxNameLength - image.prefix.length}
                        spellCheck={false}
                        autoComplete="off"
                        disabled={uploading || image.retry}
                        aria-invalid={!!nameError(image)}
                        aria-describedby={
                          [image.prefix && `${nameId}-prefix`, errorMessage && nameId]
                            .filter(Boolean)
                            .join(' ') || undefined
                        }
                        onChange={(event) => {
                          const name =
                            image.prefix + event.currentTarget.value.replace(/[^A-Za-z0-9_-]/g, '');
                          setQueue((current) =>
                            current.map((item) =>
                              item.id === image.id ? { ...item, name, error: undefined } : item,
                            ),
                          );
                        }}
                      />
                      <span>.webp</span>
                    </span>
                    {errorMessage && (
                      <p id={nameId} role="alert">
                        {t(errorMessage, {
                          limit: formatBytes(freePlan.storageBytes, i18n.resolvedLanguage),
                        })}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="icon-button upload-preview-remove"
                    aria-label={t('Remove {{name}}', { name: image.name || image.file.name })}
                    disabled={uploading}
                    onClick={() => {
                      setQueue((current) => current.filter((item) => item.id !== image.id));
                      setError('');
                      requestAnimationFrame(() => fileInput.current?.focus());
                    }}
                  >
                    <Icon name="close" size="20" className="w200" />
                  </button>
                </li>
              );
            })}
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
        {error && (
          <p role="alert">
            {t(error, { limit: formatBytes(freePlan.storageBytes, i18n.resolvedLanguage) })}
          </p>
        )}
        {progress && (
          <div className="upload-progress">
            <p role="status">{t('Uploading image {{current}} of {{total}}', { ...progress })}</p>
            <progress aria-label={t('Upload progress')} max={100} value={progress.percent} />
          </div>
        )}
        <div className="save-style-actions">
          <button
            className="primary action-button"
            type="submit"
            disabled={!canUpload || uploading}
          >
            {t('Upload {{count}} images', { count: queue.length })}
          </button>
        </div>
      </form>
    </dialog>
  );
}
