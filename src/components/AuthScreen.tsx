import type { ReactNode } from 'react';
import Icon, { type IconName } from './Icon';
import LanguageMenu from './LanguageMenu';
import Logo from './Logo';

interface Props {
  back?: { label: string; onClick: () => void; disabled?: boolean; arrow?: boolean };
  // What this screen is for; the brand sits small above it.
  title: string;
  description?: ReactNode;
  // A result screen (mail sent, done, not allowed) leads with an icon.
  status?: { icon: IconName; error?: boolean };
  children?: ReactNode;
}

// The frame shared by every sign-in, sign-up, reset and invite screen.
export default function AuthScreen({ back, title, description, status, children }: Props) {
  return (
    <main className="auth-page">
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
        <section className="auth-card" aria-labelledby="auth-title">
          <header className="auth-heading">
            <p className="auth-brand">
              <Logo />
              Art Recipe
            </p>
            {status && (
              <span className={'auth-status' + (status.error ? ' error' : '')}>
                <Icon name={status.icon} size="28" />
              </span>
            )}
            <h1 id="auth-title">{title}</h1>
            {description && <p>{description}</p>}
          </header>
          {children}
        </section>
      </div>
    </main>
  );
}
