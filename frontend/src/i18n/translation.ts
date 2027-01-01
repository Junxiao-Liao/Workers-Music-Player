import type { Language } from './language';

export type Catalog = Readonly<Record<string, string>>;

type Values = Readonly<Record<string, string | number>>;

export type Translate = (key: string, values?: Values) => string;

export type Translation = { language: Language; t: Translate };

const placeholder = /{{(\w+)}}/g;

export function createTranslation(language: Language, catalog: Catalog): Translation {
	const plurals = new Intl.PluralRules(language);
	const messageFor = (key: string, count: unknown) =>
		(typeof count === 'number' ? catalog[`${key}_${plurals.select(count)}`] : undefined) ?? catalog[key] ?? key;
	return {
		language,
		t: (key, values = {}) => messageFor(key, values.count).replace(placeholder, (_, name: string) => String(values[name] ?? ''))
	};
}
