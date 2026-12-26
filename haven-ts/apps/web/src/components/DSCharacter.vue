<script setup lang="ts">
import { ref } from "vue";
import { useCharacter } from "../stores/character";
import { useAnimation } from "./useAnimation";
const ds = useCharacter();
const root = ref<SVGSVGElement>();
useAnimation(root);
const hair = "M0 632L207 621L290 871L203 981L232 1040L227 1080H0Z";
const tail =
  "M810 1082Q952 1083 875 1002L913 945Q979 952 1004 812L1100 783V1190H810Z";
const eyes =
  "M325 546L350 515L367 487L400 480L432 490L465 527L468 584L415 597L370 587L342 565Z M570 525L600 488L646 478L682 505L708 543L682 571L656 589L612 597L570 581Z";
const mouth = "M478 600H558V665H478Z";
</script>
<template>
  <svg ref="root" viewBox="0 -36 1081 1466" aria-label="DS 鲸鱼娘">
    <defs>
      <image id="portrait" href="/ds.png" width="1081" height="1455" />
      <clipPath id="base">
        <path
          clip-rule="evenodd"
          :d="'M-10 -10H1120V1460H-10Z ' + hair + ' ' + tail"
        />
      </clipPath>
      <clipPath id="curl">
        <path
          transform="translate(212 785) scale(1.08 1.045) translate(-212 -785)"
          :d="hair"
        />
      </clipPath>
      <clipPath id="fin">
        <path
          transform="translate(892 966) scale(1.08) translate(-892 -966)"
          :d="tail"
        />
      </clipPath>
      <clipPath id="lashes"><path :d="eyes" /></clipPath>
      <clipPath id="lips"><path :d="mouth" /></clipPath>
      <clipPath id="sleeve">
        <ellipse
          cx="375"
          cy="823"
          rx="48"
          ry="65"
          transform="rotate(37 375 823)"
        />
      </clipPath>
      <radialGradient id="cheek">
        <stop stop-color="#ff7787" stop-opacity=".55" />
        <stop offset="1" stop-color="#ff8596" stop-opacity="0" />
      </radialGradient>
    </defs>
    <g class="body">
      <g class="head">
        <g class="tail"><use href="#portrait" clip-path="url(#fin)" /></g>
        <g class="locks"><use href="#portrait" clip-path="url(#curl)" /></g>
        <use href="#portrait" clip-path="url(#base)" />
        <g class="wave"><use href="#portrait" clip-path="url(#sleeve)" /></g>
        <path :d="eyes" fill="#fff3ed" />
        <g v-show="ds.face !== 'happy' && ds.face !== 'shy'" class="eyes">
          <g class="look"><use href="#portrait" clip-path="url(#lashes)" /></g>
        </g>
        <g
          class="closed"
          :class="{ smiling: ['happy', 'shy'].includes(ds.face) }"
          opacity="0"
          stroke="#352943"
          stroke-width="13"
          stroke-linecap="round"
          fill="none"
        >
          <path d="M354 558Q403 499 451 555M582 555Q630 499 679 558" />
        </g>
        <g v-if="ds.face === 'shy'" fill="url(#cheek)">
          <ellipse
            v-for="x in [396, 640]"
            :key="x"
            :cx="x"
            cy="620"
            rx="68"
            ry="40"
          />
        </g>
        <path :d="mouth" fill="#fff6f1" />
        <path
          v-if="ds.face === 'sad' || ds.face === 'thinking'"
          :d="ds.face === 'sad' ? 'M490 638Q518 610 546 638' : 'M500 633H534'"
          stroke="#985963"
          stroke-width="6"
          fill="none"
          stroke-linecap="round"
        />
        <ellipse
          v-else-if="ds.face === 'surprised'"
          cx="518"
          cy="632"
          rx="18"
          ry="23"
          fill="#f4a6ad"
          stroke="#844759"
          stroke-width="5"
        />
        <g v-else :class="{ talking: ds.animate && ds.state === 'SPEAKING' }">
          <use href="#portrait" clip-path="url(#lips)" />
        </g>
      </g>
    </g>
  </svg>
</template>
<style scoped>
.smiling {
  opacity: 1 !important;
}
.talking {
  transform-box: view-box;
  transform-origin: 518px 632px;
  animation: speak 0.17s infinite alternate;
}
@keyframes speak {
  to {
    transform: scaleY(0.35);
  }
}
</style>
