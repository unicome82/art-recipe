import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import FavoriteButton from './FavoriteButton';
import Icon from './Icon';
import { usePublicThumbnail } from '../utils/publicThumbnails';
import { useSignedThumbnail } from '../utils/signedThumbnails';
import { imageName } from '../utils/imageName';
import type { GallerySection, GalleryTile } from '../types';
interface Props {
  largeThumbnails: boolean;
  groups: GallerySection[];
  bookmarks: string[];
  selectedId?: string;
  emptyMessage: string;
  select: (tile: GalleryTile) => void;
  tagLabel?: (tile: GalleryTile) => string;
  // Signed out: no heart on thumbnails.
  toggleBookmark?: (id: string) => void;
}
// Private thumbnails are signed together, then load lazily like the public ones.
function Thumbnail({ id, storageKey }: { id: string; storageKey?: string }) {
  const { url, retry } = useSignedThumbnail(id, storageKey);
  return url ? (
    <img className="tile-image" src={url} alt="" loading="lazy" decoding="async" onError={retry} />
  ) : (
    <span className="tile-image" aria-hidden="true" />
  );
}
// Public thumbnails arrive in bundles of the tiles that mount together.
function PublicThumbnail({ id }: { id: string }) {
  const url = usePublicThumbnail(id);
  return url ? (
    <img className="tile-image" src={url} alt="" loading="lazy" decoding="async" />
  ) : (
    <span className="tile-image" aria-hidden="true" />
  );
}
// Only cells within this distance of the screen are kept in the page, so a gallery of thousands
// of images stays as light to scroll as a short one. The band moves in steps to limit renders.
const overscan = 1200;
const bandStep = 400;

function visibleBand(grid: HTMLElement) {
  const top = -grid.getBoundingClientRect().top;
  return {
    top: Math.floor((top - overscan) / bandStep) * bandStep,
    bottom: Math.ceil((top + window.innerHeight + overscan) / bandStep) * bandStep,
  };
}

// Keep each tile under the same React parent when the available columns change.
function MasonryGrid({
  tiles,
  large,
  keep,
  render,
}: {
  tiles: GalleryTile[];
  large: boolean;
  // A tile that stays in the page wherever it is (the selected one).
  keep?: string;
  render: (tile: GalleryTile) => ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({ count: 1, width: 0, gap: 0 });
  const [band, setBand] = useState(() => ({ top: -overscan, bottom: 2 * overscan }));
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) return;
    const measure = () => {
      const style = getComputedStyle(grid);
      const fixed = Number(style.getPropertyValue('--grid-columns'));
      const minimum = parseFloat(style.getPropertyValue('--grid-column-width'));
      const gap = parseFloat(style.columnGap);
      const count = fixed || Math.max(1, Math.floor((grid.clientWidth + gap) / (minimum + gap)));
      const width = (grid.clientWidth - gap * (count - 1)) / count;
      setLayout((previous) =>
        previous.count === count && previous.width === width && previous.gap === gap
          ? previous
          : { count, width, gap },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [large]);

  const { count, width, gap } = layout;
  // Scrolling the page or the desktop gallery panel, and layout changes above the grid,
  // move the band; capture catches the scroll of whichever element scrolls.
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const next = visibleBand(grid);
      setBand((previous) =>
        previous.top === next.top && previous.bottom === next.bottom ? previous : next,
      );
    };
    const update = () => {
      frame ||= requestAnimationFrame(measure);
    };
    measure();
    document.addEventListener('scroll', update, { capture: true, passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('scroll', update, { capture: true });
      window.removeEventListener('resize', update);
    };
  }, [tiles, count, width]);
  const heights = new Array<number>(count).fill(0);
  const cells = tiles.map((tile) => {
    const column = heights.indexOf(Math.min(...heights));
    const top = heights[column];
    const height = width * (tile.height / tile.width);
    heights[column] += height + gap;
    // Before the first measurement every cell would sit at the top, so none are drawn yet.
    if (!width || ((top > band.bottom || top + height < band.top) && tile.id !== keep)) return null;
    return (
      <div
        className="image-cell"
        key={tile.id}
        style={{ top, left: column * (width + gap), width }}
      >
        {render(tile)}
      </div>
    );
  });
  return (
    <div
      ref={ref}
      className={'image-grid' + (large ? ' large' : '')}
      style={{ height: Math.max(0, ...heights) }}
    >
      {cells}
    </div>
  );
}

// Opening or closing the detail panel narrows or widens the grid, which reflows the columns and
// can clamp the scroll position. Keep the selected tile at the same place on screen instead.
function useScrollAnchor(firstSection: RefObject<HTMLElement | null>, selectedId?: string) {
  const anchor = useRef<{ id: string; top: number; until: number } | null>(null);
  const previous = useRef(selectedId);
  const tileTop = (id: string) =>
    firstSection.current?.parentElement
      ?.querySelector(`[data-tile-id="${CSS.escape(id)}"]`)
      ?.getBoundingClientRect().top;
  // Measured while rendering, before the new layout is committed.
  if (previous.current !== selectedId) {
    const id = selectedId ?? previous.current;
    const top = id ? tileTop(id) : undefined;
    if (id && top !== undefined) anchor.current = { id, top, until: performance.now() + 1000 };
    previous.current = selectedId;
  }
  useLayoutEffect(() => {
    const root = firstSection.current?.parentElement;
    if (!root) return;
    const gallery = root.closest('main.gallery');
    const scroller = gallery && getComputedStyle(gallery).overflowY === 'auto' ? gallery : null;
    const restore = () => {
      const current = anchor.current;
      if (!current || performance.now() > current.until) return;
      const top = tileTop(current.id);
      if (top === undefined || Math.abs(top - current.top) < 1) return;
      const target = scroller ?? document.scrollingElement;
      target?.scrollTo({ top: target.scrollTop + top - current.top, behavior: 'instant' });
    };
    const observer = new ResizeObserver(restore);
    root.querySelectorAll('.gallery-section').forEach((section) => observer.observe(section));
    observer.observe(root);
    restore();
    return () => observer.disconnect();
  });
}

export default function Gallery(p: Props) {
  const { t } = useTranslation();
  const total = p.groups.reduce((sum, group) => sum + group.tiles.length, 0);
  const firstSection = useRef<HTMLElement>(null);
  useScrollAnchor(firstSection, p.selectedId);
  return (
    <>
      {p.groups.map((group, index) => (
        <section
          className="gallery-section"
          key={group.id}
          ref={index === 0 ? firstSection : undefined}
        >
          <MasonryGrid
            tiles={group.tiles}
            large={p.largeThumbnails}
            keep={p.selectedId}
            render={(tile) => (
              <article
                className={'tile ' + (p.selectedId === tile.id ? 'selected' : '')}
                key={tile.id}
                data-tile-id={tile.id}
                style={{
                  backgroundColor: tile.color,
                  aspectRatio: `${tile.width} / ${tile.height}`,
                }}
              >
                {!tile.deleting &&
                  (tile.thumb ? (
                    <PublicThumbnail id={tile.id} />
                  ) : (
                    <Thumbnail id={tile.id} storageKey={tile.thumbKey} />
                  ))}
                <button
                  className="tile-main"
                  aria-label={t('View {{name}}', { name: imageName(tile) })}
                  aria-pressed={p.selectedId === tile.id}
                  onClick={() => p.select(tile)}
                />
                {/* One layer over the image: marks and heart on top, caption at the bottom.
                    Clicks pass through it to the tile except on the heart. */}
                <div className="tile-overlay">
                  <div className="tile-top">
                    {/* The lock, then the admin's hidden mark. */}
                    {(tile.visibility === 'private' || tile.hidden) && (
                      <span className="tile-marks">
                        {tile.visibility === 'private' && !tile.hidden && (
                          <span
                            role="img"
                            aria-label={t(tile.thumbKey ? 'Private' : 'Private (only me)')}
                          >
                            <Icon name="lock" size="20" className="fill" />
                          </span>
                        )}
                        {tile.hidden && (
                          <span
                            role="img"
                            aria-label={t(
                              tile.hidden === 'admin' ? 'Hidden by admin' : 'Hidden while stopped',
                            )}
                          >
                            <Icon name="visibility_off" size="20" />
                          </span>
                        )}
                      </span>
                    )}
                    {p.toggleBookmark && (
                      <FavoriteButton
                        className={
                          'tile-bookmark ' + (p.bookmarks.includes(tile.id) ? 'bookmarked' : '')
                        }
                        active={p.bookmarks.includes(tile.id)}
                        label={t(
                          p.bookmarks.includes(tile.id)
                            ? 'Remove {{name}} from favorites'
                            : 'Add {{name}} to favorites',
                          { name: imageName(tile) },
                        )}
                        toggle={() => p.toggleBookmark?.(tile.id)}
                      />
                    )}
                  </div>
                  <div className="tile-caption" aria-hidden="true">
                    <span className="tile-title">{imageName(tile)}</span>
                    {tile.group && (
                      <span className="tags">
                        <span>#{p.tagLabel?.(tile) ?? tile.group}</span>
                      </span>
                    )}
                    {tile.deleting && <span>{t('Deletion incomplete')}</span>}
                  </div>
                </div>
              </article>
            )}
          />
        </section>
      ))}
      {!total && (
        <div className="empty-state" role="status">
          <h2>{t(p.emptyMessage)}</h2>
          <p>
            {t(
              p.emptyMessage === 'No results'
                ? 'Try another keyword or explore a different style.'
                : p.emptyMessage === 'No bookmarks'
                  ? 'Tap the heart on an image to collect your favorites here.'
                  : 'Your saved images will appear here.',
            )}
          </p>
        </div>
      )}
    </>
  );
}
