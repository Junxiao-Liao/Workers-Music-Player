import { chunk, openingAfresh } from '../chunk-recovery';
import type { Language } from './language';
import type { Catalog } from './translation';

const currentPath = () => window.location.pathname + window.location.search;

const catalogs: Record<Language, () => Promise<{ default: Catalog }>> = {
	en: openingAfresh(chunk(() => import('./en.json')), currentPath),
	zh: openingAfresh(chunk(() => import('./zh.json')), currentPath)
};

export const loadCatalog = (language: Language): Promise<Catalog> => catalogs[language]().then((module) => module.default);
