// Runs in its own process so the app stays smooth. In: {id, image: dataURL}. Out: {id, image | error}. Fully offline.
const { removeBackground } = require('@imgly/background-removal-node')
const { join } = require('path')
const { pathToFileURL } = require('url')
// The library looks for its model next to the current folder; point it at our copy instead.
const publicPath = pathToFileURL(join(__dirname, 'node_modules/@imgly/background-removal-node/dist')).href + '/'
let queue = Promise.resolve()
process.parentPort.on('message', ({ data: { id, image } }) => {
  queue = queue.then(async () => {
    try {
      const [, type, body] = image.match(/^data:([^;]+);base64,(.+)$/s)
      const out = await removeBackground(new Blob([Buffer.from(body, 'base64')], { type }), { model: 'medium', publicPath })
      process.parentPort.postMessage({ id, image: `data:image/png;base64,${Buffer.from(await out.arrayBuffer()).toString('base64')}` })
    } catch (e) {
      process.parentPort.postMessage({ id, error: String((e && e.stack) || e) })
    }
  })
})
