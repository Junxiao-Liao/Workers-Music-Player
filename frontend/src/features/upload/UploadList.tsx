import { useEffect, useRef } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import { UploadRow } from './UploadRow';
import { isFailed, isUnderway, type Upload } from './upload.type';
import styles from './upload-strip.module.css';

type UploadListProps = {
	id: string;
	uploads: readonly Upload[];
	onRemove: (id: string) => void;
};

const failedFirst = (uploads: readonly Upload[]) => [...uploads.filter(isFailed), ...uploads.filter((upload) => !isFailed(upload))];

const firstWorthSeeing = (uploads: readonly Upload[]) => (uploads.some(isFailed) ? 0 : Math.max(0, uploads.findIndex(isUnderway)));

export function UploadList({ id, uploads, onRemove }: UploadListProps) {
	const { t } = useTranslation();
	const list = useRef<HTMLUListElement>(null);
	const opening = useRef(firstWorthSeeing(uploads));

	useEffect(() => {
		const row = list.current?.children[opening.current];
		if (opening.current > 0 && list.current && row instanceof HTMLElement) list.current.scrollTop = row.offsetTop;
	}, []);

	return (
		<ul ref={list} id={id} tabIndex={-1} aria-label={t('action_add_music')} className={styles.list}>
			{failedFirst(uploads).map((upload) => (
				<UploadRow key={upload.id} upload={upload} onRemove={onRemove} />
			))}
		</ul>
	);
}
