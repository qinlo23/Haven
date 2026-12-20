import { defineStore } from "pinia";
import type { Motion, Expression, State } from "../live2d/driver";
export const useCharacter = defineStore("character", {
  state: () => ({
    state: "IDLE" as State,
    face: "neutral" as Expression,
    motion: "idle" as Motion,
    sequence: 0,
    animate: true,
  }),
  actions: {
    perform(state: State, face: Expression, motion: Motion) {
      this.state = state;
      this.face = face;
      this.motion = motion;
      this.sequence++;
    },
  },
});
