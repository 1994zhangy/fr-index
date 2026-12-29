// The game exports saves via blob links and postcards via PNG data URLs.
(() => {
  const click = HTMLAnchorElement.prototype.click
  function send(ext, data) {
    if (window.SeaExport) window.SeaExport.save(ext, data)
    else window.webkit.messageHandlers.seaExport.postMessage({ ext, data })
  }
  HTMLAnchorElement.prototype.click = function () {
    if (this.download.endsWith('.png') && this.href.startsWith('data:image/png;base64,')) {
      send('png', this.href.split(',')[1])
    } else if (this.download.endsWith('.json') && this.href.startsWith('blob:')) {
      fetch(this.href).then(r => r.blob()).then(blob => {
        const reader = new FileReader()
        reader.onload = () => send('json', reader.result.split(',')[1])
        reader.readAsDataURL(blob)
      })
    } else click.call(this)
  }
})()
