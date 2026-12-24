// Runs the privacy check before every commit, in every worktree that has it.
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
const dir = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir']).toString().trim()
const file = path.join(dir, 'hooks/pre-commit')
const mark = '# dewey-ancestry privacy check'
if (existsSync(file) && !readFileSync(file, 'utf8').includes(mark)) { console.error('There is already another pre-commit hook. Add this line to it: node tools/site/check-private.mjs --staged'); process.exit(1) }
writeFileSync(file, `#!/bin/sh\n${mark}\n[ -f tools/site/check-private.mjs ] || exit 0\nexec node tools/site/check-private.mjs --staged\n`)
chmodSync(file, 0o755)
console.log('The privacy check runs before every commit now.')
