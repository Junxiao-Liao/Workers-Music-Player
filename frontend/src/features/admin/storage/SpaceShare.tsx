import { formatBytes } from '../../../domain/byte-size';
import { Numeric } from '../../../ui';
import { withVars } from '../../../ui/lib/css-vars';
import styles from './storage.module.css';

export function SpaceShare({ bytes, of }: { bytes: number; of: number }) {
	return (
		<span className={styles.share}>
			<Numeric>{formatBytes(bytes)}</Numeric>
			{bytes > 0 ? <span className={styles.shareTrack} style={withVars({ '--share': Math.min(1, bytes / of) })} /> : null}
		</span>
	);
}
