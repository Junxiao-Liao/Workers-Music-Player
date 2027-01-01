import { songCover } from '../../domain/song-cover';
import { Artwork } from '../../ui';
import { ClosePlayer } from './ClosePlayer';
import styles from './full-player.module.css';
import { HeroCover } from './HeroCover';
import { LyricsView } from './LyricsView';
import { PlayerSongMenu } from './PlayerSongMenu';
import type { PlayerViewProps } from './player-view';
import { QueueView } from './QueueView';
import { SeekBar } from './SeekBar';
import { SongIdentity } from './SongIdentity';
import { StageButtons } from './StageButtons';
import { PlaybackButtons, RepeatButton, ShuffleButton } from './TransportControls';

export function PhonePlayer({ item, stage, coverStage }: PlayerViewProps) {
	const song = item.track;
	const cover = songCover(song);
	const onCover = stage === 'cover';
	return (
		<>
			<div className={styles.header}>
				<ClosePlayer />
				{onCover ? null : (
					<>
						<Artwork {...cover} size={48} />
						<SongIdentity song={song} look="compact" />
					</>
				)}
				<PlayerSongMenu song={song} />
			</div>
			<div className={styles.stage}>
				{stage === 'cover' ? <HeroCover cover={cover} stage={coverStage} /> : null}
				{stage === 'lyrics' ? <LyricsView key={song.id} song={song} /> : null}
				{stage === 'queue' ? <QueueView look="stage" /> : null}
			</div>
			<div className={styles.deck}>
				{onCover ? <SongIdentity song={song} look="headline" /> : null}
				<SeekBar key={item.id} countsDown timesBelow={onCover} />
				<PlaybackButtons size="large" />
				<div className={styles.options}>
					<ShuffleButton />
					<StageButtons song={song} stage={stage} pressedMark="none" />
					<RepeatButton />
				</div>
			</div>
		</>
	);
}
