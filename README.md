# Lectern

Client-side screen, meeting and lecture recorder. Nothing is uploaded; capture, mixing and encoding run in the browser.

    npm install && npm run build   # then deploy dist/ (drag onto app.netlify.com/drop, or connect Git)

Rename the product in `src/config.ts`. Shortcuts: Alt+M (mic mute), Alt+P (pause/resume). Chrome/Edge give full support; system audio is reliable on Windows/ChromeOS, tab audio only on macOS/Linux; Firefox/Safari generally have none.
