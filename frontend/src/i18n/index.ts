import { loadCatalog } from './catalogs';
import { detectInitialLanguage, persistLanguage, type Language } from './language';
import { createTranslation, type Translate, type Translation } from './translation';

const initialLanguage = detectInitialLanguage();
document.documentElement.lang = initialLanguage;

const listeners = new Set<() => void>();

let wantedLanguage = initialLanguage;
let translation = createTranslation(initialLanguage, {});

const load = async (language: Language): Promise<Translation> => createTranslation(language, await loadCatalog(language));

function show(next: Translation) {
	translation = next;
	listeners.forEach((notify) => notify());
}

export const i18nReady = load(initialLanguage).then(show);

export const currentTranslation = (): Translation => translation;

export function subscribeTranslation(notify: () => void) {
	listeners.add(notify);
	return () => void listeners.delete(notify);
}

export const translate: Translate = (key, values) => translation.t(key, values);

export async function setLanguage(language: Language) {
	wantedLanguage = language;
	if (language !== translation.language) {
		const next = await load(language);
		if (wantedLanguage !== language) return;
		show(next);
	}
	persistLanguage(language);
}
