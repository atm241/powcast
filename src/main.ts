import './style.css'
import { registerSW } from 'virtual:pwa-register'
import { dashboard, editView } from './views/dashboard'
import { resortView } from './views/resort'
import { installTooltip } from './lib/charts'

const app = document.getElementById('app')!

function route() {
  const h = location.hash.replace(/^#\/?/, '')
  scrollTo(0, 0)
  if (h.startsWith('r/')) resortView(app, h.slice(2))
  else if (h === 'edit') editView(app)
  else dashboard(app)
}

addEventListener('hashchange', route)
installTooltip()
route()
registerSW({ immediate: true })
