export type IconName =
  | 'add'
  | 'remove'
  | 'grid_view'
  | 'image'
  | 'view_agenda'
  | 'favorite'
  | 'lock'
  | 'lock_open'
  | 'star'
  | 'language'
  | 'person'
  | 'bookmark'
  | 'bookmark_add'
  | 'content_copy'
  | 'close'
  | 'cloud_upload'
  | 'download'
  | 'auto_awesome'
  | 'filter_list'
  | 'refresh'
  | 'search'
  | 'check'
  | 'fullscreen'
  | 'fullscreen_exit'
  | 'collections_bookmark'
  | 'save'
  | 'settings'
  | 'edit'
  | 'delete'
  | 'more_horiz'
  | 'expand_less'
  | 'expand_more'
  | 'help'
  | 'link'
  | 'block'
  | 'check_circle'
  | 'content_paste'
  | 'visibility'
  | 'visibility_off'
  | 'mail'
  | 'menu_book'
  | 'error'
  | 'arrow_back'
  | 'chevron_left'
  | 'chevron_right'
  | 'explore';
export type IconSize = `${12 | 14 | 16 | 18 | 20 | 22 | 24 | 28 | 32 | 36}`;
interface Props {
  name: IconName;
  size?: IconSize;
  className?: string;
}
/** Size is an HTML attribute; weight and fill are CSS classes, with no inline dimensions. */
export default function Icon({ name, size = '20', className = '' }: Props) {
  return (
    <span
      {...{ size }}
      className={`material-symbol ${className}`.trim()}
      data-icon={name}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}
