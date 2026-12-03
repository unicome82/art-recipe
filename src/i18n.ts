import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

export const languageKey = 'my-studio-language';
type Language = 'en' | 'ko';
// Each language's strings are a separate download, so a visit fetches only what it shows.
const translations = {
  en: () => import('./locales/en'),
  ko: () => import('./locales/ko'),
};
function initialLanguage(): Language {
  try {
    const saved = localStorage.getItem(languageKey);
    if (saved === 'en' || saved === 'ko') return saved;
  } catch {
    // Language switching remains available when browser storage is disabled.
  }
  return navigator.language.toLowerCase().startsWith('ko') ? 'ko' : 'en';
}
function syncLanguage(language: string) {
  document.documentElement.lang = language;
  try {
    localStorage.setItem(languageKey, language);
  } catch {
    // Keep the selected language for this visit.
  }
}
const firstLanguage = initialLanguage();
void i18n.use(initReactI18next).init({
  resources: {},
  lng: firstLanguage,
  fallbackLng: 'en',
  supportedLngs: ['en', 'ko'],
  keySeparator: false,
  nsSeparator: false,
  initAsync: false,
  interpolation: { escapeValue: false },
  // Screens drawn before a language's strings arrive update once they are added.
  react: { bindI18nStore: 'added' },
});

export async function loadLanguage(language: Language) {
  if (i18n.hasResourceBundle(language, 'translation')) return;
  const { default: translation } = await translations[language]();
  i18n.addResourceBundle(language, 'translation', translation);
}

/** Loads the shown language before the first render; English follows for the fixed English tags. */
export const languageReady = loadLanguage(firstLanguage)
  // Resolve again now that the strings exist; without them i18next falls back to English.
  .then(() => i18n.changeLanguage(firstLanguage))
  .finally(() => {
    syncLanguage(i18n.resolvedLanguage ?? 'en');
    i18n.on('languageChanged', syncLanguage);
    if (i18n.resolvedLanguage !== 'en') void loadLanguage('en');
  });

export async function changeLanguage(language: Language) {
  await loadLanguage(language);
  await i18n.changeLanguage(language);
}

export default i18n;
