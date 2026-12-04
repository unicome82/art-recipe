import catalog from 'virtual:prompt-catalog';
import newOptions from 'virtual:prompt-catalog-new';
import { composeNewCatalog } from './promptBuilder';

/** Options of the NEW Builder: its format, style and technique plus the shared categories. */
export const newCatalog = composeNewCatalog(catalog, newOptions);
/** Saved prompts and images of either Builder look their options up here. */
export const allCatalog = [...catalog, ...newOptions];
