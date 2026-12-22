// Headless single-user draft editor. One instance per page.
function createEditor(store) {
  const documents = new Map()
  let currentId = null
  let currentDoc = null

  function getDocument(id) {
    let doc = documents.get(id)
    if (!doc) {
      doc = {
        text: store.read(id),
        status: 'saved',
        inFlight: null
      }
      documents.set(id, doc)
    }
    return doc
  }

  function startWrite(id, doc) {
    if (doc.inFlight) return

    const run = { text: doc.text }
    doc.inFlight = run
    doc.status = 'saving'

    let result
    try {
      result = store.write(id, run.text)
    } catch (err) {
      finishFailure(id, doc, run)
      return
    }

    Promise.resolve(result).then(
      () => finishSuccess(id, doc, run),
      () => finishFailure(id, doc, run)
    )
  }

  function finishSuccess(id, doc, run) {
    if (doc.inFlight !== run) return
    doc.inFlight = null

    if (doc.text === run.text) {
      doc.status = 'saved'
    } else {
      doc.status = 'saving'
      startWrite(id, doc)
    }
  }

  function finishFailure(id, doc, run) {
    if (doc.inFlight !== run) return
    doc.inFlight = null

    if (doc.text === run.text) {
      doc.status = 'error'
    } else {
      doc.status = 'saving'
      startWrite(id, doc)
    }
  }

  function open(key) {
    currentId = key
    currentDoc = getDocument(key)
  }

  function input(value) {
    if (!currentDoc) return

    currentDoc.text = value
    currentDoc.status = 'saving'

    if (!currentDoc.inFlight) {
      startWrite(currentId, currentDoc)
    }
  }

  function retry() {
    if (!currentDoc || currentDoc.status !== 'error' || currentDoc.inFlight) {
      return
    }

    currentDoc.status = 'saving'
    startWrite(currentId, currentDoc)
  }

  function view() {
    if (!currentDoc) {
      return { id: currentId, text: '', status: 'saved' }
    }

    return {
      id: currentId,
      text: currentDoc.text,
      status: currentDoc.status
    }
  }

  return { open, input, retry, view }
}

module.exports = { createEditor }
