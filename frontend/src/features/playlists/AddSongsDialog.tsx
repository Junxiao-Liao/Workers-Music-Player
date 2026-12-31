import { useMemo, useState, type UIEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { artworkName } from '../../domain/artwork-name';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useAddSongsToPlaylistMutation } from '../../queries/playlist-songs';
import { useTracksInfiniteQuery } from '../../queries/tracks';
import { Artwork, Button, Checkbox, Dialog, EmptyState, ErrorLine, List, ListRow, SearchField, SkeletonRows } from '../../ui';
import { artistNames } from '../songs/song-text';
import styles from './playlist.module.css';

type AddSongsDialogProps = {
	playlist: { id: string; name: string };
	present: ReadonlySet<string>;
	onClose: () => void;
};

const loadAheadPx = 400;

const toggled = (chosen: ReadonlySet<string>, id: string): ReadonlySet<string> => new Set(chosen.has(id) ? [...chosen].filter((entry) => entry !== id) : [...chosen, id]);

export function AddSongsDialog({ playlist, present, onClose }: AddSongsDialogProps) {
	const { t } = useTranslation();
	const [filter, setFilter] = useState('');
	const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
	const q = useDebouncedValue(filter.trim());
	const query = useTracksInfiniteQuery({ q, sort: 'title:asc', limit: 50 });
	const songs = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);
	const add = useAddSongsToPlaylistMutation();
	const submit = () => {
		if (chosen.size > 0 && !add.isPending) add.mutate({ target: playlist, songIds: [...chosen] }, { onSuccess: onClose });
	};
	const loadNearEnd = ({ currentTarget }: UIEvent<HTMLDivElement>) => {
		const remaining = currentTarget.scrollHeight - currentTarget.scrollTop - currentTarget.clientHeight;
		if (remaining < loadAheadPx && query.hasNextPage && !query.isFetching) void query.fetchNextPage();
	};

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
			title={t('playlist_add_songs')}
			onSubmit={submit}
			footer={
				<Button type="submit" variant="primary" disabled={chosen.size === 0} pending={add.isPending}>
					{chosen.size === 0 ? t('playlist_add_songs') : t('upload_review_start', { count: chosen.size })}
				</Button>
			}
		>
			<SearchField label={t('songs_filter')} value={filter} onValueChange={setFilter} />
			{add.isError ? <ErrorLine message={t('edit_track_error_generic')} /> : null}
			<div className={styles.choices} onScroll={loadNearEnd}>
				{query.isPending ? <SkeletonRows count={6} /> : null}
				{query.isError ? <ErrorLine message={t('state_error')} onRetry={() => void query.refetch()} /> : null}
				{query.isSuccess && songs.length === 0 ? <EmptyState message={t(q ? 'ui_no_matches' : 'songs_empty')} /> : null}
				{songs.length > 0 ? (
					<List label={t('songs_title')}>
						{songs.map((song) => {
							const included = present.has(song.id);
							const choose = () => setChosen((current) => toggled(current, song.id));
							return (
								<ListRow
									key={song.id}
									start={<Artwork src={song.coverUrl} name={artworkName(song)} size={36} />}
									title={song.title}
									subtitle={artistNames(song)}
									end={<Checkbox label={song.title} checked={included || chosen.has(song.id)} disabled={included} onCheckedChange={choose} />}
									{...(included ? {} : { onSelect: choose })}
								/>
							);
						})}
					</List>
				) : null}
			</div>
		</Dialog>
	);
}
