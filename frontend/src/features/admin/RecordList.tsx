import type { ReactNode } from 'react';
import { List } from '../../ui';
import { withVars } from '../../ui/lib/css-vars';
import styles from './records.module.css';

export function RecordList({ label, columns, children }: { label: string; columns: string; children: ReactNode }) {
	return (
		<div className={styles.records} style={withVars({ '--record-columns': columns })}>
			<List label={label}>{children}</List>
		</div>
	);
}
