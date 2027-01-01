import { useState } from 'react';
import { chunk } from '../chunk-recovery';
import { canShare } from '../domain/permissions';
import { useActiveLibrary } from '../hooks/useActiveLibrary';
import { useLibraryAccess } from '../hooks/useLibraryAccess';
import { useTranslation } from '../i18n/useTranslation';
import { Deferred, IconButton, showToast } from '../ui';
import { SharePersonGlyph } from '../ui/icon/glyphs';
import { LibraryName } from './LibraryName';
import styles from './shell.module.css';

const loadShareDialog = chunk(() => import('../features/sharing/ShareDialog').then((module) => module.ShareDialog));

type SharePhase = 'unopened' | 'open' | 'closed';

export function LibraryHeader() {
	const { t } = useTranslation();
	const { id } = useActiveLibrary();
	const access = useLibraryAccess();
	const [share, setShare] = useState<SharePhase>('unopened');
	if (!id) return <div className={styles.library} />;
	return (
		<div className={styles.library}>
			<LibraryName />
			{canShare(access) ? (
				<IconButton label={t('share_action')} icon={SharePersonGlyph} onClick={() => setShare('open')} />
			) : null}
			{share === 'unopened' ? null : (
				<Deferred
					load={loadShareDialog}
					props={{ open: share === 'open', onOpenChange: (open: boolean) => setShare(open ? 'open' : 'closed') }}
					onFailed={() => {
						setShare('unopened');
						showToast(t('state_error'), { tone: 'error' });
					}}
				/>
			)}
		</div>
	);
}
