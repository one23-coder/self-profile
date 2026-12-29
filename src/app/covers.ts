import { albums, sleevePath } from '@/data/after-class'

export const covers = albums.map(album => '/' + sleevePath(album.id))
