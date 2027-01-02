import type { LibraryDto, TrackDto } from '../../api/client';
import { CollectionHeader } from '../../components/navigation/CollectionHeader';
import { canShareLibrary } from '../../domain/permissions';
import { useSession } from '../../hooks/useSession';
import { useTranslation } from '../../i18n/useTranslation';
import { Artwork, Button } from '../../ui';
import { PlayGlyph, ShuffleGlyph } from '../../ui/icon/glyphs';
import { usePlayAll } from '../songs/useSongPlayback';
import { AddMusicButton } from '../upload/AddMusicButton';
import { LibraryFacts } from './LibraryFacts';
import { ShareLibrary } from './ShareLibrary';

type LibraryDetailHeaderProps = {
	library: LibraryDto;
	songs: readonly TrackDto[];
	empty: boolean;
};

export function LibraryDetailHeader({ library, songs, empty }: LibraryDetailHeaderProps) {
	const { t } = useTranslation();
	const { play, shuffle } = usePlayAll(songs);
	const shareable = canShareLibrary(useSession(), library.id);
	return (
		<CollectionHeader
			cover={<Artwork name={library.name} size="fill" />}
			title={library.name}
			facts={<LibraryFacts library={library} />}
			actions={
				<>
					{empty ? null : (
						<>
							<Button variant="primary" icon={PlayGlyph} disabled={songs.length === 0} onClick={play}>
								{t('player_play')}
							</Button>
							<Button icon={ShuffleGlyph} disabled={songs.length === 0} onClick={shuffle}>
								{t('player_shuffle')}
							</Button>
						</>
					)}
					<AddMusicButton look={empty ? 'primary' : 'tool'} libraryId={library.id} />
					{shareable ? <ShareLibrary libraryId={library.id} libraryName={library.name} /> : null}
				</>
			}
		/>
	);
}
