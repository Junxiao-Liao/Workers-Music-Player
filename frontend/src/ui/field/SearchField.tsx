import { useTranslation } from '../../i18n/useTranslation';
import { IconButton } from '../button/IconButton';
import { CloseGlyph, SearchGlyph } from '../icon/glyphs';
import { TextField } from './TextField';

type SearchFieldProps = {
	label: string;
	value: string;
	onValueChange: (value: string) => void;
	autoFocus?: boolean;
};

export function SearchField({ label, value, onValueChange, autoFocus = false }: SearchFieldProps) {
	const { t } = useTranslation();
	return (
		<TextField
			type="search"
			label={label}
			hideLabel
			placeholder={label}
			icon={SearchGlyph}
			autoComplete="off"
			enterKeyHint="search"
			autoFocus={autoFocus}
			value={value}
			onValueChange={onValueChange}
			end={value ? <IconButton size="small" label={t('ui_clear')} icon={CloseGlyph} onClick={() => onValueChange('')} /> : null}
		/>
	);
}
