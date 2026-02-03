# LighterPack SPA

A **single-page app (SPA)** port of LighterPack built with **Vue 3 + Vite**.

- **No backend**: data persists in your browser via `localStorage`
- **Import / export**: JSON backups and CSV export for the current list
- **Share URLs**: full library or current list encoded into the URL (static-host friendly)

## Development

```bash
npm install
npm run dev
```

Then open the printed local URL (typically `http://127.0.0.1:5173/`).

## Data model & persistence

- The app stores your library at `localStorage.library`.
- Use **Data → Export library (JSON)** as your primary backup.
- Use **Data → Import library (JSON)** to restore a backup.

## Share URLs

- **Data → Share current list (URL)** encodes just the active list’s categories/items.
- **Data → Share full library (URL)** encodes the entire library.

Shared views are read-only until you click **Import now**.

## Utility scripts

These are helpful for migrating from the original LighterPack UI.

### Convert `library.save()` JSON to an import file

If you saved the output of:

`window.LighterPack.$store.state.library.save()`

…as a file, you can normalize/validate it for SPA import:

```bash
node scripts/library-save-to-import-json.mjs <input.json> --out <output.json>
```

### Convert a DOM dump HTML to an import file (best-effort)

If you only have a DOM dump (e.g. `document.documentElement.outerHTML`):

```bash
node scripts/domdump-to-library-json.mjs <dump.html> --out <output.json>
```

Note: DOM dumps often omit live `<input>` values, so this is inherently best-effort.

