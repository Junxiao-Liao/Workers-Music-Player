import { useCallback } from 'react';
import { useTranslation } from '../../i18n/useTranslation';
import { showToast } from './toast';

export function useUndoToast() {
	const { t } = useTranslation();
	return useCallback((message: string, onUndo: () => void) => showToast(message, { action: { label: t('ui_undo'), onAction: onUndo } }), [t]);
}
