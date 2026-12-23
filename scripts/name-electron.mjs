// Windows shows the name and icon stored inside the program file. When the app runs from source that file is
// plain electron.exe, so this writes ours into it. Runs after npm install; safe to run again.
import { copyFileSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const NAME = 'Your Next Chapter 2027'
const exe = process.argv[2] ?? fileURLToPath(new URL('../node_modules/electron/dist/electron.exe', import.meta.url))

if (process.platform === 'win32') {
  try {
    const { Data, NtExecutable, NtExecutableResource, Resource } = await import('resedit')
    const file = NtExecutable.from(readFileSync(exe), { ignoreCert: true })
    const res = NtExecutableResource.from(file)
    const [version] = Resource.VersionInfo.fromEntries(res.entries)
    for (const lang of version.getAllLanguagesForStringValues()) version.setStringValues(lang, { FileDescription: NAME, ProductName: NAME })
    version.outputToResourceEntries(res.entries)
    const icon = Data.IconFile.from(readFileSync(new URL('../resources/icon.ico', import.meta.url)))
    for (const group of Resource.IconGroupEntry.fromEntries(res.entries))
      Resource.IconGroupEntry.replaceIconsForResource(res.entries, group.id, group.lang, icon.icons.map((i) => i.data))
    res.outputResource(file)
    writeFileSync(`${exe}.new`, Buffer.from(file.generate()))
    copyFileSync(exe, `${exe}.old`)
    renameSync(`${exe}.new`, exe)
    rmSync(`${exe}.old`)
    console.log(`electron.exe is now called "${NAME}"`)
  } catch (e) {
    // Only the looks depend on this; the app runs either way.
    console.warn('electron.exe keeps its own name:', e instanceof Error ? e.message : e)
  }
}
