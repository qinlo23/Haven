import { defineStore } from "pinia";
import { ref } from "vue";
import { useCharacter } from "./character";
import { reply, taps } from "../services/mock";
export const useChat = defineStore("chat", () => {
  const ds = useCharacter();
  const greeting = "嗨，我是 DS！今天过得怎么样呀？";
  const message = ref(greeting),
    user = ref(""),
    busy = ref(false);
  let timer: number,
    count = 0;
  function stop() {
    clearTimeout(timer);
    busy.value = false;
    user.value = "";
    message.value ||= "我在听～";
    ds.perform("IDLE", "neutral", "idle");
  }
  function talk(text = "") {
    if (busy.value) return;
    clearTimeout(timer);
    const [state, face, motion, line] = text
      ? reply(text)
      : taps[count++ % taps.length];
    busy.value = true;
    user.value = text;
    message.value = "";
    ds.perform("THINKING", "thinking", "tilt_head");
    timer = window.setTimeout(
      () => {
        ds.perform("SPEAKING", face, motion);
        const type = () => {
          message.value += line[message.value.length];
          if (message.value.length < line.length)
            timer = window.setTimeout(type, 65);
          else {
            busy.value = false;
            user.value = "";
            ds.state = state;
            timer = window.setTimeout(stop, 2400);
          }
        };
        type();
      },
      text ? 750 : 100,
    );
  }
  return { message, user, busy, stop, talk };
});
