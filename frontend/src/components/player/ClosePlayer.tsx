import { Drawer } from '@base-ui/react/drawer';
import { useTranslation } from '../../i18n/useTranslation';
import { IconButton } from '../../ui';
import { ChevronDownGlyph } from '../../ui/icon/glyphs';

export function ClosePlayer() {
	const { t } = useTranslation();
	return <Drawer.Close render={<IconButton label={t('player_close')} icon={ChevronDownGlyph} />} />;
}
