import { Artwork, Icon } from '../../ui';
import { SongGlyph } from '../../ui/icon/glyphs';
import { useObjectUrl } from '../tracks/useObjectUrl';
import { labelOf } from './upload-label';
import { isUnusable, type Upload } from './upload.type';
import styles from './upload-row.module.css';

export function UploadArtwork({ upload }: { upload: Upload }) {
	const { stage, details, cover } = upload;
	const coverUrl = useObjectUrl(cover);
	const song = stage.kind === 'landed' ? stage.song : null;
	if (!song && (!details || isUnusable(upload))) {
		return (
			<span className={styles.unknown}>
				<Icon glyph={SongGlyph} size={18} />
			</span>
		);
	}
	const { title, artistNames, album } = labelOf(upload);
	return <Artwork src={song ? song.coverUrl : coverUrl} name={album || title} artist={artistNames[0]} size={40} />;
}
