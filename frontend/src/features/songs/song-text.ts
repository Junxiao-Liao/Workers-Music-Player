import type { TrackDto } from '../../api/client';

export function artistNames({ artists }: Pick<TrackDto, 'artists'>): string {
	return artists.map((artist) => artist.name).join(', ');
}

const dateLocales: Record<string, string> = { en: 'en-GB', zh: 'zh-CN' };

export function addedDate(iso: string, language: string): string {
	const date = new Date(iso);
	const thisYear = date.getFullYear() === new Date().getFullYear();
	return new Intl.DateTimeFormat(dateLocales[language] ?? language, {
		day: 'numeric',
		month: 'short',
		...(thisYear ? {} : { year: 'numeric' })
	}).format(date);
}
