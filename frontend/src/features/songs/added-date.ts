const dateLocales: Record<string, string> = { en: 'en-GB', zh: 'zh-CN' };
const dayMs = 86_400_000;

const startOfDay = (date: Date): number => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

const capitalized = (text: string): string => text.charAt(0).toLocaleUpperCase() + text.slice(1);

export function addedDate(iso: string, language: string): string {
	const date = new Date(iso);
	const today = new Date();
	const locale = dateLocales[language] ?? language;
	const daysAgo = Math.round((startOfDay(today) - startOfDay(date)) / dayMs);
	if (daysAgo === 0 || daysAgo === 1) return capitalized(new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-daysAgo, 'day'));
	return new Intl.DateTimeFormat(locale, {
		day: 'numeric',
		month: 'short',
		...(date.getFullYear() === today.getFullYear() ? {} : { year: 'numeric' })
	}).format(date);
}
