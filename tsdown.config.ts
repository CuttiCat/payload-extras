import { defineConfig } from "tsdown"

export default defineConfig({
  entry: "./lib/index.ts",
  platform: "neutral",
  tsconfig: "./tsconfig.build.json",
  dts: true,
  // One file per module: with `sideEffects: false`, an app that imports only the relationship
  // helpers does not bundle `media.js` and the `mime` table behind it
  unbundle: true,
})
