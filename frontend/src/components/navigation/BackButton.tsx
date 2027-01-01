import { useNavigate } from 'react-router';
import { useTranslation } from '../../i18n/useTranslation';
import { Button } from '../../ui';
import { BackGlyph } from '../../ui/icon/glyphs';
import styles from './back-button.module.css';
import { hasPreviousPage } from './history';

export function BackButton({ fallback, label }: { fallback: string; label?: string }) {
	const { t } = useTranslation();
	const navigate = useNavigate();

	return (
		<div className={styles.back}>
			<Button
				variant="ghost"
				icon={BackGlyph}
				onClick={() => {
					if (hasPreviousPage()) navigate(-1);
					else navigate(fallback, { replace: true });
				}}
			>
				{label ?? t('action_back')}
			</Button>
		</div>
	);
}
