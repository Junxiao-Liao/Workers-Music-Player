import { useTranslation } from '../../i18n/useTranslation';
import { usePlayerStore } from '../../stores/player/player-store';
import { IconButton, Slider } from '../../ui';
import { MutedGlyph, VolumeGlyph } from '../../ui/icon/glyphs';
import styles from './player.module.css';

const percent = (volume: number) => `${Math.round(volume * 100)}%`;

export function VolumeControl() {
	const { t } = useTranslation();
	const volume = usePlayerStore((state) => state.volume);
	const muted = usePlayerStore((state) => state.muted);
	const setVolume = usePlayerStore((state) => state.setVolume);
	const toggleMute = usePlayerStore((state) => state.toggleMute);
	const audible = muted ? 0 : volume;
	const toggle = () => (volume === 0 ? setVolume(1) : toggleMute());
	return (
		<div className={styles.volume}>
			<IconButton label={t(audible === 0 ? 'player_unmute' : 'player_mute')} icon={audible === 0 ? MutedGlyph : VolumeGlyph} onClick={toggle} />
			<Slider label={t('player_volume')} value={audible} max={1} step={0.05} valueText={percent} onValueChange={setVolume} />
		</div>
	);
}
