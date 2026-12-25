// Makes the double-click app: a small folder macOS treats as an app. It starts the server and opens the browser.
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { REPO } from './data-folder.mjs'

/** Every file in it with what's inside, leaving out the signature, which follows from the rest. */
const filled = (app) => (existsSync(app) ? readdirSync(app, { recursive: true }).map(String).filter((f) => !f.includes('_CodeSignature') && statSync(path.join(app, f)).isFile()).sort().map((f) => `${f} ${statSync(path.join(app, f)).mode & 0o111 ? 'runs' : ''} ${readFileSync(path.join(app, f)).toString('base64')}`).join('\n') : '')
/** macOS gives an app its permission to read Documents by its exact contents, and asks again after any change. So one that would come out the same is left alone. */
export async function makeApp(was, site) {
  const app = `${was}.new`, inside = path.join(app, 'Contents')
  rmSync(app, { recursive: true, force: true })
  mkdirSync(path.join(inside, 'MacOS'), { recursive: true })
  mkdirSync(path.join(inside, 'Resources'))
  cpSync(path.join(REPO, 'server'), path.join(inside, 'Resources/server'), { recursive: true })
  const icon = path.join(REPO, 'tools/site/icon.icns')
  if (existsSync(icon)) cpSync(icon, path.join(inside, 'Resources/icon.icns'))
  writeFileSync(path.join(inside, 'Info.plist'), `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>CFBundleName</key><string>Dewey Ancestry</string><key>CFBundleIdentifier</key><string>local.dewey-ancestry</string><key>CFBundleExecutable</key><string>open-site</string><key>CFBundleIconFile</key><string>icon</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>1.0</string><key>LSUIElement</key><true/><key>LSMinimumSystemVersion</key><string>13.0</string><key>NSDocumentsFolderUsageDescription</key><string>The family's site is kept in your Documents folder.</string></dict></plist>
`)
  const rel = path.relative(path.dirname(was), site)
  writeFileSync(path.join(inside, 'MacOS/open-site'), `#!/bin/sh
# Finds Node, starts the site on this Mac only, and opens it. The server stops when the last window closes.
here="$(cd "$(dirname "$0")/.." && pwd)"
site="$here/../../${rel}"
for n in /opt/homebrew/bin/node /usr/local/bin/node "$HOME/.volta/bin/node" "$(command -v node 2>/dev/null)"; do [ -x "$n" ] && node="$n" && break; done
if [ -z "$node" ]; then /usr/bin/osascript -e 'display alert "Dewey Ancestry needs Node" message "Install Node 24 or newer from nodejs.org, then open this again."'; exit 1; fi
if [ ! -f "$site/index.html" ]; then /usr/bin/osascript -e 'display alert "The site is missing" message "Keep this app in the dewey-ancestry-data folder, next to the site folder."'; exit 1; fi
if [ -n "$DEWEY_NO_BROWSER" ]; then exec "$node" "$here/Resources/server/server.mjs" --site "$site"; fi
"$node" "$here/Resources/server/server.mjs" --site "$site" --open 2>"$TMPDIR/dewey-ancestry.log"
code=$?
if [ $code -ne 0 ]; then /usr/bin/osascript -e 'display alert "The site didn’t open" message "Try opening it again. If it still won’t, restart the Mac."'; fi
exit $code
`)
  chmodSync(path.join(inside, 'MacOS/open-site'), 0o755)
  if (filled(app) === filled(was)) { rmSync(app, { recursive: true, force: true }); return `The app hasn't changed, so it's left alone: ${was}` }
  try { execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', app], { stdio: 'ignore' }) } catch { /* it still opens on the Mac that made it */ }
  rmSync(was, { recursive: true, force: true }); renameSync(app, was)
  return `Double-click: ${was}`
}
