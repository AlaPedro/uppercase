# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

"Uppercase cante karaokê": a lyrics sheet for singing. The user pastes a song, sees it in uppercase, places chords/notes above syllables and annotations beside lines, then sings from it. Next.js 15, React 19, TypeScript, TailwindCSS and CodeMirror 6. UI text is in Portuguese.

Two modes share the same editor instance:

1. **Edit mode**: type or paste lyrics, add chords (`Ctrl+K`) and annotations (`Ctrl+Enter`)
2. **Singer mode**: read-only, highlights line by line (Space/↓ forward, Backspace/↑ back, or click a line), with a stopwatch

## Development Commands

- **Start development server**: `npm run dev` (opens on http://localhost:3000)
- **Build for production**: `npm run build`
- **Start production server**: `npm start`
- **Run linting**: `npm run lint`

## Rules the design depends on

- **Marks never move the lyrics.** A chord only makes its own visual row taller; an annotation takes no space at all when it has its column. Horizontal letter positions must not change.
- **Zoom never wraps a line in singer mode.** All lines grow together until the longest one (chords included) fills the available width. Zooming past that keeps the lines that no longer fit at their own maximum size while the shorter ones keep growing. Browser zoom goes through the same calculation because it shrinks the CSS viewport.
- **Uppercase is visual** (`text-transform`); the document keeps what was typed. Changing text while typing breaks accents (dead keys/IME) and the cursor. Real conversion happens on the way out, in `toUppercaseLyric`.
- **A song is never lost by opening another.** Every song with text or a title is saved on each change; if saving fails, the app warns and refuses to switch songs. Only "Limpar tudo" deletes songs, after a confirmation.
- **Chords and annotations are not in the text.** They are `{ pos, text }` marks, so copying gives only the lyrics.

## Architecture

```
src/
├── app/
│   ├── page.tsx, layout.tsx
│   ├── globals.css               # Theme colors (CSS variables), 45-character guide
│   └── api/import-cifraclub/     # Downloads a Cifra Club page and returns a Song
├── components/
│   ├── SongApp.tsx               # Screen: header, toolbars of both modes, persistence
│   ├── useTextLayout.ts          # Applies text size, zoom and notes column to the sheet
│   ├── MarkPopover.tsx           # Popover to write a chord or annotation
│   ├── SongsDialog.tsx           # Song history: open, copy one or all, clear
│   └── ImportDialog.tsx, Dialog.tsx, CopyButton.tsx, Stopwatch.tsx, Button.tsx
├── editor/                       # CodeMirror extensions
│   ├── createEditor.ts           # Assembles the editor; openSong swaps the whole state
│   ├── marks.ts                  # Mark state: follows edits, undo/redo, open/save/move
│   ├── rendering.ts              # Draws chords (a layer over the text) and annotations
│   ├── songInfo.ts               # Id, title and date of the open song
│   ├── textLayout.ts             # Pure function that picks font sizes and column width
│   ├── lineSizes.ts              # Lines with their own font size (zoom past the longest line)
│   ├── singing.ts                # Singer mode, current line, scrolling
│   ├── clipboard.ts              # Copy in uppercase; paste brings marks or parses a chord sheet
│   └── theme.ts, measureText.ts
└── lib/
    ├── song.ts                   # Song type, text cleanup, list label
    ├── songStore.ts              # Songs in localStorage
    ├── chordSheet.ts             # Parses "chords above lyrics" plain text
    └── cifraClub.ts              # Cifra Club HTML to Song
```

The CodeMirror state is the single source of truth. `SongApp` re-renders on every editor update and reads everything (marks, open popover, current line, mode, undo depth) from it.

## Development Notes

- `localStorage` keys: `uppercase:song:<id>` (one per song, so two tabs do not overwrite each other), `uppercase:current` (id of the open song), `uppercase:theme`, `uppercase:zoom`. The old single-song key `uppercase:song` is moved into the history on load
- Line height and chord space must be whole pixels: with fractions, letters under a chord can be painted 1px off
- There is no automated test suite in the repository
