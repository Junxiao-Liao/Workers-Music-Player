import type { LibraryDto } from '../../api/client';
import { formatDuration } from '../../components/player/format';
import { useTranslation } from '../../i18n/useTranslation';
import { Numeric } from '../../ui';

export function LibraryFacts({ library: { trackCount, totalDurationMs } }: { library: Pick<LibraryDto, 'trackCount' | 'totalDurationMs'> }) {
	const { t } = useTranslation();
	return (
		<>
			<span>{t('songs_count', { count: trackCount })}</span>
			{trackCount > 0 ? <Numeric>{formatDuration(totalDurationMs)}</Numeric> : null}
		</>
	);
}
