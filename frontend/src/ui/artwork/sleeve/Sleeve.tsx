import { memo } from 'react';
import { cx } from '../../lib/cx';
import { sleeveDesign, type SleeveCut } from './choose-design';
import type { Edge } from './sleeve-design';
import styles from './sleeve.module.css';

const cqw = (value: number): string => `${Number(value.toFixed(2))}cqw`;

const edgeStyle = (edge: Edge) => ('top' in edge ? { top: cqw(edge.top) } : { bottom: cqw(edge.bottom) });

type SleeveProps = {
	title: string;
	artist?: string | null | undefined;
	cut: SleeveCut;
	className?: string | undefined;
};

export const Sleeve = memo(function Sleeve({ title, artist = null, cut, className }: SleeveProps) {
	const { paper, planes, title: block, byline } = sleeveDesign({ title, artist }, cut);
	return (
		<span aria-hidden data-sleeve={title} className={cx(styles.sleeve, className)} style={{ background: paper }}>
			{planes.map(({ left, top, width, height, fill }) => (
				<span
					key={`${left} ${top}`}
					className={styles.plane}
					style={{ left: cqw(left), top: cqw(top), width: cqw(width), height: cqw(height), background: fill }}
				/>
			))}
			<span
				className={styles.title}
				style={{
					left: cqw(block.left),
					...edgeStyle(block.edge),
					color: block.ink,
					fontSize: cqw(block.size),
					fontWeight: block.weight,
					lineHeight: block.leading
				}}
			>
				{block.lines.map(({ text, ghost }, index) => (
					<span key={index} data-print={text} className={cx(styles.line, ghost && styles.ghost)} />
				))}
			</span>
			{byline ? (
				<span
					data-print={byline.text}
					className={styles.byline}
					style={{ left: cqw(byline.left), width: cqw(byline.width), ...edgeStyle(byline.edge), color: byline.ink }}
				/>
			) : null}
		</span>
	);
});
