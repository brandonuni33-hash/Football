// Runs before Three and Rapier. Keep a useful message even if the main bundle fails.
;(() => {
  const panel = document.getElementById('loading')
  let timer, closed = false, rendered = false
  const completed = new Set()
  const status = (message) => {
    if (closed || rendered) return
    panel.textContent = message
    clearTimeout(timer)
    timer = setTimeout(() => fail('Le chargement ne progresse plus. Vérifie ta connexion puis réessaie.'), 45000)
  }
  function fail(message) {
    if (closed) return
    clearTimeout(timer)
    closed = true
    panel.hidden = false
    panel.textContent = message
    const retry = document.createElement('button')
    retry.type = 'button'
    retry.textContent = 'Réessayer'
    retry.onclick = () => window.location.reload()
    panel.append(retry)
    const url = new URL(location.href)
    if (!url.searchParams.has('lite')) {
      const lite = document.createElement('button')
      lite.type = 'button'
      lite.textContent = 'Essayer la vue légère'
      url.searchParams.set('lite','1')
      lite.onclick = () => window.location.assign(url.href)
      panel.append(lite)
    }
    document.getElementById('viewport').setAttribute('aria-busy','false')
  }
  window.stpStartup = {
    status, fail,
    done(key) {
      completed.add(key)
      status(completed.size === 3 ? 'Préparation de la première image…' :
        'Chargement  '+completed.size+' / 3  ·  '+key)
    },
    ready() {
      if (rendered) return
      clearTimeout(timer)
      rendered = true
      closed = false
      panel.textContent = ''
      panel.hidden = true
      document.getElementById('viewport').setAttribute('aria-busy','false')
    },
  }
  window.addEventListener('error', (event) => {
    if(event.target instanceof HTMLScriptElement)fail('Le moteur n’a pas pu être téléchargé.')
    else if (!rendered && event.message) fail('Démarrage interrompu. '+event.message.slice(0,125))
  },true)
  if (typeof WebAssembly === 'undefined') fail('Le moteur physique nécessite WebAssembly. Ouvre ce lien dans Safari ou Chrome.')
  else status('Ouverture du moteur 3D…')
})()
