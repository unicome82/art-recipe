import type { Option } from './utils/promptBuilder';

export type ImageVisibility = 'public' | 'private';

export interface GalleryTile {
  fileName: string;
  // Generated image URL; the placeholder color shows until it loads.
  src: string;
  // Thumbnail URL for gallery tiles.
  thumb: string;
  id: string;
  visibility?: ImageVisibility;
  // Shown to the admin only: why the image is hidden, and where a non-public image's files are.
  hidden?: 'admin' | 'suspended' | null;
  fileKey?: string;
  thumbKey?: string;
  promptId?: string | null;
  type: 'illustration' | 'photo' | 'design' | null;
  bytes: number;
  deleting: boolean;
  // Lead style or format ID and its catalog name.
  group: string;
  label: string;
  color: string;
  index: number;
  // UTC timestamp of the upload, in milliseconds.
  added: number;
  width: number;
  height: number;
  // Builder fields and options that produced the image.
  fields: Record<string, string>;
  selection: Record<string, string[]>;
  customOptions?: Option[];
}
export interface GallerySection {
  id: string;
  label: string;
  tiles: GalleryTile[];
}
