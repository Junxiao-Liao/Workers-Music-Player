import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CoverChange } from '../../queries/trackMutations';
import { Artwork, Button, ErrorLine, FileButton } from '../../ui';
import { prepareCoverFile } from './cover-file';
import { useObjectUrl } from './useObjectUrl';
import styles from './song-form.module.css';

type CoverFieldProps = {
	coverUrl: string | null;
	name: string;
	change: CoverChange;
	onChange: (change: CoverChange) => void;
};

export function CoverField({ coverUrl, name, change, onChange }: CoverFieldProps) {
	const { t } = useTranslation();
	const [failed, setFailed] = useState(false);
	const chosenUrl = useObjectUrl(change.kind === 'new' ? change.image : null);
	const shownUrl = change.kind === 'same' ? coverUrl : chosenUrl;
	const choose = async (file: File | undefined) => {
		const image = file ? await prepareCoverFile(file) : null;
		setFailed(!image);
		if (image) onChange({ kind: 'new', image });
	};
	return (
		<div className={styles.cover}>
			<Artwork src={shownUrl} name={name} alt={t('cover_label')} size="fill" />
			<div className={styles.coverActions}>
				<FileButton size="small" accept="image/*" label={t('cover_choose')} onFiles={([file]) => void choose(file)} />
				{shownUrl ? (
					<Button size="small" variant="ghost" onClick={() => onChange({ kind: 'none' })}>
						{t('cover_remove')}
					</Button>
				) : null}
			</div>
			{failed ? <ErrorLine message={t('cover_unreadable')} /> : null}
		</div>
	);
}
