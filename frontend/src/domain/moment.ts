const locales: Record<string, string> = { en: 'en-GB', zh: 'zh-CN' };
const dayMs = 86_400_000;

export const formatMoment = (iso: string, language: string): string =>
	new Intl.DateTimeFormat(locales[language] ?? language, {
		day: 'numeric',
		month: 'short',
		hour: '2-digit',
		minute: '2-digit',
		hourCycle: 'h23'
	}).format(new Date(iso));

export const daysUntil = (iso: string): number => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / dayMs));
