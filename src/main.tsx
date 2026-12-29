import '@fontsource/pirata-one/latin-400.css'
import '@fontsource/cabin/latin-500.css'
import '@fontsource/cabin/latin-700.css'
import './style.css'
import { render } from 'preact'
import { registerSW } from 'virtual:pwa-register'
import { App } from './ui/App'
import { init, setUpdate } from './store'

const update = registerSW({ onNeedRefresh: () => setUpdate(() => update(true)) })
render(<App />, document.getElementById('app')!)
init()
