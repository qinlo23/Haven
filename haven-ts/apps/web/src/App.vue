<script setup lang="ts">
import { ref, onUnmounted } from "vue";
import { Settings2, Maximize, Minimize } from "lucide-vue-next";
import CharacterEffects from "./components/CharacterEffects.vue";
import DSCharacter from "./components/DSCharacter.vue";
import ChatInput from "./components/ChatInput.vue";
import { useChat } from "./stores/chat";
import { useCharacter } from "./stores/character";
const chat = useChat(),
  ds = useCharacter();
const settings = ref(false),
  full = ref(false);
const canFull = document.fullscreenEnabled;
function toggleFull() {
  return full.value
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
}
function sync() {
  full.value = !!document.fullscreenElement;
}
document.addEventListener("fullscreenchange", sync);
onUnmounted(() => {
  chat.stop();
  document.removeEventListener("fullscreenchange", sync);
});
</script>
<template>
  <main @keydown.esc="settings = false" @click="settings = false">
    <CharacterEffects v-if="ds.animate" />
    <header>
      <svg width="51" height="44" viewBox="0 0 58 50" fill="#426fc8">
        <path
          d="M3 29C3 15 22 10 34 21Q49 34 49 18Q39 17 40 8Q49 9 51 13Q53 7 58 7Q60 16 53 19Q51 47 19 43Q2 41 3 29"
        />
        <circle fill="white" cx="14" cy="27" r="2.4" />
        <path
          stroke="white"
          fill="none"
          stroke-width="2"
          d="M4 32Q12 36 19 32"
        />
        <path d="M20 12Q6 4 14 3Q19 3 20 12M23 12Q23 0 31 2Q35 5 23 12" />
      </svg>
      <strong>DS</strong
      ><small
        ><i />{{
          chat.busy ? (chat.message ? "说话中" : "思考中") : "陪伴中"
        }}</small
      >
      <div class="tools" @click.stop>
        <button aria-label="设置" @click="settings = !settings">
          <Settings2 />
        </button>
        <button v-if="canFull" aria-label="切换全屏" @click="toggleFull">
          <Minimize v-if="full" /><Maximize v-else />
        </button>
        <section v-if="settings">
          <label>角色动画 <input type="checkbox" v-model="ds.animate" /></label>
          <p>{{ chat.mock ? "本地演示 · Mock" : "Haven · 本地服务" }}</p>
        </section>
      </div>
    </header>
    <div class="scene">
      <div class="bubble" aria-live="polite">
        {{ chat.message || "思考中…" }}
      </div>
      <button class="actor" aria-label="和 DS 互动" @click="chat.talk()">
        <DSCharacter />
      </button>
    </div>
    <div class="user" v-if="chat.user">{{ chat.user }}</div>
    <ChatInput />
  </main>
</template>
