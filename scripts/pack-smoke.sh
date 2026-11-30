#!/usr/bin/env bash
# Package test: install the packed tarball into a fresh Vue app the way a user would, then typecheck and build it.
# Catches broken exports, missing files and broken .d.ts that tests inside the repo cannot see.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
tgz=$(cd "$root" && npm pack --silent --pack-destination "$work" | tail -1)
cd "$work"
cat > package.json <<'JSON'
{ "name": "smoke", "private": true, "type": "module" }
JSON
npm i --silent --no-audit --no-fund "./$tgz" vue@^3.5 vite@^8 @vitejs/plugin-vue@^6 vue-tsc@^3 typescript@~6.0.3
mkdir src
cat > src/App.vue <<'VUE'
<script setup lang="ts">
import { ref, useTemplateRef } from 'vue';
import { MButton, burst, type ButtonExpose } from 'vue-manga-ui';
const on = ref(false);
const n = ref(3);
const btn = useTemplateRef<ButtonExpose>('btn');
burst(0, 0, { r: 10 });
</script>
<template>
  <MButton ref="btn" variant="secondary" @click="btn?.done()">Go</MButton>
  <m-toggle v-model="on" label="x" />
  <m-rating v-model="n" />
</template>
VUE
cat > src/main.ts <<'TS'
import { createApp } from 'vue';
import MangaUi from 'vue-manga-ui';
import 'vue-manga-ui/style.css';
import 'vue-manga-ui/font.css';
import App from './App.vue';
createApp(App).use(MangaUi).mount('#app');
TS
cat > tsconfig.json <<'JSON'
{ "compilerOptions": { "strict": true, "module": "ESNext", "moduleResolution": "Bundler", "target": "ES2022", "lib": ["ES2022", "DOM"], "types": ["vite/client"], "noEmit": true, "skipLibCheck": false }, "vueCompilerOptions": { "strictTemplates": true }, "include": ["src"] }
JSON
echo '<div id="app"></div><script type="module" src="/src/main.ts"></script>' > index.html
echo "import vue from '@vitejs/plugin-vue'; export default { plugins: [vue()] };" > vite.config.js
npx vue-tsc --noEmit
npx vite build --logLevel warn
test -f node_modules/vue-manga-ui/dist/meta.json
ls dist/assets/*.woff >/dev/null # font.css resolved and the font was bundled
# the published types must not import CSS: a TypeScript setup without Vite's *.css declarations can't resolve it
if grep -rqE "import ['\"][^'\"]+\.css['\"]" node_modules/vue-manga-ui/dist/types; then echo "dist/types imports CSS"; exit 1; fi
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | npx --no -p vue-manga-ui vue-manga-ui-mcp | grep -q get_component
echo "pack smoke: OK ($tgz)"
