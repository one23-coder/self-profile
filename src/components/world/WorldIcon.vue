<script setup lang="ts">
defineProps<{
  name: 'work' | 'about' | 'music' | 'contact' | 'page' | 'sun' | 'moon' | 'arrow' | 'spark' | 'car' | 'lamp' | 'search' | 'play' | 'pause' | 'prev' | 'next' | 'assistant' | 'volume' | 'volumeOff' | 'help' | 'refresh'
}>()
</script>

<template>
  <svg class="wi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <template v-if="name === 'work'">
      <path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.2h8A1.5 1.5 0 0 1 20.5 9.7v7.8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z" />
      <path d="M8 12h8M8 15h5" />
    </template>
    <template v-else-if="name === 'about'">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <circle cx="9" cy="11" r="2" />
      <path d="M6 16c.6-1.5 1.7-2.2 3-2.2s2.4.7 3 2.2M14.5 10h4M14.5 13.5h3" />
    </template>
    <template v-else-if="name === 'music'">
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M12 3.5c3 2 4.5 4.8 4.5 8.5M12 20.5c-3-2-4.5-4.8-4.5-8.5" />
    </template>
    <template v-else-if="name === 'contact'">
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" />
      <path d="M4 7.5l8 5.5 8-5.5" />
    </template>
    <template v-else-if="name === 'page'">
      <path d="M7 3.5h7l3.5 3.5v13.5H7z" />
      <path d="M14 3.5V7h3.5M10 11h5M10 14.5h5M10 18h3" />
    </template>
    <template v-else-if="name === 'sun'">
      <circle cx="12" cy="12" r="3.6" />
      <path d="M12 2.8v2.2M12 19v2.2M4.6 4.6L6.2 6.2M17.8 17.8l1.6 1.6M2.8 12H5M19 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
    </template>
    <template v-else-if="name === 'moon'">
      <path d="M19.5 14.2A8 8 0 0 1 9.8 4.5 8.2 8.2 0 1 0 19.5 14.2z" />
    </template>
    <template v-else-if="name === 'car'">
      <path d="M4 15.5h16M6 15.5l1.4-4.6A2 2 0 0 1 9.3 9.5h5.4a2 2 0 0 1 1.9 1.4L18 15.5" />
      <circle cx="7.5" cy="16.2" r="1.6" />
      <circle cx="16.5" cy="16.2" r="1.6" />
      <path d="M9.5 9.5V7.8h5v1.7" />
    </template>
    <template v-else-if="name === 'lamp'">
      <path d="M9 3.5h6l3 6H6z" />
      <path d="M12 9.5v5M8.5 20.5h7M10 17.5h4l1 3h-6z" />
    </template>
    <template v-else-if="name === 'spark'">
      <path d="M12 3.5l1.5 5 5 1.5-5 1.5-1.5 5-1.5-5-5-1.5 5-1.5z" />
    </template>
    <template v-else-if="name === 'search'">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </template>
    <template v-else-if="name === 'play'">
      <path d="M8 5.5v13l10-6.5z" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'pause'">
      <rect x="7" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.6" y="5.5" width="3.4" height="13" rx="1" fill="currentColor" stroke="none" />
    </template>
    <g v-else-if="name === 'assistant'">
      <path d="M20.6 12a8.7 8.7 0 0 1-8.9 8.6c-1.5 0-2.6-.2-3.9-.8l-4.5 1.1 1.2-4.5A8.6 8.6 0 0 1 12 3.3"/>
      <path fill="currentColor" stroke="none" d="M11.8 6.2Q12.5 11.4 17.6 12Q12.5 12.6 11.8 17.8Q11 12.6 6 12Q11 11.4 11.8 6.2Z"/>
      <path d="M18.6 2.5v5.6M15.8 5.3h5.6"/>
    </g>
    <template v-else-if="name === 'volume'">
      <path d="M4.5 9.5h3L11 6v12l-3.5-3.5h-3z" />
      <path d="M14.5 9a4.2 4.2 0 0 1 0 6M17 6.6a7.6 7.6 0 0 1 0 10.8" />
    </template>
    <template v-else-if="name === 'volumeOff'">
      <path d="M4.5 9.5h3L11 6v12l-3.5-3.5h-3z" />
      <path d="M15 9.5l4.5 5M19.5 9.5l-4.5 5" />
    </template>
    <template v-else-if="name === 'help'">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.4 9.4a2.7 2.7 0 1 1 4.2 2.3c-.9.6-1.6 1.1-1.6 2.2M12 17.1v.2" />
    </template>
    <template v-else-if="name === 'refresh'">
      <path d="M19.5 8.5A8 8 0 1 0 20 13.5" />
      <path d="M19.5 4v4.5H15" />
    </template>
    <template v-else-if="name === 'prev'">
      <path d="M7 6v12" />
      <path d="M18 6l-8 6 8 6z" fill="currentColor" stroke="none" />
    </template>
    <template v-else-if="name === 'next'">
      <path d="M17 6v12" />
      <path d="M6 6l8 6-8 6z" fill="currentColor" stroke="none" />
    </template>
    <template v-else>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </template>
  </svg>
</template>
