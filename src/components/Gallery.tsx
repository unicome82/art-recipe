import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import FavoriteButton from './FavoriteButton';
import Icon from './Icon';
import { useGalleryImage } from '../utils/imageGallery';
import { imageName } from '../utils/imageName';
import type { GallerySection, GalleryTile } from '../types';
interface Props {
  largeThumbnails: boolean;
  groups: GallerySection[];
  bookmarks: string[];
  selectedId?: string;
  emptyMessage: string;
  upload?: () => void;
  select: (tile: GalleryTile) => void;
  toggleBookmark: (id: string) => void;
}
function Thumbnail({ id }: { id: string }) {
  const { url } = useGalleryImage(id, 'thumbnail');
  return url ? <img className="tile-image" src={url} alt="" decoding="async" /> : null;
}
// Column count follows the grid's CSS: a fixed --grid-columns on mobile, else as many
// --grid-column-width columns as fit, matching the old CSS multi-column behavior.
function useColumnCount(ref: RefObject<HTMLDivElement | null>, large: boolean) {
  const [count, setCount] = useState(1);
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) return;
    const measure = () => {
      const style = getComputedStyle(grid);
      const fixed = parseInt(style.getPropertyValue('--grid-columns'), 10);
      const width = parseFloat(style.getPropertyValue('--grid-column-width')) || 1;
      const gap = parseFloat(style.columnGap) || 0;
      setCount(
        fixed > 0 ? fixed : Math.max(1, Math.floor((grid.clientWidth + gap) / (width + gap))),
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    measure();
    return () => observer.disconnect();
  }, [ref, large]);
  return count;
}

// Deals tiles in order into the shortest column, so the sort order reads left to right.
function MasonryGrid({
  tiles,
  large,
  render,
  firstTile,
}: {
  tiles: GalleryTile[];
  large: boolean;
  render: (tile: GalleryTile) => ReactNode;
  firstTile?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const count = useColumnCount(ref, large);
  const columns: GalleryTile[][] = Array.from({ length: count }, () => []);
  const heights = new Array<number>(count).fill(0);
  if (firstTile) heights[0] = 5 / 4;
  for (const tile of tiles) {
    const shortest = heights.indexOf(Math.min(...heights));
    columns[shortest].push(tile);
    heights[shortest] += tile.height / tile.width;
  }
  return (
    <div ref={ref} className={'image-grid' + (large ? ' large' : '')}>
      {columns.map((column, index) => (
        <div className="image-column" key={index}>
          {index === 0 && firstTile}
          {column.map(render)}
        </div>
      ))}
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
            firstTile={
              group.id === 'all' &&
              p.upload && (
                <button
                  type="button"
                  className="tile tile-upload"
                  aria-label={t('Upload images')}
                  title={t('Upload images')}
                  onClick={p.upload}
                >
                  <Icon name="add" size="36" className="w200" />
                </button>
              )
            }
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
                    <img
                      className="tile-image"
                      src={tile.thumb}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <Thumbnail id={tile.id} />
                  ))}
                <button
                  className="tile-main"
                  aria-label={t('View {{name}}', { name: imageName(tile) })}
                  aria-pressed={p.selectedId === tile.id}
                  onClick={() => p.select(tile)}
                >
                  <span className="tile-caption" aria-hidden="true">
                    <span className="tile-title">{imageName(tile)}</span>
                    {tile.group && (
                      <span className="tags">
                        <span>#{tile.group}</span>
                      </span>
                    )}
                    {tile.deleting && <span>{t('Deletion incomplete')}</span>}
                  </span>
                </button>
                <FavoriteButton
                  className={'tile-bookmark ' + (p.bookmarks.includes(tile.id) ? 'bookmarked' : '')}
                  active={p.bookmarks.includes(tile.id)}
                  label={t(
                    p.bookmarks.includes(tile.id)
                      ? 'Remove {{name}} from favorites'
                      : 'Add {{name}} to favorites',
                    { name: imageName(tile) },
                  )}
                  toggle={() => p.toggleBookmark(tile.id)}
                />
              </article>
            )}
          />
        </section>
      ))}
      {!total && (!p.upload || p.emptyMessage !== 'No images') && (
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
