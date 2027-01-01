import type { ReactNode } from 'react';
import type { TrackDto } from '../../api/client';
import { songCover } from '../../domain/song-cover';
import { ArtistLinks } from '../../features/songs/ArtistLinks';
import { SongMenu } from '../../features/songs/SongMenu';
import { artistNames } from '../../features/songs/song-text';
import { useDesktop } from '../../hooks/useDesktop';
import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { usePlayerUiStore } from '../../stores/ui/player-ui';
import { Artwork, Icon, IconButton } from '../../ui';
import { ExpandGlyph, LyricsGlyph, QueueGlyph } from '../../ui/icon/glyphs';
import { currentItemOf } from './playback';
import styles from './player.module.css';
import { SeekBar } from './SeekBar';
import { NextButton, PlayButton, TransportControls } from './TransportControls';
import { VolumeControl } from './VolumeControl';

function Identity({ song, artists }: { song: TrackDto; artists: ReactNode }) {
	const { t } = useTranslation();
	const desktop = useDesktop();
	const openPlayer = usePlayerUiStore((state) => state.openPlayer);
	return (
		<div className={styles.identity}>
			<span className={styles.thumbnail}>
				<Artwork {...songCover(song)} size={desktop ? 56 : 44} />
				<span className={styles.expand}>
					<Icon glyph={ExpandGlyph} size={20} />
				</span>
			</span>
			<div className={styles.names}>
				<span className={styles.songTitle}>{song.title}</span>
				<span className={styles.songArtists}>{artists}</span>
			</div>
			<button type="button" className={styles.open} aria-label={t('player_open_full')} onClick={() => openPlayer()} />
		</div>
	);
}

function PanelButtons({ song }: { song: TrackDto }) {
	const { t } = useTranslation();
	const queueOpen = usePlayerUiStore((state) => state.queueOpen);
	const setQueueOpen = usePlayerUiStore((state) => state.setQueueOpen);
	const openPlayer = usePlayerUiStore((state) => state.openPlayer);
	return (
		<>
			{song.lyricsStatus === 'none' ? null : <IconButton label={t('player_view_lyrics')} icon={LyricsGlyph} onClick={() => openPlayer('lyrics')} />}
			<IconButton label={t('player_view_queue')} icon={QueueGlyph} pressed={queueOpen} onClick={() => setQueueOpen(!queueOpen)} />
		</>
	);
}

function Progress() {
	const progress = usePlayerStore((state) => (state.durationMs > 0 ? Math.min(1, state.positionMs / state.durationMs) : 0));
	return (
		<span aria-hidden className={styles.progress}>
			<span className={styles.played} style={{ transform: `scaleX(${progress})` }} />
		</span>
	);
}

export function PlayerBar() {
	const { t } = useTranslation();
	const desktop = useDesktop();
	const item = usePlayerStore(currentItemOf);
	if (!item) return null;
	const song = item.track;
	return (
		<section aria-label={t('player_bar')} className={styles.bar}>
			{desktop ? (
				<>
					<div className={styles.start}>
						<Identity song={song} artists={<ArtistLinks artists={song.artists} />} />
						<SongMenu song={song} />
					</div>
					<div className={styles.center}>
						<TransportControls />
						<SeekBar key={item.id} />
					</div>
					<div className={styles.end}>
						<PanelButtons song={song} />
						<VolumeControl />
					</div>
				</>
			) : (
				<>
					<Progress />
					<Identity song={song} artists={artistNames(song)} />
					<PlayButton bare />
					<NextButton />
				</>
			)}
		</section>
	);
}
