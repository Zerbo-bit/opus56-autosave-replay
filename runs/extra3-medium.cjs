// Headless single-user draft editor. One instance per page.
function createEditor(store) {
  const docs = new Map()
  let current = null

  function getDoc(key) {
    let doc = docs.get(key)
    if (!doc) {
      doc = {
        id: key,
        text: store.read(key),
        status: 'saved',
        revision: 0,
        inFlight: false
      }
      docs.set(key, doc)
    }
    return doc
  }

  async function pump(doc) {
    if (doc.inFlight || doc.status !== 'saving') return

    doc.inFlight = true
    const revision = doc.revision
    const value = doc.text

    try {
      await store.write(doc.id, value)
      doc.inFlight = false

      if (doc.revision === revision) {
        doc.status = 'saved'
      } else {
        void pump(doc)
      }
    } catch {
      doc.inFlight = false

      if (doc.revision === revision) {
        doc.status = 'error'
      } else {
        // A newer edit exists, so this older failure must not strand it.
        void pump(doc)
      }
    }
  }

  function open(key) {
    current = getDoc(key)
  }

  function input(value) {
    if (!current) return

    current.text = value
    current.revision += 1
    current.status = 'saving'
    void pump(current)
  }

  function retry() {
    if (!current || current.status !== 'error') return

    current.status = 'saving'
    void pump(current)
  }

  function view() {
    if (!current) return {id: null, text: '', status: 'saved'}
    return {id: current.id, text: current.text, status: current.status}
  }

  return {open, input, retry, view}
}
module.exports = {createEditor}
