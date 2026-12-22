// Headless single-user draft editor. One instance per page.
function createEditor(store) {
  let id = null, text = '', status = 'saved'
  function open(key) {
    id = key
    text = store.read(id)
    status = 'saved'
  }
  async function save() {
    status = 'saving'
    try {
      await store.write(id, text)
      status = 'saved'
    } catch {
      status = 'error'
    }
  }
  function input(value) {
    text = value
    void save()
  }
  function retry() {
    if (status === 'error') void save()
  }
  function view() {
    return {id, text, status}
  }
  return {open, input, retry, view}
}
module.exports = {createEditor}
