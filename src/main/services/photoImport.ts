import { nativeImage } from 'electron'
import { readdir, readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type { ImportPhotosResult, PhotoFrame } from '@shared/api'
import type { AppService } from './appService'
import { cropRect, nameFromFile } from './photoCrop'

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp'])
const AVATAR = 480

/** Optional `full/` subfolder: uncropped cut-outs plus frames.json, so the framing stays editable in the app. */
async function attachSources(svc: AppService, folder: string): Promise<number> {
  let frames: Record<string, PhotoFrame>
  try {
    frames = JSON.parse(await readFile(join(folder, 'full', 'frames.json'), 'utf8')) as Record<string, PhotoFrame>
  } catch {
    return 0
  }
  let n = 0
  for (const [stem, frame] of Object.entries(frames)) {
    try {
      const image = `data:image/webp;base64,${(await readFile(join(folder, 'full', `${stem}.webp`))).toString('base64')}`
      if (await svc.attachSource(nameFromFile(`${stem}.webp`), await readFile(join(folder, `${stem}.webp`)), { image, frame })) n++
    } catch (e) {
      console.error(`[import] original of ${stem}:`, e)
    }
  }
  return n
}

/** Adds one participant per image in the folder (skipping names that already exist). Photos are copied into the app's own data folder. */
export async function importPhotoFolder(svc: AppService, folder: string): Promise<ImportPhotosResult> {
  const files = (await readdir(folder)).filter((f) => IMAGE_EXT.has(extname(f).toLowerCase())).sort((a, b) => a.localeCompare(b, 'ar'))
  const existing = new Set((await svc.participantNames()).map((n) => n.trim()))
  const result: ImportPhotosResult = { added: 0, skipped: 0, failed: 0 }

  for (const file of files) {
    const name = nameFromFile(file)
    if (!name || existing.has(name)) {
      result.skipped++
      continue
    }
    try {
      // .webp files are ready-made cut-outs (transparent, already framed): keep them exactly as they are.
      if (extname(file).toLowerCase() === '.webp') {
        const data = (await readFile(join(folder, file))).toString('base64')
        await svc.createParticipant({ name, gender: null, photo: `data:image/webp;base64,${data}`, quiet: true })
        existing.add(name)
        result.added++
        continue
      }
      const img = nativeImage.createFromPath(join(folder, file))
      if (img.isEmpty()) throw new Error('unreadable image')
      const { width, height } = img.getSize()
      const avatar = img.crop(cropRect(width, height, /^\s*wanted/i.test(file))).resize({ width: AVATAR, height: AVATAR, quality: 'best' })
      const photo = `data:image/jpeg;base64,${avatar.toJPEG(86).toString('base64')}`
      await svc.createParticipant({ name, gender: null, photo, quiet: true })
      existing.add(name)
      result.added++
    } catch (e) {
      console.error(`[import] ${file}:`, e)
      result.failed++
    }
  }
  const attached = await attachSources(svc, folder)
  if (result.added || attached) svc.dataChanged()
  return result
}
