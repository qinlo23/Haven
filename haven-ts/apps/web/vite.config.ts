import { readFileSync } from "node:fs";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

const version = readFileSync(
  new URL("../../../VERSION", import.meta.url),
  "utf8",
).trim();
if (!/^(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}$/.test(version)) {
  throw new Error("VERSION 必须是单行主版本号.次版本号.修订号");
}

export default defineConfig({
  server: { proxy: { "/api": "http://127.0.0.1:3789" } },
  plugins: [
    vue(),
    {
      name: "haven-version",
      transformIndexHtml() {
        return [
          {
            tag: "meta",
            attrs: { name: "application-version", content: version },
          },
        ];
      },
    },
  ],
});
