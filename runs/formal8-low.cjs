'use strict'

// Headless single-user draft editor. One instance per page.
function createEditor(store) {
  const documents = new Map()
  let current = null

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

  function pump(doc) {
    if (doc.writing || doc.status !== 'saving') return

    const draft = doc.text
    doc.writing = true

    let request
    try {
      request = store.write(doc.id, draft)
    } catch (error) {
      request = Promise.reject(error)
    }

    Promise.resolve(request).then(
      () => settle(doc, draft, true),
      () => settle(doc, draft, false)
    )
  }

  function settle(doc, draft, ok) {
    doc.writing = false

    if (doc.text === draft) {
      doc.status = ok ? 'saved' : 'error'
      return
    }

    // A newer edit arrived while this request was in flight. Whether this
    // older request succeeded or failed, the newer draft still needs saving.
    doc.status = 'saving'
    pump(doc)
  }

  function open(id) {
    current = getDocument(id)
  }

  function input(value) {
    if (!current) return
    current.text = value
    current.status = 'saving'
    pump(current)
  }

  function retry() {
    if (!current || current.status !== 'error') return
    current.status = 'saving'
    pump(current)
  }

  function view() {
    if (!current) return { id: null, text: '', status: 'saved' }
    return { id: current.id, text: current.text, status: current.status }
  }

  return { open, input, retry, view }
}

module.exports = { createEditor }
