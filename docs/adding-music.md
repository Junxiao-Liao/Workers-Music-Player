# Adding music

Choose **Songs**, then **Add music**, and drop in files or folders. Titles, artists, albums, covers and lyrics are filled in from the files. Fix what is wrong, then add them. You can keep browsing while songs are sent, but keep the tab open.

## Formats

| File | Result |
| --- | --- |
| MP3, M4A (AAC), AAC, FLAC | Converted to Opus if over about 165 kbps |
| WAV | Converted to Opus |
| Ogg, WebM and MKA with Opus | Repacked, or converted if over about 165 kbps |
| Ogg Vorbis | Converted to Opus |
| Apple Lossless, AIFF, WMA, APE | Not supported |

Conversion happens on your device, at about 128 kbps. **The full-quality original is not kept**, so hold on to your own copy. If converting would not make a file smaller, it is left as it is.

Converting needs a browser that can decode the file. If it can't, MP3, AAC and FLAC are sent at full size, and other formats are refused.

## Sizes

- One song can be at most 100 MB **after** conversion.
- A song can be at most 6 hours long.
- Covers are scaled to at most 640 pixels on the longest side.

A song already in the library is recognised and skipped. Songs keep going into the library you started in, even if you open another one in a second tab.

## Browsers

- Automated tests cover adding and playing music in Chromium only. Firefox and Safari should work but are not tested.
- On iPhone and iPad, use iOS 18.4 or later to play Opus reliably.
- Long files take a while on a phone. A computer is faster for big batches.

## Lyrics

Drop an `.lrc` file with the same name as the song, such as `Roads.lrc` next to `Roads.mp3`. You can also paste lyrics when editing a song.

Timed lyrics follow the music; choose a line to jump to it. Lyrics without timings show as plain text. If a second line follows a timed line without its own time, it is shown as the translation.

The current line can also appear in the artist's place on the phone's lock screen. Turn this on or off in **Settings**. It has not yet been confirmed on a locked iPhone.
