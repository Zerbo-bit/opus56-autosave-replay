'use strict'

// Headless single-user draft editor. One instance per page.
function createEditor(store) {
  let currentId = null
  const docs = new Map()

  function docFor(key) {
    let doc = docs.get(key)
    if (doc === undefined) {
      const persisted = store.read(key)
      doc = { text: persisted, status: 'saved', writing: false }
      docs.set(key, doc)
    }
    return doc
  }

  // One write at a time per document. Edits that arrive mid-write are
  // coalesced into the next write once the current one settles.
  async function pump(key, doc) {
    if (doc.writing) return
    doc.writing = true
    const draft = doc.text

    try {
      await store.write(key, draft)
      doc.writing = false
      if (doc.text === draft) {
        doc.status = 'saved'
      } else {
        doc.status = 'saving'
        void pump(key, doc)
      }
    } catch {
      doc.writing = false
      if (doc.text === draft) {
        doc.status = 'error'
      } else {
        // The failed write was superseded by newer text; do not let that
        // failure strand the newer edit.
        doc.status = 'saving'
        void pump(key, doc)
      }
    }
  }

  function open(key) {
    currentId = key
    docFor(key)
  }

  function input(value) {
    if (currentId === null) return
    const doc = docFor(currentId)
    doc.text = value
    doc.status = 'saving'
    void pump(currentId, doc)
  }

  function retry() {
    if (currentId === null) return
    const doc = docFor(currentId)
    if (doc.status === 'error') {
      doc.status = 'saving'
      void pump(currentId, doc)
    }
  }

  function view() {
    const doc = currentId === null ? undefined : docs.get(currentId)
    if (doc === undefined) return { id: currentId, text: '', status: 'saved' }
    return { id: currentId, text: doc.text, status: doc.status }
  }

  return { open, input, retry, view }
}

module.exports = { createEditor }
