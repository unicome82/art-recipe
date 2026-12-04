import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMediaQuery } from '../utils/useMediaQuery';
import Icon from './Icon';

const loginArt = Object.values(
  import.meta.glob<string>('../assets/login-art-*.webp', {
    eager: true,
    import: 'default',
    query: '?url&no-inline',
  }),
);

const rotationDelay = 7000;

export default function AuthArtwork() {
  const { t } = useTranslation();
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [index, setIndex] = useState(() => Math.floor(Math.random() * loginArt.length));
  const [playing, setPlaying] = useState<boolean>();
  const rotating = playing ?? !reducedMotion;
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && !drag.current) {
        setIndex((current) => (current + 1) % loginArt.length);
      }
    }, rotationDelay);
    return () => window.clearInterval(timer);
  }, [index, rotating]);

  function move(offset: number) {
    setIndex((current) => (current + offset + loginArt.length) % loginArt.length);
  }

  return (
    <div className="auth-art" role="group" aria-label={t('Login backgrounds')}>
      <div
        className="surface"
        aria-hidden="true"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerUp={(event) => {
          const start = drag.current;
          if (start?.id !== event.pointerId) return;
          drag.current = null;
          const x = event.clientX - start.x;
          const y = event.clientY - start.y;
          if (Math.abs(x) >= 48 && Math.abs(x) > Math.abs(y)) move(x < 0 ? 1 : -1);
        }}
        onLostPointerCapture={(event) => {
          if (drag.current?.id === event.pointerId) drag.current = null;
        }}
      >
        <div
          key={index}
          className="slide"
          style={{ backgroundImage: `url("${loginArt[index]}")` }}
        />
      </div>
      <div className="controls">
        <button
          className="icon-button"
          type="button"
          aria-label={t('Previous background')}
          onClick={() => move(-1)}
        >
          <Icon name="arrow_back" />
        </button>
        <button
          className="icon-button"
          type="button"
          aria-label={t(rotating ? 'Pause background rotation' : 'Play background rotation')}
          onClick={() => setPlaying(!rotating)}
        >
          <Icon name={rotating ? 'pause' : 'play_arrow'} />
        </button>
        <button
          className="icon-button"
          type="button"
          aria-label={t('Next background')}
          onClick={() => move(1)}
        >
          <Icon name="arrow_forward" />
        </button>
      </div>
    </div>
  );
}
