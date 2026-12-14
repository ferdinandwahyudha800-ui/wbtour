import { defineStore } from 'pinia'
import { ref } from 'vue'

// Toast global sederhana; dirender sekali di App.vue.
export const useToastStore = defineStore('toast', () => {
  const message = ref('')
  const visible = ref(false)
  let timer = null

  function showToast(msg) {
    message.value = msg
    visible.value = true
    clearTimeout(timer)
    timer = setTimeout(() => { visible.value = false }, 2600)
  }

  return { message, visible, showToast }
})
