import { isApiError } from '../api/client';
import { ButtonLink, PageState } from '../ui';
import { SearchGlyph } from '../ui/icon/glyphs';

export const isMissing = ({ error, data }: { error: unknown; data: unknown }): boolean =>
	data === undefined && isApiError(error) && error.status === 404;

export function NotFoundState({ message, to, label }: { message: string; to: string; label: string }) {
	return <PageState level={1} mark={SearchGlyph} message={message} action={<ButtonLink to={to} variant="primary">{label}</ButtonLink>} />;
}
