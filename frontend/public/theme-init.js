(function () {
  var preference = null
  try { preference = localStorage.getItem('theme') } catch {}
  var dark = preference === 'dark' ||
    (preference !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.setAttribute('data-bs-theme', dark ? 'dark' : 'light')
})()
