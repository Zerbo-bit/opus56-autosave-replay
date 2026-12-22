// Headless single-user draft editor. One instance per page.
function createEditor(store) {
  const docs = new Map()
  let activeId = null

  function load(key) {
    let state = docs.get(key)
    if (!state) {
      state = {
        id: key,
        text: store.read(key),
        status: 'saved',
        inFlight: null,
      }
      docs.set(key, state)
    }
    return state
  }

  function settle(state, op, ok) {
    if (state.inFlight !== op) return
    state.inFlight = null

    if (ok) {
      if (state.text === op.text) {
        state.status = 'saved'
      } else {
        state.status = 'saving'
        startWrite(state)
      }
    } else {
      if (state.text === op.text) {
        state.status = 'error'
      } else {
        state.status = 'saving'
        startWrite(state)
      }
    }
  }

  function startWrite(state) {
    if (state.inFlight) return

    state.status = 'saving'
    const op = { text: state.text }
    state.inFlight = op

    let pending
    try {
      pending = store.write(state.id, op.text)
    } catch {
      settle(state, op, false)
      return
    }

    Promise.resolve(pending).then(
      () => settle(state, op, true),
      () => settle(state, op, false)
    )
  }

  function open(key) {
    load(key)
    activeId = key
  }

  function input(value) {
    const state = docs.get(activeId)
    if (!state) return

    state.text = value
    if (state.inFlight) {
      state.status = 'saving'
    } else {
      startWrite(state)
    }
  }

  function retry() {
    const state = docs.get(activeId)
    if (state && state.status === 'error' && !state.inFlight) {
      startWrite(state)
    }
  }

  function view() {
    const state = docs.get(activeId)
    if (!state) return { id: activeId, text: '', status: 'saved' }
    return { id: state.id, text: state.text, status: state.status }
  }

  return { open, input, retry, view }
}
module.exports = { createEditor }
