function createEditor(store) {
  const docs = new Map()
  let current = null

  function finishSave(doc, op, ok) {
    if (doc.inFlight !== op) return
    doc.inFlight = null

    if (doc.pending) {
      doc.status = 'saving'
      startSave(doc)
    } else {
      doc.status = ok ? 'saved' : 'error'
    }
  }

  function startSave(doc) {
    if (doc.inFlight || !doc.pending) return

    const target = doc.text
    const op = {target}
    doc.pending = false
    doc.inFlight = op
    doc.status = 'saving'

    let request
    try {
      request = store.write(doc.key, target)
    } catch {
      finishSave(doc, op, false)
      return
    }

    Promise.resolve(request).then(
      () => finishSave(doc, op, true),
      () => finishSave(doc, op, false)
    )
  }

  function open(key) {
    current = key
    let doc = docs.get(key)

    if (!doc) {
      doc = {
        key,
        text: store.read(key),
        status: 'saved',
        pending: false,
        inFlight: null
      }
      docs.set(key, doc)
    }

    startSave(doc)
  }

  function input(value) {
    const doc = docs.get(current)
    if (!doc) return

    doc.text = value
    doc.pending = true
    doc.status = 'saving'
    startSave(doc)
  }

  function retry() {
    const doc = docs.get(current)
    if (!doc || doc.status !== 'error' || doc.inFlight) return

    doc.pending = true
    doc.status = 'saving'
    startSave(doc)
  }

  function view() {
    const doc = docs.get(current)
    if (!doc) return {id: current, text: '', status: 'saved'}
    return {id: current, text: doc.text, status: doc.status}
  }

  return {open, input, retry, view}
}

module.exports = {createEditor}
