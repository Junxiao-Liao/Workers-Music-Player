import { useEffect } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import type { TrackDto } from '../../api/client';
import { artworkName } from '../../domain/artwork-name';
import { ArtistLinks } from '../../features/songs/ArtistLinks';
import { SongMenu } from '../../features/songs/SongMenu';
import { useDesktop } from '../../hooks/useDesktop';
import { usePlayerStore } from '../../stores/player/player-store';
import { usePlayerUiStore, type PlayerStage } from '../../stores/ui/player-ui';
import { Artwork, Button, IconButton, type IconGlyph } from '../../ui';
import { ChevronDownGlyph, LyricsGlyph, QueueGlyph } from '../../ui/icon/glyphs';
import styles from './full-player.module.css';
import { LyricsView } from './LyricsView';
import { currentItemOf, isPlayingOf } from './playback';
import { QueueView } from './QueueView';
import { SeekBar } from './SeekBar';
import { TransportControls } from './TransportControls';
import { useScreenWake } from './useScreenWake';
import { VolumeControl } from './VolumeControl';

function Stage({ song, stage }: { song: TrackDto; stage: PlayerStage }) {
	return (
		<div className={styles.stage} data-stage={stage}>
			<div className={styles.cover}>
				<Artwork src={song.coverUrl} name={artworkName(song)} size="fill" />
			</div>
			{stage === 'cover' ? null : (
				<div className={styles.pane}>{stage === 'lyrics' ? <LyricsView key={song.id} song={song} /> : <QueueView />}</div>
			)}
		</div>
	);
}

function StageButton({ label, icon, pressed, onClick }: { label: string; icon: IconGlyph; pressed: boolean; onClick: () => void }) {
	const desktop = useDesktop();
	return desktop ? (
		<IconButton label={label} icon={icon} pressed={pressed} onClick={onClick} />
	) : (
		<Button variant="ghost" aria-pressed={pressed} onClick={onClick}>
			{label}
		</Button>
	);
}

function StageButtons({ song, stage }: { song: TrackDto; stage: PlayerStage }) {
	const { t } = useTranslation();
	const setStage = usePlayerUiStore((state) => state.setStage);
	const toggle = (target: PlayerStage) => () => setStage(stage === target ? 'cover' : target);
	return (
		<>
			{song.lyricsStatus === 'none' ? null : (
				<StageButton label={t('player_view_lyrics')} icon={LyricsGlyph} pressed={stage === 'lyrics'} onClick={toggle('lyrics')} />
			)}
			<StageButton label={t('player_view_queue')} icon={QueueGlyph} pressed={stage === 'queue'} onClick={toggle('queue')} />
		</>
	);
}

function Identity({ song, compact = false }: { song: TrackDto; compact?: boolean }) {
	return (
		<div className={styles.identity} data-compact={compact || undefined}>
			{compact ? (
				<span className={styles.thumbnail}>
					<Artwork src={song.coverUrl} name={artworkName(song)} size="fill" />
				</span>
			) : null}
			<div className={styles.names}>
				<Drawer.Title className={styles.title}>{song.title}</Drawer.Title>
				<div className={styles.artists}>
					<ArtistLinks artists={song.artists} />
				</div>
			</div>
			<SongMenu song={song} />
		</div>
	);
}

function Deck({ itemId, song, stage, identified }: { itemId: string; song: TrackDto; stage: PlayerStage; identified: boolean }) {
	const desktop = useDesktop();
	return (
		<div className={styles.deck}>
			{identified ? <Identity song={song} /> : null}
			<div className={styles.seek}>
				<SeekBar key={itemId} large />
			</div>
			<div className={styles.transport}>
				<TransportControls size="large" />
			</div>
			<div className={styles.side}>
				<StageButtons song={song} stage={stage} />
				{desktop ? <VolumeControl /> : null}
			</div>
		</div>
	);
}

function useCloseOnNavigate(close: () => void) {
	const { pathname } = useLocation();
	useEffect(close, [close, pathname]);
}

const stageFor = (song: TrackDto | undefined, stage: PlayerStage): PlayerStage => (stage === 'lyrics' && song?.lyricsStatus === 'none' ? 'cover' : stage);

const closePlayer = () => usePlayerUiStore.getState().setFullPlayerOpen(false);

export function FullPlayer() {
	const { t } = useTranslation();
	const open = usePlayerUiStore((state) => state.fullPlayerOpen);
	const setOpen = usePlayerUiStore((state) => state.setFullPlayerOpen);
	const chosenStage = usePlayerUiStore((state) => state.stage);
	const item = usePlayerStore(currentItemOf);
	const stage = stageFor(item?.track, chosenStage);
	const empty = item === null;
	const playing = usePlayerStore(isPlayingOf);
	const compact = !useDesktop() && stage === 'lyrics';
	useScreenWake(open && playing && stage === 'lyrics');
	useCloseOnNavigate(closePlayer);
	useEffect(() => {
		if (empty) closePlayer();
	}, [empty]);
	return (
		<Drawer.Root open={open && !empty} onOpenChange={(next) => setOpen(next)}>
			<Drawer.Portal>
				<Drawer.Viewport className={styles.viewport}>
					<Drawer.Popup data-player data-stage={stage} className={styles.popup} initialFocus={(openedBy) => openedBy !== 'touch'}>
						{item ? (
							<>
								<div className={styles.header}>
									<Drawer.Close render={<IconButton label={t('player_close')} icon={ChevronDownGlyph} />} />
									{compact ? <Identity song={item.track} compact /> : null}
								</div>
								<Stage song={item.track} stage={stage} />
								<Deck itemId={item.id} song={item.track} stage={stage} identified={!compact} />
							</>
						) : null}
					</Drawer.Popup>
				</Drawer.Viewport>
			</Drawer.Portal>
		</Drawer.Root>
	);
}
