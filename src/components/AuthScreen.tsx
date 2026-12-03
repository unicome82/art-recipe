import { useState, type CSSProperties, type ReactNode } from 'react';
import Icon, { type IconName } from './Icon';
import LanguageMenu from './LanguageMenu';
import Logo from './Logo';

const loginArt = Object.values(
  import.meta.glob<string>('../assets/login-art-*.webp', {
    eager: true,
    import: 'default',
    query: '?url&no-inline',
  }),
);

interface Props {
  randomArt?: boolean;
  // `icon` shows only the back arrow, with the label read out instead.
  back?: {
    label: string;
    onClick: () => void;
    disabled?: boolean;
    arrow?: boolean;
    icon?: boolean;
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
  randomArt,
  back,
  title,
  description,
  status,
  children,
}: Props) {
  const [art] = useState(() =>
    randomArt ? loginArt[Math.floor(Math.random() * loginArt.length)] : undefined,
  );
  const style = art ? ({ '--auth-art': `url("${art}")` } as CSSProperties) : undefined;
  return (
    <main className="auth-page" style={style}>
      <div className="auth-panel">
        <div className="auth-toolbar">
          {back ? (
            <button
              className="auth-back"
              type="button"
              disabled={back.disabled}
              onClick={back.onClick}
            >
              {back.arrow && <Icon name="arrow_back" size="16" />}
              {back.label}
            </button>
          ) : (
            <span />
          )}
          <LanguageMenu />
        </div>
        <section className="auth-card" aria-label={title ?? 'Art Recipe'}>
          <header className="auth-heading">
            {/* The same brand mark as the gallery header. */}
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
