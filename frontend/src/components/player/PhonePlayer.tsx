import { Tabs } from '@base-ui/react/tabs';
import { songCover } from '../../domain/song-cover';
import { ClosePlayer } from './ClosePlayer';
import styles from './full-player.module.css';
import { HeroCover } from './HeroCover';
import { LyricsView } from './LyricsView';
import { PlayerSongMenu } from './PlayerSongMenu';
import { hasLyrics } from './player-stage';
import type { PlayerViewProps } from './player-view';
import { SeekBar } from './SeekBar';
import { SongIdentity } from './SongIdentity';
import { StageTabs } from './StageTabs';
import { TransportControls } from './TransportControls';

export function PhonePlayer({ item, stage, onStage, coverStage }: PlayerViewProps) {
	const song = item.track;
	return (
		<Tabs.Root value={stage} onValueChange={onStage} className={styles.phone}>
			<div className={styles.header}>
				<ClosePlayer />
				<StageTabs withLyrics={hasLyrics(song)} />
				<PlayerSongMenu song={song} />
			</div>
			<Tabs.Panel value="lyrics" tabIndex={-1} className={styles.stage}>
				<LyricsView key={song.id} song={song} />
			</Tabs.Panel>
			<Tabs.Panel value="cover" tabIndex={-1} className={styles.stage}>
				<HeroCover cover={songCover(song)} stage={coverStage} />
			</Tabs.Panel>
			<div className={styles.deck}>
				<SongIdentity song={song} look="headline" />
				<SeekBar key={item.id} countsDown timesBelow />
				<TransportControls size="large" />
			</div>
		</Tabs.Root>
	);
}
