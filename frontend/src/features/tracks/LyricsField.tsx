import { readLyricsFile } from '../../domain/lyrics-file';
import { useTranslation } from '../../i18n/useTranslation';
import { FileButton, TextArea } from '../../ui';
import styles from './song-form.module.css';

type LyricsFieldProps = {
	value: string;
	onValueChange: (value: string) => void;
};

export function LyricsField({ value, onValueChange }: LyricsFieldProps) {
	const { t } = useTranslation();
	const read = async (file: File | undefined) => {
		if (file) onValueChange(await readLyricsFile(file));
	};
	return (
		<div className={styles.lyrics}>
			<TextArea label={t('lyrics_title')} rows={9} spellCheck={false} value={value} onValueChange={onValueChange} />
			<div className={styles.lyricsFile}>
				<FileButton size="small" variant="ghost" accept=".lrc,.txt,text/plain" label={t('lyrics_choose_file')} onFiles={([file]) => void read(file)} />
			</div>
		</div>
	);
}
