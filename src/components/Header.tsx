import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { mobileQuery, useMediaQuery } from '../utils/useMediaQuery';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';
import AccountMenu from './AccountMenu';
import LanguageMenu from './LanguageMenu';
import Logo from './Logo';
interface Props {
  signIn: () => void;
  account?: ComponentProps<typeof AccountMenu>;
  home: () => void;
  query: string;
  search: (value: string) => void;
  showBookmarks: boolean;
  showPrompts: boolean;
  toggleBookmarks: () => void;
  togglePrompts: () => void;
  hidden: boolean;
}
export default function Header(p: Props) {
  const { t } = useTranslation();
  const mobile = useMediaQuery(mobileQuery);
  const [searchOpen, setSearchOpen] = useState(false);
  const [favoritePulse, setFavoritePulse] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const searchArea = useRef<HTMLLabelElement>(null);
  // A mobile search with a keyword stays open; clearing it in the field closes it again.
  const closeSearch = () => {
    setSearchOpen(false);
    if (p.query) searchInput.current?.blur();
    else searchTrigger.current?.focus();
  };
  useEffect(() => {
    if (mobile && searchOpen) searchInput.current?.focus();
  }, [mobile, searchOpen]);
  useEffect(() => {
    if (!mobile || !searchOpen) return;
    function outside(event: PointerEvent) {
      if (!searchArea.current?.contains(event.target as Node)) setSearchOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [mobile, searchOpen]);
  return (
    <header className={'header' + (p.hidden ? ' header-hidden' : '')}>
      <a
        className="brand"
        href="./"
        aria-label={t('Art Recipe home')}
        onClick={(event) => {
          event.preventDefault();
          p.home();
        }}
      >
        <Logo />
        {!mobile && 'ART RECIPE'}
      </a>
      {mobile && (
        <button
          ref={searchTrigger}
          className="icon-button mobile-search-trigger"
          aria-label={t('Search gallery')}
          aria-expanded={searchOpen}
          onClick={() => setSearchOpen(true)}
        >
          <Icon name="search" size="20" />
        </button>
      )}
      {(!mobile || searchOpen || p.query) && (
        <label
          ref={searchArea}
          onKeyDown={(event) => {
            if (mobile && event.key === 'Escape') {
              event.preventDefault();
              closeSearch();
            }
          }}
          className={'header-search' + (mobile ? ' mobile-search-overlay' : '')}
        >
          <Icon name="search" size="16" />
          <input
            ref={searchInput}
            type="search"
            aria-label={t('Search gallery')}
            placeholder={t('Search')}
            value={p.query}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => p.search(e.target.value)}
          />
          {p.query && (
            <button
              className="icon-button close-button"
              aria-label={t('Clear search')}
              onClick={() => {
                p.search('');
                searchInput.current?.focus();
              }}
            >
              <Icon name="close" size="14" />
            </button>
          )}
        </label>
      )}
      <div className="header-actions">
        <button
          className={
            'icon-button saved-toggle ' +
            (p.showBookmarks ? 'active ' : '') +
            (favoritePulse ? 'favorite-pulse' : '')
          }
          aria-label={t('Show bookmarks')}
          aria-pressed={p.showBookmarks}
          onAnimationEnd={() => setFavoritePulse(false)}
          onClick={() => {
            setFavoritePulse(!p.showBookmarks);
            p.toggleBookmarks();
          }}
        >
          <Icon name="favorite" size="20" className={p.showBookmarks ? 'fill' : ''} />
        </button>
        <button
          className={'icon-button' + (p.showPrompts ? ' active' : '')}
          aria-label={t('Open saved mockups')}
          aria-pressed={p.showPrompts}
          onClick={p.togglePrompts}
        >
          <Icon name="collections_bookmark" size="20" />
        </button>
        <LanguageMenu />
        {p.account ? (
          <AccountMenu {...p.account} />
        ) : (
          <button
            className="icon-button"
            aria-label={t('Sign in')}
            title={t('Sign in')}
            onClick={p.signIn}
          >
            <Icon name="person" size="20" />
          </button>
        )}
      </div>
    </header>
  );
}
