import { songCover } from '../../domain/song-cover';
import { ClosePlayer } from './ClosePlayer';
import styles from './full-player.module.css';
import { HeroCover } from './HeroCover';
import { LyricsView } from './LyricsView';
import type { PlayerViewProps } from './player-view';
import { QueueView } from './QueueView';
import { SeekBar } from './SeekBar';
import { SongIdentity } from './SongIdentity';
import { StageButtons } from './StageButtons';
import { TransportControls } from './TransportControls';
import { VolumeControl } from './VolumeControl';

function DesktopStage({ item: { track: song }, stage, coverStage }: Pick<PlayerViewProps, 'item' | 'stage' | 'coverStage'>) {
	const hero = <HeroCover cover={songCover(song)} stage={coverStage} />;
	if (stage === 'lyrics') {
		return (
			<div className={styles.split} data-stage="lyrics">
				<div className={styles.beside}>
					{hero}
					<SongIdentity song={song} look="caption" withMenu />
				</div>
				<div className={styles.pane}>
					<LyricsView key={song.id} song={song} />
				</div>
			</div>
		);
	}
	return (
		<div className={styles.split} data-stage={stage}>
			{hero}
			<div className={styles.side}>
				<SongIdentity song={song} look="headline" withAlbum withMenu />
				{stage === 'queue' ? (
					<div className={styles.pane}>
						<QueueView look="stage" />
					</div>
				) : null}
			</div>
		</div>
	);
}

export function DesktopPlayer({ item, stage, onStage, coverStage }: PlayerViewProps) {
	return (
		<>
			<div className={styles.corner}>
				<ClosePlayer />
			</div>
			<div className={styles.stage}>
				<DesktopStage item={item} stage={stage} coverStage={coverStage} />
			</div>
			<div className={styles.plate}>
				<div className={styles.controls}>
					<TransportControls size="large" />
					<SeekBar key={item.id} />
				</div>
				<div className={styles.utilities}>
					<StageButtons song={item.track} stage={stage} onStage={onStage} />
					<VolumeControl />
				</div>
			</div>
		</>
	);
}
