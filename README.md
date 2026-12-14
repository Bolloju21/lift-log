# Lift log

A gym and running log that installs on your phone's home screen and works offline. No app store, server or account needed.

## Put it on your phone

1. In this repository, go to **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
3. After about a minute, open `https://<your-username>.github.io/lift-log/` on your phone.
   - **Android (Chrome):** tap the red **Install app** button at the top, or menu → **Install app**.
   - **iPhone (Safari):** tap **Share → Add to Home Screen**.

It then opens full-screen from its own icon and keeps working with no signal.

## Your data

Your log is stored on the phone itself. It does not sync between devices.

- **Back up regularly:** open **Backup & restore → Download backup file** every week or two. If you change phones or clear browser data, that file brings your log back (**Restore from file**).
- **Moving over from the Claude version:** tap **Copy backup** there, paste the text into this app's Backup & restore box, and tap **Restore from pasted text**.

## Files

- `index.html` — the app
- `manifest.webmanifest` — name, icon and colours for installing
- `sw.js` — service worker that keeps the app working offline
- `icon-*.png`, `apple-touch-icon.png` — app icons
- `.nojekyll` — tells GitHub Pages to serve the files as they are
