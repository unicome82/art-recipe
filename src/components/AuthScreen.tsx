import type { ReactNode } from 'react';
import { mobileQuery, useMediaQuery } from '../utils/useMediaQuery';
import AuthArtwork from './AuthArtwork';
import Icon, { type IconName } from './Icon';
import LanguageMenu from './LanguageMenu';
import Logo from './Logo';

interface Props {
  entryForm?: boolean;
  back?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
  };
  // What this screen is for, under the brand; sign-in has none.
  title?: string;
  description?: ReactNode;
  // A result screen (mail sent, done, not allowed) leads with an icon.
  status?: { icon: IconName; error?: boolean };
  children?: ReactNode;
}

// The frame shared by every sign-in, sign-up, reset and invite screen.
export default function AuthScreen({
  entryForm,
  back,
  title,
  description,
  status,
  children,
}: Props) {
  const mobile = useMediaQuery(mobileQuery);
  const toolbar = (
    <div className="auth-toolbar">
      {back ? (
        <button className="auth-back" type="button" disabled={back.disabled} onClick={back.onClick}>
          {back.label}
        </button>
      ) : (
        <span />
      )}
      <LanguageMenu />
    </div>
  );

  return (
    <main className={entryForm ? 'auth-page type-entry' : 'auth-page'}>
      <AuthArtwork>{mobile && toolbar}</AuthArtwork>
      <div className="auth-panel">
        {!mobile && toolbar}
        <section className="auth-card" aria-label={title ?? 'Art Recipe'}>
          <header className="auth-heading">
            <div className="brand auth-brand">
              <Logo />
              ART RECIPE
            </div>
            {status && (
              <span className={'auth-status' + (status.error ? ' error' : '')}>
                <Icon name={status.icon} size="28" />
              </span>
            )}
            {title && <h1>{title}</h1>}
            {description && <p>{description}</p>}
          </header>
          {children}
        </section>
      </div>
    </main>
  );
}
