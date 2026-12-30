/* CalcGineer Dev on the web (…/CalcGineer/dev/): the same address as the normal CalcGineer, so the same browser storage.
   Everything this page keeps gets the prefix cgdev: (its documents, settings, libraries, its open-in-another-tab
   lock), so it never reads or changes the normal CalcGineer's. Put in the page by build.py for a dev build only. */
(function () {
  var P = 'cgdev:';
  function wrap(s) {
    if (!s) return s;
    function own() { var ks = []; for (var i = 0; i < s.length; i++) { var k = s.key(i); if (k && k.indexOf(P) === 0) ks.push(k.slice(P.length)); } return ks; }
    var api = {
      getItem: function (k) { return s.getItem(P + k); },
      setItem: function (k, v) { s.setItem(P + k, v); },
      removeItem: function (k) { s.removeItem(P + k); },
      clear: function () { own().forEach(function (k) { s.removeItem(P + k); }); },
      key: function (i) { var ks = own(); return i >= 0 && i < ks.length ? ks[i] : null; }
    };
    return new Proxy(api, {
      get: function (t, p) { if (p === 'length') return own().length; if (p in t) return t[p]; if (typeof p !== 'string') return undefined; var v = s.getItem(P + p); return v === null ? undefined : v; },
      set: function (t, p, v) { s.setItem(P + p, String(v)); return true; },
      deleteProperty: function (t, p) { s.removeItem(P + p); return true; },
      has: function (t, p) { return p in t || s.getItem(P + p) !== null; },
      ownKeys: function () { return own(); },
      getOwnPropertyDescriptor: function (t, p) { var v = s.getItem(P + p); return v === null ? undefined : { value: v, enumerable: true, configurable: true, writable: true }; }
    });
  }
  ['localStorage', 'sessionStorage'].forEach(function (n) {
    try { var s = window[n]; Object.defineProperty(window, n, { value: wrap(s), configurable: true }); } catch (e) {}
  });
  try {
    var idb = window.indexedDB, open = idb.open.bind(idb), del = idb.deleteDatabase.bind(idb);
    idb.open = function (n, v) { return v === undefined ? open(P + n) : open(P + n, v); };
    idb.deleteDatabase = function (n) { return del(P + n); };
  } catch (e) {}
  try {
    var BC = window.BroadcastChannel;
    if (BC) window.BroadcastChannel = function (n) { return new BC(P + n); };
  } catch (e) {}
  try {
    var L = navigator.locks;
    if (L && L.request) { var req = L.request.bind(L); L.request = function (n) { var a = Array.prototype.slice.call(arguments); a[0] = P + n; return req.apply(null, a); }; }
  } catch (e) {}
})();
