import { phoneQuery, useMediaQuery } from '../../ui';

const tallRowsQuery = `${phoneQuery}, (pointer: coarse)`;

export const useRowArtSize = (): number => (useMediaQuery(tallRowsQuery) ? 48 : 40);
