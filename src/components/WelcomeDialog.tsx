import { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Icon, { type IconName } from './Icon';
import welcomeArt from '../assets/login-art.webp';

const features: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'explore',
    title: 'Browse the gallery',
    text: 'See the styles and prompts others made.',
  },
  {
    icon: 'auto_awesome',
    title: 'Make a prompt',
    text: 'Pick options to build a style prompt.',
  },
  {
    icon: 'collections_bookmark',
    title: 'Save and organize',
    text: 'Keep your prompts and images together.',
  },
];

// Greets an account the first time it joins, with what it can do next.
export default function WelcomeDialog({ close }: { close: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="save-style-dialog welcome-dialog"
      aria-labelledby={`${id}-title`}
      onClose={close}
    >
      <header className="panel-heading">
        <h2 id={`${id}-title`}>{t('Welcome to Art Recipe')}</h2>
        <button
          className="icon-button close-button"
          aria-label={t('Close')}
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" size="24" className="w200" />
        </button>
      </header>
      <img className="welcome-art" src={welcomeArt} alt="" />
      <ul className="welcome-features">
        {features.map((feature) => (
          <li key={feature.icon}>
            <Icon name={feature.icon} size="24" />
            <div>
              <strong>{t(feature.title)}</strong>
              <p>{t(feature.text)}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="save-style-actions">
        <button className="primary" type="button" onClick={() => dialog.current?.close()}>
          {t('Get started')}
        </button>
      </div>
    </dialog>
  );
}
