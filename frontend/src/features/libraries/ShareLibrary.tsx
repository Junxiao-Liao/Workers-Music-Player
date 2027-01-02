import { useState } from 'react';
import { chunk } from '../../chunk-recovery';
import { useTranslation } from '../../i18n/useTranslation';
import { Deferred, IconButton, showToast } from '../../ui';
import { SharePersonGlyph } from '../../ui/icon/glyphs';

const loadShareDialog = chunk(() => import('../sharing/ShareDialog').then((module) => module.ShareDialog));

type SharePhase = 'unopened' | 'open' | 'closed';

export function ShareLibrary({ libraryId, libraryName }: { libraryId: string; libraryName: string }) {
	const { t } = useTranslation();
	const [phase, setPhase] = useState<SharePhase>('unopened');
	return (
		<>
			<IconButton label={t('share_action')} icon={SharePersonGlyph} onClick={() => setPhase('open')} />
			{phase === 'unopened' ? null : (
				<Deferred
					load={loadShareDialog}
					props={{ libraryId, libraryName, open: phase === 'open', onOpenChange: (open: boolean) => setPhase(open ? 'open' : 'closed') }}
					onFailed={() => {
						setPhase('unopened');
						showToast(t('state_error'), { tone: 'error' });
					}}
				/>
			)}
		</>
	);
}
