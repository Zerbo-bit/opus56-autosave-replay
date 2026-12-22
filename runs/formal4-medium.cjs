// Headless single-user draft editor. One instance per page.
function createEditor(store) {
  const docs = new Map();
  let current = null;

  function getDoc(key) {
    let doc = docs.get(key);
    if (!doc) {
      const initial = store.read(key);
      doc = {
        id: key,
        text: initial,
        persisted: initial,
        status: 'saved',
        inFlight: false
      };
      docs.set(key, doc);
    }
    return doc;
  }

  function pump(doc) {
    if (doc.inFlight || doc.status === 'error') return;

    if (doc.text === doc.persisted) {
      doc.status = 'saved';
      return;
    }

    doc.status = 'saving';
    doc.inFlight = true;
    const draft = doc.text;

    let request;
    try {
      request = store.write(doc.id, draft);
    } catch (err) {
      request = Promise.reject(err);
    }

    Promise.resolve(request).then(
      () => {
        doc.inFlight = false;
        doc.persisted = draft;

        if (doc.text === draft) {
          doc.status = 'saved';
        } else {
          doc.status = 'saving';
          pump(doc);
        }
      },
      () => {
        doc.inFlight = false;

        if (doc.text === draft) {
          doc.status = 'error';
        } else {
          doc.status = 'saving';
          pump(doc);
        }
      }
    );
  }

  function open(key) {
    current = getDoc(key);
  }

  function input(value) {
    if (!current) return;
    current.text = value;
    current.status = 'saving';
    pump(current);
  }

  function retry() {
    if (!current || current.status !== 'error') return;
    current.status = 'saving';
    pump(current);
  }

  function view() {
    if (!current) return {id: null, text: '', status: 'saved'};
    return {id: current.id, text: current.text, status: current.status};
  }

  return {open, input, retry, view};
}
module.exports = {createEditor}
