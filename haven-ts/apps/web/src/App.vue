<script setup lang="ts">
import { onUnmounted } from "vue";
import DSCharacter from "./components/DSCharacter.vue";
import { useCharacter } from "./stores/character";

const ds = useCharacter();
const reactions = [
  ["HAPPY", "happy", "wave"],
  ["SHY", "shy", "shy"],
  ["SURPRISED", "surprised", "surprised"],
  ["HAPPY", "happy", "happy_jump"],
] as const;
let nextReaction = 0;
let idleTimer: number | undefined;

function interact() {
  window.clearTimeout(idleTimer);
  const [state, face, motion] = reactions[nextReaction];
  nextReaction = (nextReaction + 1) % reactions.length;
  ds.perform(state, face, motion);
  idleTimer = window.setTimeout(
    () => ds.perform("IDLE", "neutral", "idle"),
    1800,
  );
}

onUnmounted(() => window.clearTimeout(idleTimer));
</script>

<template>
  <main>
    <button
      type="button"
      class="actor"
      aria-label="和 DS 互动"
      @click="interact"
    >
      <DSCharacter />
    </button>
  </main>
</template>
