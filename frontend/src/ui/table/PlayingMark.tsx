import styles from './playing-mark.module.css';

export function PlayingMark({ playing }: { playing: boolean }) {
	return (
		<span aria-hidden className={styles.mark} data-playing={playing || undefined}>
			<span />
			<span />
			<span />
			<span />
		</span>
	);
}
