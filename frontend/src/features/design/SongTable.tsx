import { useState } from 'react';
import { formatDuration } from '../../components/player/format';
import {
	Artwork,
	Cell,
	Checkbox,
	HeaderCell,
	IconButton,
	Menu,
	PlayingMark,
	Table,
	TableHead,
	TableRow,
	TitleCell,
	VirtualRows,
	type SortDirection
} from '../../ui';
import { useTranslation } from '../../i18n/useTranslation';
import { AddToPlaylistGlyph, AddToQueueGlyph, DeleteGlyph, EditGlyph, MoreGlyph, PlayNextGlyph } from '../../ui/icon/glyphs';
import type { SampleSong } from './sample-songs';

const columns = {
	compact: 'minmax(0, 1fr) auto',
	regular: '28px minmax(0, 5fr) minmax(0, 3fr) 56px 36px',
	wide: '28px 40px minmax(0, 5fr) minmax(0, 4fr) 64px 36px'
};

function toggled(selection: ReadonlySet<string>, id: string): ReadonlySet<string> {
	const next = new Set(selection);
	if (!next.delete(id)) next.add(id);
	return next;
}

export function SongTable({ songs }: { songs: readonly SampleSong[] }) {
	const { t } = useTranslation();
	const [currentId, setCurrentId] = useState(songs[1]?.id);
	const [direction, setDirection] = useState<SortDirection>('asc');
	const [selection, setSelection] = useState<ReadonlySet<string>>(new Set());
	const actions = [
		[
			{ label: t('queue_add_play_next'), icon: PlayNextGlyph, onSelect: () => undefined },
			{ label: t('queue_add_to_end'), icon: AddToQueueGlyph, onSelect: () => undefined },
			{ label: t('track_action_add_to_playlist'), icon: AddToPlaylistGlyph, onSelect: () => undefined }
		],
		[
			{ label: t('track_edit'), icon: EditGlyph, onSelect: () => undefined },
			{ label: t('track_delete'), icon: DeleteGlyph, danger: true, onSelect: () => undefined }
		]
	];

	return (
		<Table label={t('songs_title')} columns={columns} rowCount={songs.length}>
			<TableHead>
				<HeaderCell from="regular" label={t('action_select')} />
				<HeaderCell from="wide" align="end">
					#
				</HeaderCell>
				<HeaderCell sort={{ direction, onSort: () => setDirection(direction === 'asc' ? 'desc' : 'asc') }}>{t('track_field_title')}</HeaderCell>
				<HeaderCell from="regular">{t('track_field_album')}</HeaderCell>
				<HeaderCell from="regular" align="end">
					{t('song_duration')}
				</HeaderCell>
				<HeaderCell label={t('track_actions_more')} />
			</TableHead>
			<VirtualRows
				items={songs}
				itemKey={(song) => song.id}
				renderRow={(song, index) => (
					<TableRow index={index} current={song.id === currentId} selected={selection.has(song.id)}>
						<Cell from="regular" controls>
							<Checkbox label={song.title} checked={selection.has(song.id)} onCheckedChange={() => setSelection(toggled(selection, song.id))} />
						</Cell>
						<Cell from="wide" align="end" numeric>
							{song.id === currentId ? <PlayingMark playing /> : index + 1}
						</Cell>
						<TitleCell
							artwork={<Artwork name={song.album} artist={song.artist} size={40} />}
							title={song.title}
							subtitle={song.artist}
							onSelect={() => setCurrentId(song.id)}
						/>
						<Cell from="regular">{song.album}</Cell>
						<Cell from="regular" align="end" numeric>
							{formatDuration(song.durationMs)}
						</Cell>
						<Cell controls align="end">
							<Menu trigger={<IconButton size="small" label={t('track_actions_more')} icon={MoreGlyph} />} groups={actions} />
						</Cell>
					</TableRow>
				)}
			/>
		</Table>
	);
}
