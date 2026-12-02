import { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';

// Greets an account the first time it joins, ahead of the gallery.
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
      className="save-style-dialog password-dialog"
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
      <p role="status">
        {t('You have joined Art Recipe. Browse the gallery and make your own style prompts.')}
      </p>
      <div className="save-style-actions">
        <button className="primary" type="button" onClick={() => dialog.current?.close()}>
          {t('Get started')}
        </button>
      </div>
    </dialog>
  );
}
