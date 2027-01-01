import styles from './blank-sleeves.module.css';

export function BlankSleeves() {
	return (
		<span aria-hidden className={styles.sleeves}>
			<span className={styles.banded} />
			<span className={styles.labelled} />
			<span className={styles.spined} />
		</span>
	);
}
