// Remembers where a visitor was on each page, for this browser tab only.
// Used by the stories and games so that going to another room and coming
// back picks up where you left off instead of resetting.
// Every page that loads this also counts as "visited" for the check marks
// shown on room labels in the 3D worlds.
const Progress = (function () {
  const page = location.pathname.split('/').pop() || 'index.html';
  const KEY = 'portfolio-progress:' + page;
  const VISITED = 'portfolio-visited';

  function read(key) {
    try { const v = sessionStorage.getItem(key); return v ? JSON.parse(v) : null; } catch (e) { return null; }
  }
  function write(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage blocked: skip */ }
  }

  const seen = read(VISITED);
  const list = Array.isArray(seen) ? seen : [];
  if (list.indexOf(page) < 0) { list.push(page); write(VISITED, list); }

  return {
    load: function () { return read(KEY); },
    save: function (state) { write(KEY, state); },
    clear: function () { try { sessionStorage.removeItem(KEY); } catch (e) { /* skip */ } }
  };
})();
