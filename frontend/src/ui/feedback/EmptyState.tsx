import type { ReactNode } from 'react';
import { Icon, type IconGlyph } from '../icon/Icon';
import { BlankSleeves } from './BlankSleeves';
import styles from './feedback.module.css';

type EmptyStateProps = {
	message: string;
	action?: ReactNode;
};

type PageStateProps = EmptyStateProps & {
	mark?: IconGlyph | 'sleeves';
	level?: 1 | 2;
	alert?: boolean;
};

export function EmptyState({ message, action }: EmptyStateProps) {
	return (
		<div className={styles.empty}>
			<p className={styles.message}>{message}</p>
			{action}
		</div>
	);
}

export function PageState({ message, action, mark = 'sleeves', level = 2, alert = false }: PageStateProps) {
	const Heading = level === 1 ? 'h1' : 'h2';
	return (
		<div className={styles.pageState} role={alert ? 'alert' : undefined}>
			{mark === 'sleeves' ? <BlankSleeves /> : <Icon glyph={mark} size={64} />}
			<Heading className={styles.headline}>{message}</Heading>
			{action}
		</div>
	);
}
