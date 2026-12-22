// Headless single-user draft editor. One instance per page.
function createEditor(store) {
  const docs = new Map()
  let current = null

  function handleSettled(doc, op, ok) {
    if (doc.inflight !== op) return
    doc.inflight = null

    if (doc.text !== op.text) {
      startWrite(doc, doc.text)
    } else {
      doc.status = ok ? 'saved' : 'error'
    }
  }

  function startWrite(doc, value) {
    if (doc.inflight) return

    const op = { text: value }
    doc.inflight = op
    doc.status = 'saving'

    let result
    try {
      result = store.write(doc.id, value)
    } catch (err) {
      handleSettled(doc, op, false)
      return
    }

    Promise.resolve(result).then(
      () => handleSettled(doc, op, true),
      () => handleSettled(doc, op, false)
    )
  }

  function open(key) {
    let doc = docs.get(key)
    if (!doc) {
      const persisted = store.read(key)
      doc = {
        id: key,
        text: persisted,
        status: 'saved',
        inflight: null
      }
      docs.set(key, doc)
    }
    current = doc
  }

  function input(value) {
    if (!current) return
    current.text = value
    current.status = 'saving'
    if (!current.inflight) {
      startWrite(current, value)
    }
  }

  function retry() {
    if (current && current.status === 'error' && !current.inflight) {
      current.status = 'saving'
      startWrite(current, current.text)
    }
  }

  function view() {
    if (!current) return { id: null, text: '', status: 'saved' }
    return { id: current.id, text: current.text, status: current.status }
  }

  return { open, input, retry, view }
}
module.exports = {createEditor}
