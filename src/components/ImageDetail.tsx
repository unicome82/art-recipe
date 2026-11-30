import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import FavoriteButton from './FavoriteButton';
import { imageName } from '../utils/imageName';
import { imageStyle } from '../utils/imageStyle';
import Panel from './Panel';
import SelectedOptions, { type SelectedOptionsProps } from './promptbuilder/SelectedOptions';
import type { GalleryTile, ImageVisibility } from '../types';
interface Props {
  image: GalleryTile;
  bookmarked: boolean;
  stylePrompt: string;
  promptOptions: Omit<SelectedOptionsProps, 'remove'> | null;
  restore?: () => void;
  remove?: () => Promise<boolean>;
  update?: (name: string, visibility: ImageVisibility) => Promise<string | null>;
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
  const [updating, setUpdating] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [confirm, setConfirm] = useState(image.deleting);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  async function remove() {
    if (deleting || !p.remove) return;
    setDeleting(true);
    if (!(await p.remove())) {
      setDeleteError(true);
      setDeleting(false);
    }
  }
  return (
    <Panel className="detail" label={t('Image detail')} close={p.close}>
      <div className="panel-heading sticky-heading">
        <button
          className="icon-button close-button"
          aria-label={t('Close image detail')}
          onClick={p.close}
        >
          <Icon name="close" size="24" className="w200" />
        </button>
      </div>
      <div className="detail-scroll">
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
          <p className="detail-photo-info">
            {t('Image dimensions and size', {
              width: image.width,
              height: image.height,
              size: new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(
                image.bytes / 1024,
              ),
            })}
          </p>
          <div className="detail-photo-actions">
            {image.visibility === 'private' && (
              <span role="img" aria-label={t('Private (only me)')} title={t('Private (only me)')}>
                <Icon name="lock" size="20" />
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
          <div className="detail-name">
            <h2 className="detail-title">{imageName(image)}</h2>
            <div className="name-actions">
              <button
                className="icon-button"
                aria-label={t('Copy image name')}
                onClick={() => p.copy(imageName(image))}
              >
                <Icon name="content_copy" size="16" />
              </button>
              {p.update && (
                <button
                  type="button"
                  className="icon-button"
                  aria-label={t('Edit image details')}
                  title={t('Edit image details')}
                  onClick={() => {
                    setName(image.fileName);
                    setVisibility(image.visibility ?? 'private');
                    setUpdateError('');
                    setEditing(true);
                  }}
                >
                  <Icon name="edit" size="16" />
                </button>
              )}
            </div>
          </div>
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
                const error = await p.update(name, visibility);
                if (error) setUpdateError(error);
                else setEditing(false);
              } catch {
                setUpdateError('Could not update the image. Try again.');
              } finally {
                setUpdating(false);
              }
            }}
          >
            <label>
              {t('Filename')}
              <input
                value={name}
                maxLength={125}
                required
                disabled={updating}
                onChange={(event) => setName(event.currentTarget.value)}
              />
            </label>
            <div className="detail-visibility-field">
              <span>{t('Image visibility')}</span>
              <span>{t(visibility === 'public' ? 'Public' : 'Private (only me)')}</span>
              <button
                type="button"
                className="option-switch"
                role="switch"
                aria-label={t('Public')}
                aria-checked={visibility === 'public'}
                disabled={updating}
                onClick={() => setVisibility(visibility === 'public' ? 'private' : 'public')}
              >
                <span />
              </button>
            </div>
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
                {t(updating ? 'Saving…' : 'Save')}
              </button>
            </div>
          </form>
        )}
        {p.promptOptions ? (
          <>
            <h3>{t('Prompt')}</h3>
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
            <SelectedOptions {...p.promptOptions} english />
          </>
        ) : p.remove ? (
          <p className="detail-status">{t('No prompt linked')}</p>
        ) : null}
        {confirm && (
          <p className="detail-status" role="status">
            {t('Delete this image and its thumbnail?')}
          </p>
        )}
        {deleteError && (
          <p className="detail-status" role="alert">
            {t('Could not delete the image. Try again.')}
          </p>
        )}
      </div>
      {p.remove && !editing && (
        <div className={'prompt-actions detail-actions' + (confirm ? ' confirming' : '')}>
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
                className="primary action-button"
                disabled={deleting}
                onClick={() => void remove()}
              >
                {t(deleting ? 'Deleting image…' : 'Confirm image deletion')}
              </button>
            </>
          ) : (
            <>
              {p.restore && (
                <button className="primary action-button" onClick={p.restore}>
                  {t('Make again with these settings')}
                </button>
              )}
              <button
                type="button"
                className="icon-button action-button"
                aria-label={t('Delete image')}
                title={t('Delete image')}
                onClick={() => setConfirm(true)}
              >
                <Icon name="delete" size="20" />
              </button>
            </>
          )}
        </div>
      )}
    </Panel>
  );
}
