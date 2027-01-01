import { useRef, type PointerEvent } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import styles from './alpha-index.module.css';

type AlphaIndexProps = {
	letters: readonly string[];
	onSelect: (letter: string) => void;
};

function letterAt({ currentTarget, clientY }: PointerEvent<HTMLElement>): string | null {
	const { left, width } = currentTarget.getBoundingClientRect();
	const element = document.elementFromPoint(left + width / 2, clientY);
	return element instanceof HTMLElement ? (element.dataset.letter ?? null) : null;
}

export function AlphaIndex({ letters, onSelect }: AlphaIndexProps) {
	const { t } = useTranslation();
	const dragged = useRef<string | null>(null);
	if (letters.length < 2) return null;

	const drag = (event: PointerEvent<HTMLElement>) => {
		if (event.pointerType === 'mouse' || event.buttons === 0) return;
		const letter = letterAt(event);
		if (!letter || letter === dragged.current) return;
		dragged.current = letter;
		onSelect(letter);
	};
	const release = () => {
		dragged.current = null;
	};

	return (
		<nav aria-label={t('alpha_index_label')} data-letter-index className={styles.index}>
			<div className={styles.letters} onPointerDown={drag} onPointerMove={drag} onPointerUp={release} onPointerCancel={release}>
				{letters.map((letter) => (
					<button key={letter} type="button" data-letter={letter} className={styles.letter} onClick={() => onSelect(letter)}>
						{letter}
					</button>
				))}
			</div>
		</nav>
	);
}
