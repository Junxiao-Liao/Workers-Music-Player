import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { TrackDto } from '../../api/client';
import { BackButton } from '../../components/navigation/BackButton';
import { DetailSkeleton } from '../../components/DetailSkeleton';
import { isMissing, NotFoundState } from '../../components/NotFoundState';
import { QueryState } from '../../components/QueryState';
import { songDetailsOf } from '../../domain/song-details';
import { useTrackQuery } from '../../queries/tracks';
import { errorKeyOf } from '../../domain/error-key';
import { useSaveSongMutation } from '../../queries/trackMutations';
import page from '../../styles/page.module.css';
import { phoneQuery, useMediaQuery } from '../../ui';
import { useDeleteSong } from '../songs/useDeleteSong';
import { SongFacts } from './SongFacts';
import { SongForm } from './SongForm';
import { SongHeader } from './SongHeader';
import { SongLyrics } from './SongLyrics';

function EditSong({ song, onClose }: { song: TrackDto; onClose: () => void }) {
	const { t } = useTranslation();
	const save = useSaveSongMutation();
	return (
		<SongForm
			details={songDetailsOf(song)}
			coverUrl={song.coverUrl}
			pending={save.isPending}
			error={save.isError ? t(errorKeyOf(save.error, 'edit_track_error_generic')) : null}
			onSave={(details, cover) => save.mutate({ song, details, cover }, { onSuccess: onClose })}
			onClose={onClose}
		/>
	);
}

export function TrackDetailPage() {
	const navigate = useNavigate();
	const { t } = useTranslation();
	const { trackId = '' } = useParams();
	const query = useTrackQuery(trackId);
	const remove = useDeleteSong();
	const phone = useMediaQuery(phoneQuery);
	const [editing, setEditing] = useState(false);

	return (
		<div className={page.page}>
			{isMissing(query) ? null : <BackButton fallback="/library" label={t('track_back_to_library')} />}
			<QueryState
				{...query}
				loading={<DetailSkeleton artwork={phone ? 112 : 176} />}
				missing={<NotFoundState message={t('song_not_found')} to="/library" label={t('songs_title')} />}
				onRetry={() => void query.refetch()}
			>
				{(song) => (
					<>
						<SongHeader song={song} onEdit={() => setEditing(true)} onDelete={() => remove(song, () => void navigate('/library'))} />
						<SongFacts song={song} />
						<SongLyrics source={song.lyricsLrc} />
						{editing ? <EditSong song={song} onClose={() => setEditing(false)} /> : null}
					</>
				)}
			</QueryState>
		</div>
	);
}
