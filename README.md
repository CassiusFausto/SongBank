# SongBank

A small web app for musicians. Snap a photo or load a screenshot of a chord chart, read the chords off the image, transpose them up or down in real time, and save the song to the app's own storage so it is there next time.

Designed and built with AI assistance (Claude) as an app design exercise.

## Features

- Take a photo or choose a screenshot
- Read the text from the image with on-device OCR ([Tesseract.js](https://github.com/naptha/tesseract.js))
- Transpose chords up or down by semitone, live, with a sharps/flats toggle
- Handles chords above lyrics and inline `[G]` style chords, including slash chords like `D/F#`
- Save, reopen and delete songs. The image and text are stored in the browser's IndexedDB

## Run it

Open `index.html` in a browser, or host it for free with GitHub Pages:
**Settings > Pages > Deploy from a branch > main / root**.

On a phone, open the Pages link and use **Take photo**. Camera access needs HTTPS, which GitHub Pages provides.

## Notes and limits

- OCR reads text, not printed notation. It works best on chord charts and tab-style lyric sheets, not staff music.
- Chords in a scan are often misread. Use the **Edit text** box to fix them; the transposed view updates as you type.
- Songs are saved per browser and device. Clearing site data removes them.
- The OCR library loads from a CDN, so scanning needs an internet connection. Everything else works offline.

## Ideas for next steps

- Installable PWA (manifest and service worker) with the OCR library cached for offline use
- Export and import the library as a backup file
- Capo helper and automatic key detection
- Keep chords aligned over lyrics when switching between sharps and flats

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page layout |
| `style.css` | Styling |
| `app.js` | Transposition, OCR, storage |
