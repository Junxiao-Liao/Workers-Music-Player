const sharedByEveryPage = [
	'src/(?:api|chunk-recovery|domain/(?!artist-names|byte-size|error-key|lyrics-file|moment|password|role-label|song-details|username)|hooks/(?!useDebouncedValue)|i18n/(?!en|zh)|stores|styles)',
	'src/ui/(?:artwork/(?!tone)|avatar|button/(?!FileButton)|feedback|icon/(?!player-glyphs)|lib|menu/Menu\\.|menu/menu-entry|table/PlayingMark|theme|toast/toast\\.|UiProvider)',
	'src/components/(?:PageSection|QueryState)',
	'lucide-react/dist/esm/(?!icons/)'
];

export const sharedChunks = [{ name: 'shared', test: new RegExp(sharedByEveryPage.join('|')) }];
