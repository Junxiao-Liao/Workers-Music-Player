import type { HomeDto } from '../../api/client';
import { ResumeLead } from './ResumeLead';
import { ResumeRow } from './ResumeRow';
import styles from './resume.module.css';

export type ResumeEntry = HomeDto['continueListening'][number];

export function ContinueListening({ entries }: { entries: readonly ResumeEntry[] }) {
	const [lead, ...others] = entries;
	if (!lead) return null;
	return (
		<div className={styles.resume}>
			<ResumeLead {...lead} />
			{others.length > 0 ? (
				<ul className={styles.others}>
					{others.map((entry) => (
						<li key={entry.track.id}>
							<ResumeRow {...entry} />
						</li>
					))}
				</ul>
			) : null}
		</div>
	);
}
