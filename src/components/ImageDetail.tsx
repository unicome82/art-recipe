import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import ImagePromptField from './ImagePromptField';
import FavoriteButton from './FavoriteButton';
import { imageName } from '../utils/imageName';
import { imageStyle } from '../utils/imageStyle';
import Panel from './Panel';
import SelectedOptions, { type SelectedOptionsProps } from './promptbuilder/SelectedOptions';
import { useAfterFirstPaint } from '../utils/useAfterFirstPaint';
import type { GalleryTile, ImageVisibility } from '../types';
interface Props {
  image: GalleryTile;
  bookmarked: boolean;
  stylePrompt: string;
  copyImage: () => void;
  promptOptions: Omit<SelectedOptionsProps, 'remove'> | null;
  restore?: () => void;
  // Signed out: only the image, its name and tags; no copying or prompt.
  guest?: boolean;
  remove?: () => Promise<boolean>;
  // Admin-only tools for another member's image.
  moderate?: {
    hide?: () => Promise<boolean>;
    unhide?: () => Promise<boolean>;
    remove: () => Promise<boolean>;
    suspend: () => Promise<boolean>;
  };
  update?: (name: string, visibility: ImageVisibility, promptId?: string) => Promise<string | null>;
  prompts: { id: string; name: string }[];
  promptsReady: boolean;
  imageError: boolean;
  retryImage: () => void;
  copy: (text: string) => void;
  toggleBookmark: () => void;
  close: () => void;
  preview: () => void;
}
export default function ImageDetail(p: Props) {
  const { t } = useTranslation();
  const image = p.image;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(image.fileName);
  const [visibility, setVisibility] = useState<ImageVisibility>(image.visibility ?? 'private');
  const [promptId, setPromptId] = useState(image.promptId ?? '');
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [confirm, setConfirm] = useState(image.deleting);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [moderating, setModerating] = useState(false);
  const [moderateError, setModerateError] = useState('');
  const [promptOpen, setPromptOpen] = useState(true);

  const moderation = {
    hide: {
      question: 'Hide this image from the public gallery?',
      failure: 'Could not hide the image.',
    },
    unhide: {
      question: 'Show this image in the public gallery again?',
      failure: 'Could not show the image again.',
    },
    remove: {
      question: 'Delete this image for good? This cannot be undone.',
      failure: 'Could not delete the image. Try again.',
    },
    suspend: {
      question:
        'Stop the account that uploaded this image? Its public images will be hidden until it is resumed.',
      failure: 'Could not stop the uploader. Admin accounts cannot be stopped.',
    },
  } as const;

  async function moderate(action: keyof typeof moderation) {
    if (!p.moderate || moderating) return;
    if (!window.confirm(t(moderation[action].question))) return;
    setModerating(true);
    setModerateError('');
    const run = p.moderate[action];
    const done = run ? await run() : false;
    if (!done) setModerateError(moderation[action].failure);
    setModerating(false);
  }
  async function remove() {
    if (deleting || !p.remove) return;
    setDeleting(true);
    if (!(await p.remove())) {
      setDeleteError(true);
      setDeleting(false);
    }
  }
  const ready = useAfterFirstPaint();
  return (
    <Panel className="detail" label={t('Image detail')} close={p.close}>
      <div className="panel-heading sticky-heading">
        {p.moderate && (
          <div className="admin-toolbar" role="toolbar" aria-label={t('Admin tools')}>
            {(
              [
                ['hide', 'visibility_off', 'Unpublish'],
                ['unhide', 'visibility', 'Show again'],
                ['suspend', 'block', 'Suspend uploader'],
                ['remove', 'delete', 'Delete permanently'],
              ] as const
            ).map(
              ([action, icon, label]) =>
                p.moderate?.[action] && (
                  <button
                    key={action}
                    className="icon-button"
                    type="button"
                    aria-label={t(label)}
                    title={t(label)}
                    disabled={moderating}
                    onClick={() => void moderate(action)}
                  >
                    <Icon name={icon} size="20" />
                  </button>
                ),
            )}
          </div>
        )}
        <button
          className="icon-button close-button"
          aria-label={t('Close image detail')}
          onClick={p.close}
        >
          <Icon name="close" size="24" className="w200" />
        </button>
      </div>
      <div className="detail-scroll">
        {moderateError && (
          <p className="admin-error" role="alert">
            {t(moderateError)}
          </p>
        )}
        <div
          className="detail-preview"
          style={{
            ...imageStyle(image),
            aspectRatio: `${image.width} / ${image.height}`,
          }}
        >
          <button
            className="detail-preview-open"
            aria-label={t('Preview {{name}}', { name: imageName(image) })}
            onClick={p.preview}
            disabled={!image.src}
          />
          {/* One layer over the image: lock and heart on top, size and copy at the bottom.
              Clicks pass through it to the image except on its buttons. */}
          {!p.guest && (
            <div className="detail-overlay">
              <div className="detail-photo-actions">
                {image.visibility === 'private' && (
                  <span
                    role="img"
                    aria-label={t('Private (only me)')}
                    title={t('Private (only me)')}
                  >
                    <Icon name="lock" size="20" className="fill" />
                  </span>
                )}
                <FavoriteButton
                  active={p.bookmarked}
                  label={t(
                    p.bookmarked ? 'Remove {{name}} from favorites' : 'Add {{name}} to favorites',
                    { name: imageName(image) },
                  )}
                  toggle={p.toggleBookmark}
                />
              </div>
              <div className="detail-photo-bottom">
                <p className="detail-photo-info">
                  {t('Image dimensions and size', {
                    width: image.width,
                    height: image.height,
                    size: new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(
                      image.bytes / 1024,
                    ),
                  })}
                </p>
                {image.src && (
                  <button
                    type="button"
                    className="icon-button detail-copy-image"
                    aria-label={t('Copy image')}
                    title={t('Copy image')}
                    onClick={p.copyImage}
                  >
                    <Icon name="content_copy" size="20" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
        {p.imageError && !image.deleting && (
          <div className="detail-status">
            <p role="alert">{t('Could not load the image.')}</p>
            <button className="secondary" onClick={p.retryImage}>
              {t('Try again')}
            </button>
          </div>
        )}
        {image.deleting && <p className="detail-status">{t('Deletion incomplete')}</p>}
        {!editing && (
          <h2 className="detail-title">
            {imageName(image)}
            <span className="name-actions">
              {!p.guest && (
                <button
                  className="icon-button"
                  aria-label={t('Copy image name')}
                  onClick={() => p.copy(imageName(image))}
                >
                  <Icon name="content_copy" size="16" />
                </button>
              )}
              {p.update && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={t('Edit image details')}
                  title={t('Edit')}
                  onClick={() => {
                    setName(image.fileName.replace(/\.[^.]+$/, ''));
                    setPromptId(image.promptId ?? '');
                    setVisibility(image.visibility ?? 'private');
                    setUpdateError('');
                    setEditing(true);
                  }}
                >
                  <Icon name="edit" size="16" />
                </button>
              )}
            </span>
          </h2>
        )}
        {editing && p.update && (
          <form
            className="detail-edit"
            onSubmit={async (event) => {
              event.preventDefault();
              if (updating || !p.update) return;
              setUpdating(true);
              setUpdateError('');
              try {
                const extension = image.fileName.match(/\.[^.]+$/)?.[0] ?? '.webp';
                const error = await p.update(
                  name + extension,
                  visibility,
                  promptId === (image.promptId ?? '') ? undefined : promptId,
                );
                if (error) setUpdateError(error);
                else setEditing(false);
              } catch {
                setUpdateError('Could not update the image. Try again.');
              } finally {
                setUpdating(false);
              }
            }}
          >
            <ImagePromptField
              filename={name}
              visibility={visibility}
              setVisibility={setVisibility}
              promptId={promptId}
              setPromptId={setPromptId}
              prompts={p.prompts}
              disabled={updating}
              promptDisabled={!p.promptsReady}
            />
            <span className="image-name-input">
              <input
                aria-label={t('Filename')}
                placeholder={t('Filename')}
                value={name}
                maxLength={120}
                required
                disabled={updating}
                onChange={(event) =>
                  setName(event.currentTarget.value.replace(/[^A-Za-z0-9_-]/g, ''))
                }
              />
              <span>{image.fileName.match(/\.[^.]+$/)?.[0] ?? '.webp'}</span>
            </span>
            {updateError && <p role="alert">{t(updateError)}</p>}
            <div className="prompt-actions">
              <button
                className="secondary"
                type="button"
                disabled={updating}
                onClick={() => setEditing(false)}
              >
                {t('Cancel')}
              </button>
              <button className="primary" type="submit" disabled={updating}>
                {t(updating ? 'Saving…' : 'Edit')}
              </button>
            </div>
          </form>
        )}
        {!ready ? null : p.promptOptions && p.guest ? (
          <SelectedOptions {...p.promptOptions} english />
        ) : p.promptOptions ? (
          <>
            <SelectedOptions {...p.promptOptions} english />
            {/* The prompt follows the tags and can fold away; it starts open. */}
            <h3 className="detail-prompt-heading">
              Prompt
              <button
                type="button"
                className="icon-button"
                aria-expanded={promptOpen}
                aria-label={t(promptOpen ? 'Collapse prompt' : 'Expand prompt')}
                onClick={() => setPromptOpen((open) => !open)}
              >
                <Icon name={promptOpen ? 'expand_less' : 'expand_more'} size="20" />
              </button>
            </h3>
            {promptOpen && (
              <div className="prompt-box">
                <div
                  className="detail-prompt"
                  aria-label={t('Selected style prompt')}
                  role="region"
                  tabIndex={0}
                >
                  {p.stylePrompt}
                </div>
                <button
                  className="icon-button"
                  aria-label={t('Copy style prompt')}
                  title={t('Copy prompt')}
                  onClick={() => p.copy(p.stylePrompt)}
                >
                  <Icon name="content_copy" size="16" />
                </button>
              </div>
            )}
          </>
        ) : p.remove ? (
          <p className="detail-status">{t('No prompt linked')}</p>
        ) : null}
      </div>
      {(p.remove || p.restore) && !editing && (
        <div className={'prompt-actions detail-actions' + (confirm ? ' confirming' : '')}>
          {/* Messages sit with the buttons they answer, not further up the scrolling panel. */}
          {confirm && <p role="status">{t('Delete this image and its thumbnail?')}</p>}
          {deleteError && <p role="alert">{t('Could not delete the image. Try again.')}</p>}
          {confirm ? (
            <>
              <button
                className="secondary action-button"
                disabled={deleting}
                onClick={() => {
                  setConfirm(false);
                  setDeleteError(false);
                }}
              >
                {t('Cancel')}
              </button>
              <button
                className="primary danger action-button"
                disabled={deleting}
                onClick={() => void remove()}
              >
                {t(deleting ? 'Deleting image…' : 'Delete image')}
              </button>
            </>
          ) : (
            <>
              {p.restore && (
                <button className="primary action-button" onClick={p.restore}>
                  {t('Make again with these settings')}
                </button>
              )}
              {p.remove && (
                <button
                  type="button"
                  className="icon-button action-button"
                  aria-label={t('Delete image')}
                  title={t('Delete')}
                  onClick={() => setConfirm(true)}
                >
                  <Icon name="delete" size="20" />
                </button>
              )}
            </>
          )}
        </div>
      )}
    </Panel>
  );
}
