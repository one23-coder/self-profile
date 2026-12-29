import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './styles/tokens.css'
import './styles/global.css'
import './styles/edition.css'
import './styles/demo-compact.css'
import './styles/world.css'

/* Only arm the reveal animation when the bundle actually runs. */
document.documentElement.classList.add('js')

createApp(App).use(router).mount('#app')
