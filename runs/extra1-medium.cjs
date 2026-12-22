// Headless single-user draft editor. One instance per page.
function createEditor(store) {
  const docs = new Map()
  let currentId = null

  function load(key) {
    let doc = docs.get(key)
    if (!doc) {
      doc = {
        key,
        text: store.read(key),
        status: 'saved',
        seq: 0,
        inFlight: false
      }
      docs.set(key, doc)
    }
    return doc
  }

  function pump(doc) {
    if (doc.inFlight || doc.status !== 'saving') return
    doc.inFlight = true
    const seq = doc.seq
    const snapshot = doc.text

    void (async () => {
      let ok = true
      try {
        await store.write(doc.key, snapshot)
      } catch {
        ok = false
      }
      doc.inFlight = false

      if (doc.seq === seq) {
        doc.status = ok ? 'saved' : 'error'
      } else if (doc.status === 'saving') {
        pump(doc)
      }
    })()
  }

  function open(key) {
    load(key)
    currentId = key
  }

  function input(value) {
    if (currentId === null) return
    const doc = load(currentId)
    doc.text = value
    doc.seq += 1
    doc.status = 'saving'
    pump(doc)
  }

  function retry() {
    if (currentId === null) return
    const doc = docs.get(currentId)
    if (doc && doc.status === 'error' && !doc.inFlight) {
      doc.seq += 1
      doc.status = 'saving'
      pump(doc)
    }
  }

  function view() {
    if (currentId === null) return {id: null, text: '', status: 'saved'}
    const doc = docs.get(currentId)
    return {id: currentId, text: doc.text, status: doc.status}
  }

  return {open, input, retry, view}
}
module.exports = {createEditor}
