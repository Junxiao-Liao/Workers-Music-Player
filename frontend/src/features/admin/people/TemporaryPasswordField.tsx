import { useState } from 'react';
import { useTranslation } from '../../../i18n/useTranslation';
import { IconButton, showToast, TextField } from '../../../ui';
import { CheckGlyph, CopyGlyph } from '../../../ui/icon/glyphs';

type TemporaryPasswordFieldProps = {
	value: string;
	onValueChange: (value: string) => void;
	error: string | null;
};

export function TemporaryPasswordField({ value, onValueChange, error }: TemporaryPasswordFieldProps) {
	const { t } = useTranslation();
	const [copied, setCopied] = useState<string | null>(null);
	const current = copied !== null && copied === value;
	const copy = () =>
		navigator.clipboard.writeText(value).then(
			() => setCopied(value),
			() => showToast(t('admin_copy_failed'), { tone: 'error' })
		);
	return (
		<TextField
			label={t('admin_temporary_password')}
			value={value}
			onValueChange={onValueChange}
			error={error}
			autoComplete="off"
			autoCapitalize="none"
			autoCorrect="off"
			spellCheck={false}
			end={<IconButton size="small" label={t(current ? 'admin_copied' : 'admin_copy')} icon={current ? CheckGlyph : CopyGlyph} disabled={!value} onClick={() => void copy()} />}
		/>
	);
}
