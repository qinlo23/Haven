<script setup lang="ts">
import { ref } from "vue";
import { Mic, Send, Square } from "lucide-vue-next";
import { useChat } from "../stores/chat";
const chat = useChat();
const text = ref("");
const hint = ref(false);
function send() {
  if (!text.value.trim() || chat.busy) return;
  chat.talk(text.value.trim());
  text.value = "";
}
function key(e: KeyboardEvent) {
  if (!e.shiftKey && !e.isComposing) {
    e.preventDefault();
    send();
  }
}
</script>
<template>
  <form @submit.prevent="send">
    <span class="hint" v-if="hint">语音将在接入后端后开放</span>
    <button
      type="button"
      aria-label="语音输入（尚未开放）"
      @click="hint = !hint"
      @blur="hint = false"
    >
      <Mic />
    </button>
    <textarea
      v-model="text"
      rows="1"
      placeholder="和 DS 说点什么吧…"
      aria-label="消息"
      @keydown.enter="key"
    />
    <button
      v-if="chat.busy"
      type="button"
      class="send"
      aria-label="停止生成"
      @click.prevent="chat.stop"
    >
      <Square fill="white" :size="17" />
    </button>
    <button v-else class="send" aria-label="发送"><Send :size="22" /></button>
  </form>
</template>
