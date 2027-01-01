import { useTranslation } from '../../i18n/useTranslation';
import { ButtonLink, PageState } from '../../ui';
import { SearchGlyph, WarningGlyph } from '../../ui/icon/glyphs';

export function AppErrorPage() {
	const { t } = useTranslation();
	return (
		<PageState
			level={1}
			mark={WarningGlyph}
			message={t('state_error')}
			action={
				<ButtonLink to="/" variant="primary" reloadDocument>
					{t('nav_home')}
				</ButtonLink>
			}
		/>
	);
}

export function AppErrorScreen() {
	return (
		<main>
			<AppErrorPage />
		</main>
	);
}

export function NotFoundPage() {
	const { t } = useTranslation();
	return <PageState level={1} mark={SearchGlyph} message={t('not_found_title')} action={<ButtonLink to="/" variant="primary">{t('nav_home')}</ButtonLink>} />;
}
