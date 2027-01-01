import type { SongCover } from '../../domain/song-cover';
import { useDesktop } from '../../hooks/useDesktop';
import { Artwork, type CoverStage } from '../../ui';
import { cx } from '../../ui/lib/cx';
import styles from './full-player.module.css';

const mountedBelow = { desktop: 360, phone: 240 };

type HeroCoverProps = {
	cover: SongCover;
	stage: CoverStage;
};

export function HeroCover({ cover, stage: { sharpEdge, mount, ready } }: HeroCoverProps) {
	const desktop = useDesktop();
	const mounted = sharpEdge !== null && mount !== null && sharpEdge < mountedBelow[desktop ? 'desktop' : 'phone'];
	return (
		<div className={cx(styles.hero, mounted && styles.mount)} style={{ background: mounted ? mount : undefined }}>
			{ready ? (
				<div className={styles.sheet} style={{ maxWidth: sharpEdge ?? undefined }}>
					<Artwork {...cover} size="fill" />
				</div>
			) : null}
		</div>
	);
}
