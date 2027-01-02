import type { IconGlyph } from '../ui';
import { HomeGlyph, LibraryGlyph, QueueGlyph, SearchGlyph, SongGlyph } from '../ui/icon/glyphs';

export type NavItem = {
	to: string;
	labelKey: string;
	icon: IconGlyph;
	sections: readonly string[];
};

export const sideItems: readonly NavItem[] = [
	{ to: '/', labelKey: 'nav_home', icon: HomeGlyph, sections: [''] },
	{ to: '/library', labelKey: 'songs_title', icon: SongGlyph, sections: ['library', 'artists'] },
	{ to: '/libraries', labelKey: 'nav_libraries', icon: LibraryGlyph, sections: ['libraries'] },
	{ to: '/search', labelKey: 'search_title', icon: SearchGlyph, sections: ['search'] }
];

export const navItems: readonly NavItem[] = [...sideItems, { to: '/queue', labelKey: 'player_view_queue', icon: QueueGlyph, sections: ['queue'] }];

export function sectionOf(pathname: string): string {
	return pathname.split('/')[1] ?? '';
}
