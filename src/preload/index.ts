import { contextBridge, ipcRenderer } from 'electron'
import type { AppApi } from '@shared/api'

const call =
  (channel: string) =>
  (...args: unknown[]) =>
    ipcRenderer.invoke(channel, ...args)

/** Every method maps to an ipcMain.handle channel named "<group>.<method>" (see src/main/ipc.ts). */
const api: AppApi = {
  sessions: { list: call('sessions.list'), active: call('sessions.active'), create: call('sessions.create'), setStatus: call('sessions.setStatus') },
  participants: {
    list: call('participants.list'),
    create: call('participants.create'),
    update: call('participants.update'),
    setPhoto: call('participants.setPhoto'),
    removeBackground: call('participants.removeBackground'),
    photoSource: call('participants.photoSource'),
    remove: call('participants.remove'),
    importPhotos: call('participants.importPhotos')
  },
  survey: { begin: call('survey.begin'),
    transcribe: call('survey.transcribe'),
    prepare: call('survey.prepare'),
    saveAnswer: call('survey.saveAnswer'),
    answers: call('survey.answers'),
    audio: call('survey.audio'),
    deleteAudio: call('survey.deleteAudio')
  },
  ai: { analyze: call('ai.analyze') },
  results: { list: call('results.list'), forParticipant: call('results.forParticipant'), setStatus: call('results.setStatus') },
  wall: { cards: call('wall.cards'), admit: call('wall.admit'), open: call('wall.open'), close: call('wall.close'), isOpen: call('wall.isOpen') },
  files: { savePng: call('files.savePng'), chooseFolder: call('files.chooseFolder'), writePng: call('files.writePng'), reveal: call('files.reveal'), fullSize: call('files.fullSize') },
  settings: { modelStatus: call('settings.modelStatus'), speechStatus: call('settings.speechStatus'), get: call('settings.get'), set: call('settings.set') },
  demo: { seed: call('demo.seed'), clear: call('demo.clear') },
  onDataChanged(cb) {
    const handler = (): void => cb()
    ipcRenderer.on('data:changed', handler)
    return () => ipcRenderer.removeListener('data:changed', handler)
  }
} as AppApi

contextBridge.exposeInMainWorld('api', api)
