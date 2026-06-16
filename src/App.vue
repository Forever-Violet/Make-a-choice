<script lang="ts" setup>
import { onMounted, ref } from 'vue';
import Hello from './Hello/index.vue'
import Read from './Read/index.vue'
import Write from './Write/index.vue'
import Choose from './Choose/index.vue'

const route = ref('choose')
const enterAction = ref({})

onMounted(() => {
  // uTools 环境：注册进入/退出事件
  if (window.utools) {
    window.utools.onPluginEnter((action) => {
      route.value = action.code
      enterAction.value = action
    })
    window.utools.onPluginOut((isKill) => {
      route.value = ''
    })
  }
})
</script>

<template>
  <template v-if="route === 'hello'">
    <Hello :enterAction="enterAction"></Hello>
  </template>
  <template v-else-if="route === 'read'">
    <Read :enterAction="enterAction"></Read>
  </template>
  <template v-else-if="route === 'write'">
    <Write :enterAction="enterAction"></Write>
  </template>
  <template v-else>
    <Choose></Choose>
  </template>
</template>
