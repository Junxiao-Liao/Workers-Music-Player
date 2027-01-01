import { useSyncExternalStore } from 'react';
import { currentTranslation, subscribeTranslation } from '.';

export const useTranslation = () => useSyncExternalStore(subscribeTranslation, currentTranslation);
