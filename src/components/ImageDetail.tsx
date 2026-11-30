import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import FavoriteButton from './FavoriteButton';
import { imageName } from '../utils/imageName';
import { imageStyle } from '../utils/imageStyle';
import Panel from './Panel';
import SelectedOptions, { type SelectedOptionsProps } from './promptbuilder/SelectedOptions';
import type { GalleryTile } from '../types';
interface Props {
  image: GalleryTile;
  bookmarked: boolean;
  stylePrompt: string;
  promptOptions: Omit<SelectedOptionsProps, 'remove'> | null;
  restore?: () => void;
  remove: () => Promise<boolean>;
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
  const [confirm, setConfirm] = useState(image.deleting);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  async function remove() {
    if (deleting) return;
    setDeleting(true);
    if (!(await p.remove())) {
      setDeleteError(true);
      setDeleting(false);
    }
  }
  return (
    <Panel className="detail" label={t('Image detail')} close={p.close}>
      <div className="panel-heading sticky-heading">
        <div className="detail-name">
          <h2 className="detail-title">{imageName(image)}</h2>
          <button
            className="detail-name-copy"
            aria-label={t('Copy image name')}
            onClick={() => p.copy(imageName(image))}
          >
            <Icon name="content_copy" size="16" />
          </button>
        </div>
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
          <FavoriteButton
            active={p.bookmarked}
            label={t(
              p.bookmarked ? 'Remove {{name}} from favorites' : 'Add {{name}} to favorites',
              { name: imageName(image) },
            )}
            toggle={p.toggleBookmark}
          />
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
        <p className="detail-status">
          {t('Image dimensions and size', {
            width: image.width,
            height: image.height,
            size: new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(
              image.bytes / 1024,
            ),
          })}
        </p>
        {p.promptOptions ? (
          <>
            <SelectedOptions {...p.promptOptions} english />
            <h3>{t('Prompt')}</h3>
            <div className="prompt-box">
              <div
                className="prompt-textarea"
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
          </>
        ) : (
          <p className="detail-status">{t('No prompt linked')}</p>
        )}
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
      <div className="prompt-actions detail-actions">
        {confirm ? (
          <>
            <button
              className="secondary"
              disabled={deleting}
              onClick={() => {
                setConfirm(false);
                setDeleteError(false);
              }}
            >
              {t('Cancel')}
            </button>
            <button className="primary" disabled={deleting} onClick={() => void remove()}>
              {t(deleting ? 'Deleting image…' : 'Confirm image deletion')}
            </button>
          </>
        ) : (
          <>
            {p.restore && (
              <button className="primary" onClick={p.restore}>
                {t('Make again with these settings')}
              </button>
            )}
            <button
              type="button"
              className="icon-button"
              aria-label={t('Delete image')}
              title={t('Delete image')}
              onClick={() => setConfirm(true)}
            >
              <Icon name="delete" size="20" />
            </button>
          </>
        )}
      </div>
    </Panel>
  );
}
