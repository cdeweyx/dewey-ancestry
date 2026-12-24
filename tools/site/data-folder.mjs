import os from 'node:os'
import path from 'node:path'
/** Where the real family lives. Never in this repo. */
export const DATA = process.env.DEWEY_DATA ?? path.join(os.homedir(), 'Documents/development/projects.nosync/dewey-ancestry-data')
export const REPO = path.resolve(import.meta.dirname, '../..')
