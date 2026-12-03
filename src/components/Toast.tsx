import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import Icon, { type IconName } from './Icon';
import { toastPlacement } from '../utils/toastAnchor';

// A short notice placed beside the control that was just pressed.
export default function Toast({
  message,
  icon = 'check',
  centered = false,
}: {
  message: string;
  icon?: IconName | null;
  // In the middle of the screen instead of beside the pressed control.
  centered?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [style, setStyle] = useState<CSSProperties>({ visibility: 'hidden' });
  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (box) setStyle(toastPlacement(box.width, box.height, centered));
  }, [message, centered]);
  return (
    <div ref={ref} className="toast" role="status" style={style}>
      {icon && <Icon name={icon} size="16" />}
      <span className="toast-message">{message}</span>
    </div>
  );
}
