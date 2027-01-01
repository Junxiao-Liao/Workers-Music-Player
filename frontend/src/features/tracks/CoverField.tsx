import { useState } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import type { CoverChange } from '../../queries/trackMutations';
import { Artwork, ErrorLine, FileButton, IconButton } from '../../ui';
import { ChooseCoverGlyph, DeleteGlyph } from '../../ui/icon/glyphs';
import { prepareCoverFile } from './cover-file';
import { useObjectUrl } from './useObjectUrl';
import styles from './song-form.module.css';

type CoverFieldProps = {
	coverUrl: string | null;
	name: string;
	artist: string | null;
	change: CoverChange;
	onChange: (change: CoverChange) => void;
};

export function CoverField({ coverUrl, name, artist, change, onChange }: CoverFieldProps) {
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
			<div className={styles.picture}>
				<Artwork src={shownUrl} name={name} artist={artist} alt={t('cover_label')} size="fill" />
				<div className={styles.coverActions}>
					<FileButton iconOnly icon={ChooseCoverGlyph} accept="image/*" label={t('cover_choose')} onFiles={([file]) => void choose(file)} />
					{shownUrl ? <IconButton variant="secondary" icon={DeleteGlyph} label={t('cover_remove')} onClick={() => onChange({ kind: 'none' })} /> : null}
				</div>
			</div>
			{failed ? <ErrorLine message={t('cover_unreadable')} /> : null}
		</div>
	);
}
