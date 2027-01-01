export type SampleSong = {
	id: string;
	title: string;
	artist: string;
	album: string;
	durationMs: number;
};

const catalogue: readonly (readonly [title: string, artist: string, album: string, durationMs: number])[] = [
	['Blue in Green', 'Miles Davis', 'Kind of Blue', 337000],
	['Teardrop', 'Massive Attack', 'Mezzanine', 330000],
	['富士山下', '陈奕迅', "What's Going On…?", 259000],
	['Spiegel im Spiegel', 'Arvo Pärt', 'Alina', 631000],
	['Midnight City', 'M83', "Hurry Up, We're Dreaming", 243000],
	['Só Danço Samba', 'Stan Getz & João Gilberto', 'Getz/Gilberto', 214000],
	['夜に駆ける', 'YOASOBI', 'THE BOOK', 261000],
	['An Ending (Ascent)', 'Brian Eno', 'Apollo: Atmospheres and Soundtracks', 266000],
	['Dreams', 'Fleetwood Mac', 'Rumours', 257000],
	['Aja', 'Steely Dan', 'Aja', 478000]
];

export const longCollection: readonly SampleSong[] = Array.from({ length: 2000 }, (_, index) => {
	const [title, artist, album, durationMs] = catalogue[index % catalogue.length] as (typeof catalogue)[number];
	return { id: `song-${index}`, title, artist, album, durationMs };
});

export const shortCollection = longCollection.slice(0, catalogue.length);
