// Headless single-user draft editor. One instance per page.
function createEditor(store) {
  const documents = new Map()
  let id = null
  let current = null

  function documentFor(key) {
    let doc = documents.get(key)
    if (!doc) {
      doc = {
        id: key,
        text: store.read(key),
        status: 'saved',
        revision: 0,
        writeInFlight: false
      }
      documents.set(key, doc)
    }
    return doc
  }

  function settle(doc, revision, succeeded) {
    doc.writeInFlight = false

    if (doc.revision !== revision) {
      // A newer edit arrived while this write was in flight. The old
      // success/failure must not decide the status of the newer draft.
      doc.status = 'saving'
      pump(doc)
    } else {
      doc.status = succeeded ? 'saved' : 'error'
    }
  }

  function pump(doc) {
    if (doc.writeInFlight || doc.status !== 'saving') return

    doc.writeInFlight = true
    const revision = doc.revision
    const snapshot = doc.text

    let operation
    try {
      operation = store.write(doc.id, snapshot)
    } catch (error) {
      settle(doc, revision, false)
      return
    }

    Promise.resolve(operation).then(
      () => settle(doc, revision, true),
      () => settle(doc, revision, false)
    )
  }

  function open(key) {
    id = key
    current = documentFor(key)
  }

  function input(value) {
    const doc = current
    doc.text = value
    doc.revision += 1
    doc.status = 'saving'
    pump(doc)
  }

  function retry() {
    const doc = current
    if (doc.status === 'error') {
      doc.status = 'saving'
      pump(doc)
    }
  }

  function view() {
    return {
      id,
      text: current ? current.text : '',
      status: current ? current.status : 'saved'
    }
  }

  return {open, input, retry, view}
}
module.exports = {createEditor}
