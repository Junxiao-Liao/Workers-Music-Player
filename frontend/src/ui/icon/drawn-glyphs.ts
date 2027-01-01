import { bar, dot, drawn, line, shape } from './drawn';

export const HomeGlyph = drawn(shape('M10.9 3.3a1.8 1.8 0 0 1 2.2 0l7 5.5c.6.4.9 1.1.9 1.8v8.6c0 1-.8 1.8-1.8 1.8h-4.4v-5.2c0-.7-.5-1.2-1.2-1.2h-3.2c-.7 0-1.2.5-1.2 1.2V21H4.8c-1 0-1.8-.8-1.8-1.8v-8.6c0-.7.3-1.4.9-1.8z'));
export const SongGlyph = drawn(shape('M19.3 2.7c.6-.1 1.2.3 1.2 1v11.5c0 2-1.6 3.5-3.5 3.5s-3.2-1.2-3.2-2.8c0-1.9 1.5-3.3 3.4-3.3.5 0 .9.1 1.3.2V7.3L10 9v9.2c0 2-1.6 3.5-3.5 3.5s-3.2-1.2-3.2-2.8c0-1.9 1.5-3.3 3.4-3.3.5 0 .9.1 1.3.2V6c0-.5.3-.9.8-1z'));
export const PlaylistGlyph = drawn(
	bar(3, 4, 13, 2.3, 1.15),
	bar(3, 9.3, 13, 2.3, 1.15),
	bar(3, 14.6, 7, 2.3, 1.15),
	shape('M20.2 9.2c.5-.1 1 .2 1 .8v7.7c0 1.7-1.4 3.1-3.1 3.1s-2.8-1.1-2.8-2.5c0-1.6 1.3-2.8 2.9-2.8.4 0 .7 0 1 .1v-5.3c0-.5.3-.9.8-1z')
);
export const SearchGlyph = drawn(line('M10.8 17.3a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.6 15.6 20.3 20.3', 2));
export const SharePersonGlyph = drawn(line('M9.5 11.2a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4ZM2.8 19.8c.3-3.3 3-5.6 6.7-5.6 1.5 0 2.9.4 4 1.1M18.5 13.7v6.6M15.2 17h6.6'));
export const PlayGlyph = drawn(shape('M6.5 4.3c0-1.3 1.4-2.1 2.5-1.4l11.3 7.5c1 .7 1 2.1 0 2.8L9 20.7c-1.1.7-2.5-.1-2.5-1.4z', 'translate(-.6 .2)'));
export const PauseGlyph = drawn(
	bar(5.2, 3.8, 5, 16.4, 1.3),
	bar(13.8, 3.8, 5, 16.4, 1.3)
);
export const NextGlyph = drawn(
	shape('M3.2 5.9c0-1.1 1.2-1.8 2.2-1.2l10 6.1c.9.6.9 1.9 0 2.4l-10 6.1c-1 .6-2.2-.1-2.2-1.2z'),
	bar(17.8, 4.5, 3, 15, 1.1)
);
export const PreviousGlyph = drawn(
	shape('M20.8 5.9c0-1.1-1.2-1.8-2.2-1.2l-10 6.1c-.9.6-.9 1.9 0 2.4l10 6.1c1 .6 2.2-.1 2.2-1.2z'),
	bar(3.2, 4.5, 3, 15, 1.1)
);
export const ShuffleGlyph = drawn(line('M3 7.5h2.3c1.7 0 3.2.8 4.2 2.2l3 4.3c1 1.4 2.5 2.5 4.2 2.5H21M3 16.5h2.3c1.7 0 3.2-.8 4.2-2.2M12.5 9.7c1-1.4 2.5-2.2 4.2-2.2H21M18 4.3l3.2 3.2L18 10.7M18 13.3l3.2 3.2-3.2 3.2'));
export const RepeatGlyph = drawn(line('M3.8 11.5v-1A3.5 3.5 0 0 1 7.3 7H20M17 3.8 20.2 7 17 10.2M20.2 12.5v1a3.5 3.5 0 0 1-3.5 3.5H4M7 20.2 3.8 17 7 13.8'));
export const LyricsGlyph = drawn(line('M12 3.2a3.3 3.3 0 0 1 3.3 3.3v5a3.3 3.3 0 0 1-6.6 0v-5A3.3 3.3 0 0 1 12 3.2ZM5.5 11.3a6.5 6.5 0 0 0 13 0M12 17.8v3M9 20.8h6'));
export const QueueGlyph = drawn(
	line('M3.5 6h17M3.5 12h10M3.5 18h10'),
	shape('M17 12.3c0-.6.7-1 1.2-.6l4 2.7c.5.3.5 1 0 1.3l-4 2.7c-.5.3-1.2 0-1.2-.6z')
);
export const VolumeGlyph = drawn(line('M12 5.2v13.6c0 .4-.5.6-.8.4L7 16H4.5c-.6 0-1-.4-1-1V9c0-.6.4-1 1-1H7l4.2-3.2c.3-.2.8 0 .8.4ZM15.7 9.2a4 4 0 0 1 0 5.6M18.5 6.5a7.8 7.8 0 0 1 0 11'));
export const MoreGlyph = drawn(
	dot(5.2, 12, 1.9),
	dot(12, 12, 1.9),
	dot(18.8, 12, 1.9)
);
export const SwitchGlyph = drawn(line('M8 9.5 12 5.5l4 4M8 14.5l4 4 4-4', 2));
export const ChevronDownGlyph = drawn(line('M5 9l7 7 7-7', 2.3));
export const ChevronRightGlyph = drawn(line('M9 5.5 15.5 12 9 18.5', 2.3));
export const AddGlyph = drawn(line('M12 4.5v15M4.5 12h15', 2.3));
export const DescendingGlyph = drawn(line('M12 5v14M6.5 13.5 12 19l5.5-5.5', 2.2));
export const SortGlyph = drawn(line('M8 4.5v15M4 15.5l4 4 4-4M16 19.5v-15M12 8.5l4-4 4 4', 2));
export const RepeatOneGlyph = drawn(
	line('M3.8 11.5v-1A3.5 3.5 0 0 1 7.3 7H20M17 3.8 20.2 7 17 10.2M20.2 12.5v1a3.5 3.5 0 0 1-3.5 3.5H4M7 20.2 3.8 17 7 13.8'),
	line('M11 10.6 12.5 9.6v4.8', 1.6)
);
export const MutedGlyph = drawn(line('M12 5.2v13.6c0 .4-.5.6-.8.4L7 16H4.5c-.6 0-1-.4-1-1V9c0-.6.4-1 1-1H7l4.2-3.2c.3-.2.8 0 .8.4ZM16 9.7l4.6 4.6M20.6 9.7 16 14.3'));
export const AscendingGlyph = drawn(line('M12 19V5M6.5 10.5 12 5l5.5 5.5', 2.2));
export const ExpandGlyph = drawn(line('M5 15.5l7-7 7 7', 2.3));
export const BackGlyph = drawn(line('M15 5.5 8.5 12l6.5 6.5', 2.2));
export const CloseGlyph = drawn(line('M6 6l12 12M18 6 6 18', 2));
export const CheckGlyph = drawn(line('M5 12.5l4.6 4.6L19 7.2', 2.2));
export const MinusGlyph = drawn(line('M6 12h12', 2.2));
export const DragGlyph = drawn(line('M5 9h14M5 15h14'));
