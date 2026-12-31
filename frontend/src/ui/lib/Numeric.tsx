import type { PropsWithChildren } from 'react';
import styles from './numeric.module.css';

export function Numeric({ children }: PropsWithChildren) {
	return <span className={styles.numeric}>{children}</span>;
}
