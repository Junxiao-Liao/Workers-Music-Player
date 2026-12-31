import type { IconGlyph } from '../ui';
import { HomeGlyph, PlaylistGlyph, SearchGlyph, SongGlyph } from '../ui/icon/glyphs';

export type NavItem = {
	to: string;
	labelKey: string;
	icon: IconGlyph;
	sections: readonly string[];
};

export const navItems = [
	{ to: '/', labelKey: 'nav_home', icon: HomeGlyph, sections: [''] },
	{ to: '/library', labelKey: 'songs_title', icon: SongGlyph, sections: ['library', 'artists', 'upload'] },
	{ to: '/playlists', labelKey: 'nav_playlists', icon: PlaylistGlyph, sections: ['playlists'] },
	{ to: '/search', labelKey: 'search_title', icon: SearchGlyph, sections: ['search'] }
] as const satisfies readonly NavItem[];

export function sectionOf(pathname: string): string {
	return pathname.split('/')[1] ?? '';
}

export function sectionRoot(pathname: string): string {
	return navItems.find(({ sections }) => (sections as readonly string[]).includes(sectionOf(pathname)))?.to ?? '/';
}
