// Headless single-user draft editor. One instance per page.
function createEditor(store) {
  let current = null
  const documents = new Map()

  function getDocument(id) {
    let doc = documents.get(id)
    if (!doc) {
      doc = {
        id,
        text: store.read(id),
        status: 'saved',
        writing: false
      }
      documents.set(id, doc)
    }
    return doc
  }

  async function persist(doc) {
    if (doc.writing || doc.status !== 'saving') return

    doc.writing = true
    const sentText = doc.text

    let ok = false
    try {
      await store.write(doc.id, sentText)
      ok = true
    } catch {
      ok = false
    } finally {
      doc.writing = false
    }

    if (ok) {
      if (doc.text === sentText) {
        doc.status = 'saved'
      } else {
        doc.status = 'saving'
        void persist(doc)
      }
    } else if (doc.text !== sentText) {
      doc.status = 'saving'
      void persist(doc)
    } else {
      doc.status = 'error'
    }
  }

  function open(id) {
    current = getDocument(id)
  }

  function input(value) {
    if (!current) return
    current.text = value
    current.status = 'saving'
    if (!current.writing) void persist(current)
  }

  function retry() {
    if (!current || current.status !== 'error' || current.writing) return
    current.status = 'saving'
    void persist(current)
  }

  function view() {
    if (!current) return {id: null, text: '', status: 'saved'}
    return {id: current.id, text: current.text, status: current.status}
  }

  return {open, input, retry, view}
}
module.exports = {createEditor}
