import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useLibraries } from '../../hooks/useLibraries';
import { useTranslation } from '../../i18n/useTranslation';
import type { Translate } from '../../i18n/translation';
import { Icon, IconButton } from '../../ui';
import { ChevronDownGlyph, CloseGlyph } from '../../ui/icon/glyphs';
import { withVars } from '../../ui/lib/css-vars';
import { summaryOf, type BatchSummary } from './batch-summary';
import { FailedActions, FinishedActions } from './StripActions';
import { labelOf } from './upload-label';
import { showStrip } from './upload-news';
import { uploadsIn, useUploadStore, type UploadScope } from './upload-store';
import type { Upload } from './upload.type';
import { clearFinished, removeUpload } from './uploads';
import { UploadArtwork } from './UploadArtwork';
import { UploadList } from './UploadList';
import styles from './upload-strip.module.css';

const headlineOf = ({ phase, total, position, failed, added }: BatchSummary, t: Translate): string => {
	if (phase === 'adding') return total === 1 ? t('upload_remaining', { count: 1 }) : t('upload_position', { position, total });
	if (phase === 'failed') return t('upload_not_added', { count: failed });
	return added > 0 ? t('upload_added', { count: added }) : t('upload_status_present');
};

const announcementOf = (summary: BatchSummary, t: Translate): string =>
	summary.phase === 'adding' ? t('upload_remaining', { count: summary.total }) : headlineOf(summary, t);

function detailOf({ phase, failed, added, present, total, lead }: BatchSummary, t: Translate): string | null {
	if (phase === 'adding' && failed > 0) return t('upload_not_added', { count: failed });
	if (phase === 'failed' && failed === 1 && lead.stage.kind === 'failed') return t(lead.stage.messageKey);
	if (phase === 'failed' && added > 0) return t('upload_added', { count: added });
	if (phase === 'done' && added > 0 && present > 0) return t('upload_already_present', { count: present });
	return phase === 'done' && total > 1 ? null : labelOf(lead).title;
}

function useTargetName(uploads: readonly Upload[], scope: UploadScope): string | null {
	const libraries = useLibraries();
	const [target, ...others] = new Set(uploads.map(({ libraryId }) => libraryId));
	if (scope !== undefined || libraries.length < 2 || others.length > 0) return null;
	return libraries.find(({ tenantId }) => tenantId === target)?.tenantName ?? null;
}

function Strip({ uploads, summary, scope }: { uploads: readonly Upload[]; summary: BatchSummary; scope: UploadScope }) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	const listId = useId();
	const toggle = useRef<HTMLButtonElement>(null);
	const { phase, fraction, sendingOnly, failed } = summary;
	const detail = detailOf(summary, t);
	const targetName = useTargetName(uploads, scope);
	const remove = useCallback((id: string) => {
		toggle.current?.focus({ preventScroll: true });
		removeUpload(id);
	}, []);
	return (
		<section aria-label={t('action_add_music')} className={styles.strip} data-phase={phase}>
			<div className={styles.head}>
				<button ref={toggle} type="button" className={styles.toggle} aria-expanded={open} aria-controls={open ? listId : undefined} onClick={() => setOpen(!open)}>
					<UploadArtwork upload={summary.lead} />
					<span className={styles.words}>
						<span className={styles.headline}>{headlineOf(summary, t)}</span>
						<span className={styles.detail}>
							{detail ? <span className={phase === 'adding' && failed > 0 ? styles.trouble : undefined}>{detail}</span> : null}
							{targetName ? <span className={styles.target}>{targetName}</span> : null}
						</span>
					</span>
					<Icon glyph={ChevronDownGlyph} size={18} className={styles.chevron} />
				</button>
				{phase === 'done' ? <FinishedActions uploads={uploads} /> : null}
				{phase === 'failed' || (open && failed > 1) ? <FailedActions summary={summary} scope={scope} /> : null}
				{phase === 'done' ? <IconButton label={t('ui_dismiss')} icon={CloseGlyph} onClick={() => clearFinished(scope)} /> : null}
			</div>
			{phase === 'adding' ? (
				<div
					role="progressbar"
					aria-label={t('action_add_music')}
					aria-valuemin={0}
					aria-valuemax={100}
					aria-valuenow={Math.floor(fraction * 100)}
					className={styles.progress}
					data-coasting={sendingOnly || undefined}
					style={withVars({ '--upload-progress': fraction })}
				/>
			) : null}
			{open ? <UploadList id={listId} uploads={uploads} onRemove={remove} /> : null}
		</section>
	);
}

export function UploadStrip({ libraryId }: { libraryId?: string }) {
	const { t } = useTranslation();
	const uploads = useUploadStore(useShallow(uploadsIn(libraryId)));
	const summary = summaryOf(uploads);
	useEffect(() => showStrip(libraryId), [libraryId]);
	return (
		<>
			<p role="status" className={styles.announcement}>
				{summary ? announcementOf(summary, t) : ''}
			</p>
			{summary ? (
				<div className={styles.place}>
					<Strip uploads={uploads} summary={summary} scope={libraryId} />
				</div>
			) : null}
		</>
	);
}
