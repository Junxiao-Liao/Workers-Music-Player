import { Drawer } from '@base-ui/react/drawer';
import type { TrackDto } from '../../api/client';
import { ArtistLinks } from '../../features/songs/ArtistLinks';
import styles from './full-player.module.css';
import { PlayerSongMenu } from './PlayerSongMenu';

type SongIdentityProps = {
	song: TrackDto;
	look: 'headline' | 'caption' | 'compact';
	withAlbum?: boolean;
	withMenu?: boolean;
};

const titleLengths = [
	{ length: 'short', upTo: 16 },
	{ length: 'medium', upTo: 34 },
	{ length: 'long', upTo: Number.POSITIVE_INFINITY }
] as const;

const wideCharacter = /[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/;

function titleLength(title: string): string | undefined {
	const width = Array.from(title).reduce((total, character) => total + (wideCharacter.test(character) ? 2 : 1), 0);
	return titleLengths.find(({ upTo }) => width <= upTo)?.length;
}

export function SongIdentity({ song, look, withAlbum = false, withMenu = false }: SongIdentityProps) {
	return (
		<div className={styles.identity} data-look={look} data-length={titleLength(song.title)}>
			<div className={styles.names}>
				<Drawer.Title className={styles.title}>{song.title}</Drawer.Title>
				<div className={styles.artists}>
					<ArtistLinks artists={song.artists} />
				</div>
				{withAlbum && song.album ? <div className={styles.album}>{song.album}</div> : null}
			</div>
			{withMenu ? <PlayerSongMenu song={song} /> : null}
		</div>
	);
}
