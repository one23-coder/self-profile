const images = import.meta.glob('../assets/records/*.png', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>

/** Sorted 01…08 artwork URLs shared by the deck, shelf and atmosphere. */
export const covers = Object.keys(images).sort().map(key => images[key]!)
