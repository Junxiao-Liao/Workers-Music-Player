import { useState } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import { IconButton, phoneQuery, SearchField, useMediaQuery } from '../../ui';
import { BackGlyph, SearchGlyph } from '../../ui/icon/glyphs';
import styles from './header-search.module.css';

type HeaderSearchProps = {
	label: string;
	value: string;
	onValueChange: (value: string) => void;
};

type SearchPhase = 'resting' | 'restored' | 'opened' | 'closed';

const focusNow = (button: HTMLButtonElement | null) => button?.focus();

export function HeaderSearch({ label, value, onValueChange }: HeaderSearchProps) {
	const { t } = useTranslation();
	const phone = useMediaQuery(phoneQuery);
	const [phase, setPhase] = useState<SearchPhase>(value ? 'restored' : 'resting');
	const close = () => {
		setPhase('closed');
		onValueChange('');
	};

	if (phone && (phase === 'resting' || phase === 'closed')) {
		return <IconButton ref={phase === 'closed' ? focusNow : undefined} label={label} icon={SearchGlyph} onClick={() => setPhase('opened')} />;
	}

	return (
		<div data-search-open className={styles.search}>
			{phone ? <IconButton label={t('ui_close')} icon={BackGlyph} onClick={close} /> : null}
			<div className={styles.field}>
				<SearchField label={label} value={value} onValueChange={onValueChange} autoFocus={phase === 'opened'} />
			</div>
		</div>
	);
}
