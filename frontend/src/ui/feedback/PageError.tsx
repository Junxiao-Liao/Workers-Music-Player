import { useTranslation } from '../../i18n/useTranslation';
import { Button } from '../button/Button';
import { WarningGlyph } from '../icon/glyphs';
import { PageState } from './EmptyState';

export function PageError({ message, onRetry }: { message: string; onRetry?: (() => void) | undefined }) {
	const { t } = useTranslation();
	return (
		<PageState
			alert
			mark={WarningGlyph}
			message={message}
			action={
				onRetry ? (
					<Button variant="primary" onClick={onRetry}>
						{t('state_retry')}
					</Button>
				) : null
			}
		/>
	);
}
