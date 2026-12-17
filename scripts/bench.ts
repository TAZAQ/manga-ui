import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type * as Vue from 'vue';
import type * as kit from '../src/index.ts';
import { chromium } from '@playwright/test';

declare global {
  interface Window {
    kit: typeof kit;
    Vue: typeof Vue;
  }
}

const js = readFileSync('dist/vue-manga-ui.js');
const html = `<!doctype html><style>${readFileSync('dist/vue-manga-ui.css', 'utf8')}</style>
<script type="importmap">{"imports":{"vue":"/vue"}}</script>
<script type="module">import * as Vue from 'vue'; import * as kit from '/kit';
Object.assign(window, { Vue, kit }); kit.clock.paused = true; kit.setSeed(1);</script>
<div id="app"></div>`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await page.route('http://bench.local/', (route) => route.fulfill({ contentType: 'text/html', body: html }));
  await page.route('http://bench.local/vue', (route) => route.fulfill({ path: 'node_modules/vue/dist/vue.runtime.esm-browser.prod.js' }));
  await page.route('http://bench.local/kit', (route) => route.fulfill({ contentType: 'text/javascript', body: js }));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const metrics = async (): Promise<Map<string, number>> => new Map((await cdp.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value]));
  const reset = async (): Promise<void> => {
    await page.goto('http://bench.local/');
  };

  const resize = [];
  for (const overflow of ['visible', 'auto']) {
    for (const count of [1, 10, 30, 60, 100]) {
      await reset();
      await page.evaluate(({ count, overflow }) => {
        const { h, createApp } = window.Vue;
        createApp(() => h('div', { style: { width: '800px', height: '360px', overflow } }, Array.from({ length: count }, () => h(window.kit.MButton, null, () => 'Test')))).mount('#app');
      }, { count, overflow });
      assert.equal(await page.locator('canvas.m-back').count(), count);
      const samples: { ms: number; layouts: number; layoutMs: number }[] = [];
      for (let i = 0; i < 6; i++) {
        await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => { resolve(); }))));
        const before = await metrics();
        const ms = await page.evaluate(async () => {
          const start = performance.now();
          dispatchEvent(new Event('resize'));
          await window.Vue.nextTick();
          if (!document.body.offsetWidth) throw new Error('Empty page');
          return performance.now() - start;
        });
        const after = await metrics();
        const delta = (key: string): number => {
          const a = before.get(key);
          const b = after.get(key);
          assert(a !== undefined && b !== undefined);
          return b - a;
        };
        if (i) samples.push({ ms: +ms.toFixed(2), layouts: delta('LayoutCount'), layoutMs: +(1000 * delta('LayoutDuration')).toFixed(2) });
      }
      const median = (key: 'ms' | 'layouts' | 'layoutMs'): number => samples.map((s) => s[key]).sort((a, b) => a - b)[2] ?? NaN;
      resize.push({ overflow, count, ms: median('ms'), layouts: median('layouts'), layoutMs: median('layoutMs'), runs: samples.map((s) => s.ms) });
    }
  }

  await reset();
  const idleContexts = await page.evaluate(() => {
    const { h, createApp } = window.Vue;
    const { MButton, spawn, advance } = window.kit;
    const app = createApp(() => h('div', Array.from({ length: 100 }, () => h(MButton))));
    app.mount('#app');
    let calls = 0;
    for (const canvas of document.querySelectorAll<HTMLCanvasElement>('canvas.m-back')) {
      const context = canvas.getContext.bind(canvas);
      Object.defineProperty(canvas, 'getContext', {
        value(id: string) {
          calls++;
          return context(id);
        },
      });
    }
    spawn(2, () => undefined);
    for (let i = 0; i < 60; i++) advance(1 / 60);
    return calls;
  });

  await reset();
  const calendar = await page.evaluate(async () => {
    const { h, createApp, nextTick } = window.Vue;
    const { MCalendar, advance } = window.kit;
    let updates = 0;
    let formats = 0;
    const desc: TypedPropertyDescriptor<Intl.DateTimeFormat['format']> | undefined = Object.getOwnPropertyDescriptor(Intl.DateTimeFormat.prototype, 'format');
    const get = desc?.get;
    if (!get) throw new Error('Missing date formatter');
    Object.defineProperty(Intl.DateTimeFormat.prototype, 'format', {
      get(this: Intl.DateTimeFormat) {
        const format = get.call(this);
        return (day: Date) => {
          formats++;
          return format(day);
        };
      },
    });
    createApp(() => h(MCalendar, { modelValue: '2026-03-10', onVnodeUpdated: () => updates++ })).mount('#app');
    const picked = document.querySelector<HTMLButtonElement>('.day.picked');
    if (!picked || !formats) throw new Error('Calendar did not render');
    formats = 0;
    picked.click();
    for (let i = 0; i < 120; i++) {
      advance(1 / 60);
      await nextTick();
    }
    return { updates, formats };
  });

  await reset();
  const rating = await page.evaluate(async () => {
    const { h, createApp, ref, nextTick } = window.Vue;
    const { MRating, advance, clock, liveEffects } = window.kit;
    let updates = 0;
    const max = ref(5);
    createApp(() => h(MRating, { max: max.value, modelValue: max.value, onVnodeUpdated: () => updates++ })).mount('#app');
    max.value = 3;
    await nextTick();
    for (let i = 0; i < 240; i++) {
      if (i === 180) updates = 0;
      advance(1 / 60);
      await nextTick();
    }
    return { updates, busy: clock.busy, effects: liveEffects() };
  });

  await reset();
  const timerFrames = await page.evaluate(async () => {
    const frame = window.requestAnimationFrame.bind(window);
    let requests = 0;
    window.requestAnimationFrame = (fn) => {
      requests++;
      return frame(fn);
    };
    window.kit.clock.paused = false;
    window.kit.later(30_000, () => undefined);
    for (let i = 0; i < 30; i++) await new Promise((resolve) => frame(resolve));
    return requests;
  });

  await reset();
  const cleanup = [];
  for (let batch = 1; batch <= 6; batch++) {
    await page.evaluate(async () => {
      const { createApp, h, nextTick } = window.Vue;
      const { MButton, MDate, MRating, MTabs, advance } = window.kit;
      for (let i = 0; i < 20; i++) {
        const app = createApp(() => h('div', [h(MButton), h(MDate), h(MRating), h(MTabs, { tabs: ['a', 'b'] })]));
        app.mount('#app');
        await nextTick();
        app.unmount();
      }
      for (let i = 0; i < 100; i++) advance(1 / 60);
    });
    await cdp.send('HeapProfiler.collectGarbage');
    const { nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters');
    cleanup.push({ cycles: batch * 20, nodes, jsEventListeners, heapBytes: (await metrics()).get('JSHeapUsedSize') });
  }
  assert.deepEqual(errors, []);
  const sha256 = createHash('sha256').update(js).digest('hex');
  console.log(JSON.stringify({ chromium: browser.version(), vue: await page.evaluate(() => window.Vue.version), jsBytes: js.length, sha256, resize, idleContexts, calendar, rating, timerFrames, cleanup }, null, 2));
} finally {
  await browser.close();
}
