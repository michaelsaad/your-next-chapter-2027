import { app, dialog, ipcMain, shell, BrowserWindow } from 'electron'
import { mkdirSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { AppService } from './services/appService'
import { importPhotoFolder } from './services/photoImport'
import type { Cutout } from './services/cutout'
import type { WhisperSpeech } from './services/speech'

type Handler = (...args: never[]) => unknown

const pngBuffer = (dataUrl: string): Buffer => {
  const m = dataUrl.match(/^data:image\/png;base64,(.+)$/)
  if (!m) throw new Error('invalid png')
  return Buffer.from(m[1], 'base64')
}

const safeName = (name: string): string => name.replace(/[\\/:*?"<>|]+/g, '').slice(0, 120) || 'card.png'

export function registerIpc(svc: AppService, wall: { open(): void; close(): void; isOpen(): boolean }, speech: WhisperSpeech, cutout: Cutout, fullSize: (on: boolean) => void): void {
  const exportsDir = join(app.getPath('pictures'), 'Your Next Chapter 2027')

  const handlers: Record<string, Handler> = {
    'sessions.list': () => svc.sessions(),
    'sessions.active': () => svc.activeSession(),
    'sessions.create': (title: string, year: number) => svc.createSession(title, year),
    'sessions.setStatus': (id: number, status: Parameters<AppService['setSessionStatus']>[1]) => svc.setSessionStatus(id, status),

    'participants.list': (sessionId: number) => svc.participants(sessionId),
    'participants.create': (input: Parameters<AppService['createParticipant']>[0]) => svc.createParticipant({ ...input, isDemo: false }),
    'participants.update': (id: number, patch: Parameters<AppService['updateParticipant']>[1]) => svc.updateParticipant(id, patch),
    'participants.setPhoto': (id: number, photo: string | null, source?: Parameters<AppService['setPhoto']>[2]) => svc.setPhoto(id, photo, source),
    'participants.removeBackground': (image: string) => cutout.remove(image),
    'participants.photoSource': (id: number) => svc.photoSource(id),
    'participants.remove': (id: number) => svc.removeParticipant(id),
    'participants.importPhotos': async () => {
      const win = BrowserWindow.getFocusedWindow()
      const opts = { title: 'اختار فولدر الصور', properties: ['openDirectory' as const] }
      const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
      if (res.canceled || !res.filePaths[0]) return null
      return importPhotoFolder(svc, res.filePaths[0])
    },

    'survey.begin': (pid: number) => svc.begin(pid),
    'survey.transcribe': (wav: ArrayBuffer) => speech.transcribe(wav),
    'survey.prepare': (text: string) => svc.prepare(text),
    'survey.saveAnswer': (input: Parameters<AppService['saveAnswer']>[0]) => svc.saveAnswer(input),
    'survey.answers': (pid: number, sid: number) => svc.answers(pid, sid),
    'survey.audio': (responseId: number) => svc.audio(responseId),
    'survey.deleteAudio': (pid: number, sid: number) => svc.deleteAudio(pid, sid),

    'ai.analyze': (pid: number, sid: number) => svc.analyze(pid, sid, true),

    'results.list': (sid: number) => svc.results(sid),
    'results.forParticipant': (pid: number, sid: number) => svc.resultFor(pid, sid),
    'results.setStatus': (id: number, status: Parameters<AppService['setResultStatus']>[1]) => svc.setResultStatus(id, status),

    'wall.cards': (sid: number) => svc.wallCards(sid),
    'wall.admit': (rid: number) => svc.admit(rid),
    'wall.open': () => wall.open(),
    'wall.close': () => wall.close(),
    'wall.isOpen': () => wall.isOpen(),

    'files.savePng': async (dataUrl: string, suggested: string) => {
      mkdirSync(exportsDir, { recursive: true })
      const win = BrowserWindow.getFocusedWindow()
      const opts = { defaultPath: join(exportsDir, safeName(suggested)), filters: [{ name: 'PNG', extensions: ['png'] }] }
      const res = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts)
      if (res.canceled || !res.filePath) return null
      await writeFile(res.filePath, pngBuffer(dataUrl))
      return res.filePath
    },
    'files.chooseFolder': async () => {
      mkdirSync(exportsDir, { recursive: true })
      const res = await dialog.showOpenDialog({ defaultPath: exportsDir, properties: ['openDirectory', 'createDirectory'] })
      return res.canceled ? null : (res.filePaths[0] ?? null)
    },
    'files.writePng': async (folder: string, name: string, dataUrl: string) => {
      const file = join(folder, safeName(name))
      await writeFile(file, pngBuffer(dataUrl))
      return file
    },
    'files.reveal': (path: string) => shell.openPath(path),
    'files.fullSize': (on: boolean) => fullSize(on),

    'settings.get': () => svc.settings(),
    'settings.speechStatus': async () => ({ installed: speech.installed, ready: await speech.ready() }),
    'settings.modelStatus': () => svc.modelStatus(),
    'settings.set': (patch: Parameters<AppService['setSettings']>[0]) => svc.setSettings(patch),

    'demo.seed': (sid: number) => svc.seedDemo(sid),
    'demo.clear': () => svc.clearDemo()
  }

  for (const [channel, fn] of Object.entries(handlers)) {
    ipcMain.handle(channel, async (_e, ...args: unknown[]) => {
      try {
        return await (fn as (...a: unknown[]) => unknown)(...args)
      } catch (e) {
        // Logged for organisers/devs; the renderer shows a friendly Egyptian message instead.
        console.error(`[ipc] ${channel} failed:`, e)
        throw new Error(`${channel} failed`)
      }
    })
  }
}
