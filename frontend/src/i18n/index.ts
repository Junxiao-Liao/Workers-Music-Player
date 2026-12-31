import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadCatalog } from './catalogs';
import { detectInitialLanguage, persistLanguage, type Language } from './language';

const initialLanguage = detectInitialLanguage();
document.documentElement.lang = initialLanguage;

let wantedLanguage = initialLanguage;

export const i18nReady = loadCatalog(initialLanguage).then((translation) =>
	i18n.use(initReactI18next).init({
		resources: { [initialLanguage]: { translation } },
		lng: initialLanguage,
		fallbackLng: false,
		interpolation: {
			escapeValue: false
		},
		returnNull: false
	})
);

i18n.on('languageChanged', (language) => {
	if (language === 'en' || language === 'zh') persistLanguage(language);
});

export async function setLanguage(language: Language) {
	wantedLanguage = language;
	if (!i18n.hasResourceBundle(language, 'translation')) {
		i18n.addResourceBundle(language, 'translation', await loadCatalog(language));
	}
	if (wantedLanguage === language) await i18n.changeLanguage(language);
}

export default i18n;
