import { createRouter, createWebHashHistory } from 'vue-router'
import { projects } from '@/data/products'

// The island is the only public view. Preserve old bookmarks for the three products.
export default createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/home', name: 'home', component: () => import('@/views/WorldView.vue') },
    { path: '/classic', redirect: to => to.hash === '#collection' ? '/home?open=music' : '/home' },
    { path: '/about', redirect: '/home?open=about' },
    { path: '/projects/:id?', alias: '/work/:id?', redirect: to => {
      const product = projects.find(p => p.id === to.params.id)
      return { name:'home', query:{ open:'work', project:product?.id ?? projects[0]!.id } }
    } },
    { path: '/:pathMatch(.*)*', redirect: '/home' },
  ],
})
