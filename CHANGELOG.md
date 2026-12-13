# Changelog

## [0.1.7] - 2026-12-13

### Added

- Settings → About has a link to star Clipsa on GitHub. ([#62](https://github.com/mordamax/clipsa/pull/62))

### Fixed

- The quick picker now opens on All every time, instead of keeping the type filter (such as Images) from the last time it was open. ([#71](https://github.com/mordamax/clipsa/pull/71))

## [0.1.6] - 2026-11-22

### Fixed

- Mac App Store edition: Clipsa no longer shows "Clipsa could not open your history" when it starts while your Mac is locked, for example after an automatic update. It opens your history as soon as you unlock. ([#46](https://github.com/mordamax/clipsa/pull/46))

## [0.1.5] - 2026-11-21

### Added

- Every release includes a `SHA256SUMS` file with the checksums of its installers.
- The download buttons on [clipsa.dev](https://clipsa.dev/#download) start the right installer for your system directly, then show how to install it and how to check the download.

### Changed

- First launch: the welcome screen now explains Clipsa's encryption key before creating it, and Clipsa only touches your keychain when you click **Create key and start**. Before, macOS could ask for keychain access before Clipsa had shown anything. Clipsa also starts saving what you copy only after the welcome screen. If the key can't be set up (for example, you clicked Deny), the welcome screen says so and offers **Try again** instead of closing Clipsa.
- The quick picker opens with an empty search box every time, instead of keeping your previous search.
- The [privacy policy](https://clipsa.dev/privacy) now says "get" instead of "buy" for the Mac App Store edition, which will start out free. Nothing changes in what is collected: nothing.
- Settings only explains how things work on your own system: for example, excluded apps on a Mac ask for a bundle identifier, without the Windows and Linux notes.

## [0.1.4] - 2026-11-17

### Changed

- macOS: without the Accessibility permission, Enter in the quick picker now copies the item, closes the picker and takes you back to your app, so you can press ⌘V right away, instead of showing a message and staying open. The picker's footer shows "Copy then ⌘V" while pasting isn't possible.
- The website clipsa.dev moved to Cloudflare Pages. Its [privacy policy](https://clipsa.dev/privacy) now names Cloudflare as the host, which shows the project aggregate traffic statistics (requests, visitors, countries). The website still sets no cookies and runs no scripts, and the app still collects nothing.

## [0.1.3] - 2026-11-16

### Fixed

- macOS: Clipsa could quit unexpectedly when pasting from the quick picker, most likely after switching keyboard layouts or waking the Mac. The paste shortcut is now sent from the main thread, as macOS requires.

## [0.1.2] - 2026-11-16

### Added

- Settings… in the menu bar (tray) menu and, on macOS, in the Clipsa app menu with ⌘,.
- The tray menu shows the quick picker's shortcut and groups related items.

### Fixed

- macOS: with launch at login on, System Settings → Login Items and the "Background Items Added" notification now show Clipsa instead of the developer's name.

## [0.1.1] - 2026-11-15

### Changed

- Maintenance release with no changes to features. Releases are now built by a hardened pipeline: pinned build tools, signing keys available only to release builds, and published releases that can't be modified afterwards.

## [0.1.0] - 2026-11-15

First public release.

### Added

- Clipboard history for text, rich text, images and copied files. Copying an item again puts it back on the clipboard in its original format.
- Every item is encrypted on your device with AES-256-GCM, using a key kept in your system keychain (macOS Keychain, Windows Credential Manager or Linux Secret Service).
- Quick picker on a global shortcut (`Cmd/Ctrl+Shift+V` by default): type to filter, press Enter to paste straight into the app you were using, `Shift+Enter` to paste the opposite way (plain text or formatted), or `Cmd/Ctrl+1`–`9` to paste one of the first nine items. Items are grouped by day, `Tab` switches between type filters, and a preview pane shows the selected item in full with its details. Buttons in the picker, or `Cmd/Ctrl+O` and `Cmd/Ctrl+,`, open the full Clipsa window and Settings.
- A history window with search, type filters, a list grouped by day and a detail pane for the selected item. Clicking an item copies it.
- Pin items to keep them forever, give them names, and write reusable text snippets. Pinned items appear first in the quick picker.
- Paste as plain text by default if you prefer.
- App lock on macOS and Windows: require Touch ID, your login password or Windows Hello to see your history after Clipsa has been in the background for a while.
- Copies that password managers mark as secret are never saved, and you can exclude whole apps.
- Retention limits: keep at most a chosen number of items and delete items older than a chosen number of days.
- Tray icon to open Clipsa, pause or resume recording, and quit. Closing the window keeps Clipsa running in the tray.
- Launch at login, light/dark/system theme and a compact layout.
- Signed automatic updates for downloads from GitHub and Homebrew, only if you opt in. A "Software Update" window shows what's new and lets you install now, skip a version or be reminded later, or have updates installed automatically.
- A Mac App Store edition. It runs in Apple's sandbox, so Enter in the quick picker copies the item for you to paste with ⌘V, updates come from the App Store, and launch at login uses macOS Login Items.
