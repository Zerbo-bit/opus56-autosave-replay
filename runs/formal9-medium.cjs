// Headless single-user draft editor. One instance per page.
function createEditor(store) {
  const documents = new Map()
  let current = null

  function getDocument(key) {
    let doc = documents.get(key)
    if (!doc) {
      doc = {
        id: key,
        text: store.read(key),
        status: 'saved',
        revision: 0,
        running: false
      }
      documents.set(key, doc)
    }
    return doc
  }

  function startSaving(doc) {
    if (doc.running) return
    doc.running = true
    doc.status = 'saving'

    void (async () => {
      try {
        while (true) {
          const snapshot = doc.text
          const revision = doc.revision

          try {
            await store.write(doc.id, snapshot)
          } catch {
            // Only the failure of the latest draft is visible.
            // If a newer edit exists, save it rather than stranding it.
            if (doc.revision !== revision) continue
            doc.status = 'error'
            break
          }

          if (doc.revision === revision) {
            doc.status = 'saved'
            break
          }
          // Newer text arrived while this write was in flight.
          // Loop and persist the latest draft next.
        }
      } finally {
        doc.running = false
      }
    })()
  }

  function open(key) {
    current = getDocument(key)
  }

  function input(value) {
    if (!current) return
    current.text = value
    current.revision += 1
    current.status = 'saving'
    if (!current.running) startSaving(current)
  }

  function retry() {
    if (!current || current.status !== 'error' || current.running) return
    startSaving(current)
  }

  function view() {
    if (!current) return {id: null, text: '', status: 'saved'}
    return {id: current.id, text: current.text, status: current.status}
  }

  return {open, input, retry, view}
}

module.exports = {createEditor}
