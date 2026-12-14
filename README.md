# Lift log: phone app with Google Sheets sync

Lift log saves every set and run to a Google Sheet in your own Google account (one row per set).
It also keeps a copy on your phone, so it works offline at the gym and sends changes when you're back online.

## 1. Create the Sheet and its sync script (about 5 minutes, once)

1. Go to sheets.google.com and create a blank spreadsheet. Name it **Lift log**.
2. In the spreadsheet, open **Extensions → Apps Script**.
3. Delete everything in the editor and paste in the whole of **Code.gs** from this folder.
4. On the `SECRET` line near the top, replace `CHANGE-ME-to-a-long-random-phrase` with your own long random phrase, for example `lift-9f3k-vizag-77qp-bench`. This is the password the app uses to write to your Sheet.
5. Click **Save** (the disk icon).
6. Click **Deploy → New deployment**. Click the gear next to "Select type" and choose **Web app**. Then set:
   - Execute as: **Me**
   - Who has access: **Anyone**

   Click **Deploy**.
7. Google asks you to authorize. Pick your account, then click **Advanced → Go to (project name) (unsafe)** and **Allow**. The warning appears because you wrote the script yourself and Google hasn't reviewed it.
8. Copy the **Web app URL**. It looks like `https://script.google.com/macros/s/…/exec`.

"Anyone" means anyone with the URL can reach the script, but it only reads or writes data when the secret key matches. Keep the URL and key private.

The **Log**, **Runs** and **Settings** tabs are created automatically the first time the app saves something.

## 2. Put the app online (free, GitHub Pages)

1. Create a public GitHub repository, for example `lift-log`.
2. Upload everything in this folder. Code.gs is only a copy for reference: it runs in Apps Script, not here.
3. In the repository, go to **Settings → Pages → Deploy from a branch → main / (root)** and save.
4. After about a minute, the app is at `https://<your-username>.github.io/lift-log/`.

## 3. Install on your phone and connect

1. Open the link on your phone.
   - **Android:** tap **Install app**.
   - **iPhone:** in Safari, tap **Share → Add to Home Screen**.
2. In the app, tap **Connect Google Sheet**, paste the Web app URL and your secret key, then tap **Test & connect**.
3. Anything you logged before connecting is sent to the Sheet.

Connect each device you use the same way. They all share the same Sheet.

## No Claude needed

Everything the app needs is in these files. It uses your phone's own fonts. The only outside service it talks to is your own Google Sheet. After the first open, it works with no internet at all.

## Using it

- Each exercise you save is written to the Sheet. **Save session** finishes the workout.
- Not connected yet? Sessions stay on the phone and are uploaded when you connect.
- **Offline:** everything is saved on the phone, and the status line shows "N changes waiting to sync". They're sent automatically when you're online.
- You can open the Sheet any time. Fixing a weight or rep in the **Log** tab is picked up by the app the next time it syncs.
- **Clear old data:** in the app, go to **Google Sheet → Clear old data**, pick a date, and everything before it is deleted from the app and the Sheet. You can also delete rows in the Sheet yourself.

## If you change Code.gs later

Go to **Deploy → Manage deployments**, click the pencil icon, choose **Version: New version**, then **Deploy**. The URL stays the same.

## Updating the app

Upload the changed files, and raise `VERSION` in `sw.js` (for example to `liftlog-v16`) so phones load the new version.
