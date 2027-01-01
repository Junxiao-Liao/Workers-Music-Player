import { bar, drawn, line, shape } from './drawn';

export const ShuffleGlyph = drawn(line('M3 7.5h2.3c1.7 0 3.2.8 4.2 2.2l3 4.3c1 1.4 2.5 2.5 4.2 2.5H21M3 16.5h2.3c1.7 0 3.2-.8 4.2-2.2M12.5 9.7c1-1.4 2.5-2.2 4.2-2.2H21M18 4.3l3.2 3.2L18 10.7M18 13.3l3.2 3.2-3.2 3.2'));
export const RepeatGlyph = drawn(line('M3.8 11.5v-1A3.5 3.5 0 0 1 7.3 7H20M17 3.8 20.2 7 17 10.2M20.2 12.5v1a3.5 3.5 0 0 1-3.5 3.5H4M7 20.2 3.8 17 7 13.8'));
export const LyricsGlyph = drawn(line('M12 3.2a3.3 3.3 0 0 1 3.3 3.3v5a3.3 3.3 0 0 1-6.6 0v-5A3.3 3.3 0 0 1 12 3.2ZM5.5 11.3a6.5 6.5 0 0 0 13 0M12 17.8v3M9 20.8h6'));
export const VolumeGlyph = drawn(line('M12 5.2v13.6c0 .4-.5.6-.8.4L7 16H4.5c-.6 0-1-.4-1-1V9c0-.6.4-1 1-1H7l4.2-3.2c.3-.2.8 0 .8.4ZM15.7 9.2a4 4 0 0 1 0 5.6M18.5 6.5a7.8 7.8 0 0 1 0 11'));
export const RepeatOneGlyph = drawn(
	line('M3.8 11.5v-1A3.5 3.5 0 0 1 7.3 7H20M17 3.8 20.2 7 17 10.2M20.2 12.5v1a3.5 3.5 0 0 1-3.5 3.5H4M7 20.2 3.8 17 7 13.8'),
	line('M11 10.6 12.5 9.6v4.8', 1.6)
);
export const MutedGlyph = drawn(line('M12 5.2v13.6c0 .4-.5.6-.8.4L7 16H4.5c-.6 0-1-.4-1-1V9c0-.6.4-1 1-1H7l4.2-3.2c.3-.2.8 0 .8.4ZM16 9.7l4.6 4.6M20.6 9.7 16 14.3'));
export const ExpandGlyph = drawn(line('M5 15.5l7-7 7 7', 2.3));
export const NextGlyph = drawn(
	shape('M3.2 5.9c0-1.1 1.2-1.8 2.2-1.2l10 6.1c.9.6.9 1.9 0 2.4l-10 6.1c-1 .6-2.2-.1-2.2-1.2z'),
	bar(17.8, 4.5, 3, 15, 1.1)
);
export const PreviousGlyph = drawn(
	shape('M20.8 5.9c0-1.1-1.2-1.8-2.2-1.2l-10 6.1c-.9.6-.9 1.9 0 2.4l10 6.1c1 .6 2.2-.1 2.2-1.2z'),
	bar(3.2, 4.5, 3, 15, 1.1)
);
