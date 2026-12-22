// Prüft Adressen über ihre zerlegten Teile statt über den Textanfang:
// "http://localhost:4319@fremd.example/" beginnt wie Studymanabu, führt aber woandershin.

function parse(url) { try { return new URL(url); } catch { return null; } }

/** Gehört die Adresse wirklich zu Studymanabu? */
function isOwn(url, origin) {
  const u = parse(url);
  return !!u && u.origin === origin && !u.username && !u.password;
}

/** Nur Web- und Mail-Adressen dürfen an das Betriebssystem weitergereicht werden. */
function isSafeExternal(url) {
  const u = parse(url);
  return !!u && ['http:', 'https:', 'mailto:'].includes(u.protocol);
}

module.exports = { isOwn, isSafeExternal };
