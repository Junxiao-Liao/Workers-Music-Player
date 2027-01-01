import type { ReactNode } from 'react';
import { cx } from '../../ui/lib/cx';
import styles from './records.module.css';

type RecordRowProps = {
	start?: ReactNode;
	title: string;
	tags?: readonly string[];
	facts: readonly (string | null)[];
	end?: ReactNode;
	endOnHover?: boolean;
	onSelect?: () => void;
};

const isShown = (fact: string | null) => fact !== null && fact !== '';

function Facts({ facts }: Pick<RecordRowProps, 'facts'>) {
	const first = facts.findIndex(isShown);
	return (
		<span className={styles.facts}>
			{facts.map((fact, index) => (
				<span key={index} className={styles.fact}>
					{isShown(fact) && index > first ? <span className={styles.separator}> · </span> : null}
					{fact}
				</span>
			))}
		</span>
	);
}

export function RecordRow({ start, title, tags = [], facts, end, endOnHover = false, onSelect }: RecordRowProps) {
	return (
		<li className={cx(styles.row, onSelect && styles.interactive)}>
			{start}
			<div className={styles.text}>
				<div className={styles.heading}>
					{onSelect ? (
						<button type="button" className={styles.title} onClick={onSelect}>
							{title}
						</button>
					) : (
						<span className={styles.title}>{title}</span>
					)}
					{tags.map((tag) => (
						<span key={tag} className={styles.tag}>
							{tag}
						</span>
					))}
				</div>
				<Facts facts={facts} />
			</div>
			{end ? <div className={cx(styles.end, endOnHover && styles.onHover)}>{end}</div> : null}
		</li>
	);
}
