import { mount } from '@vue/test-utils';
import { createApp, defineComponent, h, nextTick } from 'vue';
import { describe, expect, it } from 'vitest';
import MangaUi, { liveEffects, MButton, MCheckbox, MDate, MInput, MProgress, MRadio, MRating, MSlider, MTabs, MToast, MToggle, MTooltip } from '../src/index.ts';
import { run as tick } from './setup.ts';

/** Step the clock, then let Vue flush the re-render. */
async function run(seconds: number): Promise<void> {
  await nextTick();
  tick(seconds);
  await nextTick();
}

const attach = { attachTo: document.body };

describe('plugin', () => {
  it('registers every component under its M* name', () => {
    const app = createApp({ render: () => null });
    app.use(MangaUi);
    const names = ['MButton', 'MCheckbox', 'MDate', 'MInput', 'MProgress', 'MRadio', 'MRating', 'MSlider', 'MTabs', 'MToast', 'MToggle', 'MTooltip'];
    for (const name of names) expect(app.component(name), name).toBeTruthy();
  });
});

describe('MButton', () => {
  it('passes attrs and clicks through to the native button and throws an impact', async () => {
    let clicks = 0;
    const w = mount(MButton, { ...attach, slots: { default: 'Go' }, attrs: { 'aria-label': 'Go now', onClick: () => clicks++ } });
    const b = w.get('button');
    expect(b.attributes('aria-label')).toBe('Go now');
    expect(b.attributes('type')).toBe('button');
    await b.trigger('pointerdown', { button: 0 });
    await b.trigger('click');
    expect(clicks).toBe(1);
    expect(b.classes()).toContain('inv');
    expect(liveEffects()).toBeGreaterThan(5);
    await run(0.3);
    await nextTick();
    expect(b.classes()).not.toContain('inv');
    w.unmount();
  });
  it('done() lands a check that goes after hold', async () => {
    const w = mount(MButton, attach);
    (w.vm as unknown as { done: (h: number) => void }).done(0.5);
    await run(0.3);
    expect(Number(w.get('button').element.style.getPropertyValue('--ok'))).toBeGreaterThan(0.5);
    await run(1.5);
    expect(Number(w.get('button').element.style.getPropertyValue('--ok'))).toBeLessThan(0.05);
    w.unmount();
  });
  it('secondary is quiet and disabled does not anticipate', async () => {
    const w = mount(MButton, { ...attach, props: { variant: 'secondary' } });
    expect(w.find('canvas').exists()).toBe(false);
    expect(w.find('svg').exists()).toBe(false);
    await w.get('button').trigger('click');
    expect(w.get('button').classes()).not.toContain('inv');
    const d = mount(MButton, { ...attach, props: { disabled: true } });
    await d.get('button').trigger('pointerdown', { button: 0 });
    expect(d.get('button').attributes('disabled')).toBeDefined();
    w.unmount();
    d.unmount();
  });
});

describe('value controls', () => {
  it('MToggle is a switch bound with v-model', async () => {
    const w = mount(MToggle, { ...attach, props: { label: 'Wi-Fi', name: 'wifi', modelValue: false, 'onUpdate:modelValue': (v: boolean) => w.setProps({ modelValue: v }) } });
    const input = w.get('input');
    expect(input.attributes('role')).toBe('switch');
    expect(input.attributes('name')).toBe('wifi');
    await input.setValue(true);
    expect(w.props('modelValue')).toBe(true);
    await run(1);
    expect(Number(w.get('.track').attributes('style')?.match(/--p: ([\d.]+)/)?.[1])).toBeCloseTo(1, 1);
    w.unmount();
  });
  it('MCheckbox ticks and submits its value', async () => {
    const w = mount(MCheckbox, { ...attach, props: { value: 'yes', 'onUpdate:modelValue': (v: boolean) => w.setProps({ modelValue: v }) }, slots: { default: 'Remember me' } });
    expect(w.text()).toContain('Remember me');
    expect(w.get('input').attributes('value')).toBe('yes');
    await w.get('input').setValue(true);
    expect(w.props('modelValue')).toBe(true);
    expect(liveEffects()).toBeGreaterThan(0);
    w.unmount();
  });
  it('MRadio picks one option and shares a generated name', async () => {
    const options = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
      { value: 'c', label: 'C', disabled: true },
    ];
    const w = mount(MRadio, { ...attach, props: { options, label: 'Plan', modelValue: 'a', 'onUpdate:modelValue': (v: string) => w.setProps({ modelValue: v }) } });
    const radios = w.findAll('input');
    expect(new Set(radios.map((r) => r.attributes('name'))).size).toBe(1);
    expect(radios[2]?.attributes('disabled')).toBeDefined();
    expect(w.get('legend').text()).toBe('Plan');
    await radios[1]?.setValue(true);
    expect(w.props('modelValue')).toBe('b');
    await run(1);
    expect(w.findAll('.dot').map((d) => d.attributes('style'))).toEqual(['--s: 0;', '--s: 1;', '--s: 0;']);
    w.unmount();
  });
  it('MSlider maps the value onto the rail and slashes on release', async () => {
    const w = mount(MSlider, { ...attach, props: { min: 0, max: 200, unit: '%', label: 'Vol', modelValue: 50, 'onUpdate:modelValue': (v: number) => w.setProps({ modelValue: v }) } });
    expect(w.get('output').text()).toBe('50%');
    expect(w.get('input').attributes('aria-label')).toBe('Vol');
    await w.get('input').setValue('150');
    expect(w.props('modelValue')).toBe(150);
    await run(2);
    expect(w.get('.rail').attributes('style')).toContain('--p: 0.75');
    await w.get('input').trigger('change');
    expect(liveEffects()).toBeGreaterThan(0);
    w.unmount();
  });
  it('MInput forwards attrs and kicks dust on input', async () => {
    const w = mount(MInput, { ...attach, props: { label: 'Name', type: 'email' }, attrs: { autocomplete: 'email' } });
    const input = w.get('input');
    expect(input.attributes('autocomplete')).toBe('email');
    expect(input.attributes('type')).toBe('email');
    await input.setValue('hi');
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['hi']);
    expect(liveEffects()).toBeGreaterThan(0);
    w.unmount();
  });
  it('MDate keeps the value as YYYY-MM-DD, forwards attrs and stamps a picked date', async () => {
    const w = mount(MDate, {
      ...attach,
      props: { label: 'Due', min: '2026-01-01', max: '2026-12-31', name: 'due', modelValue: '2026-06-15', 'onUpdate:modelValue': (v: string) => w.setProps({ modelValue: v }) },
      attrs: { required: '' },
    });
    const input = w.get('input');
    expect(input.attributes()).toMatchObject({ type: 'date', min: '2026-01-01', max: '2026-12-31', name: 'due', required: '' });
    expect(w.get('label').text()).toBe('Due');
    expect((input.element as HTMLInputElement).value).toBe('2026-06-15');
    await input.setValue('2026-12-31');
    expect(w.props('modelValue')).toBe('2026-12-31');
    await input.trigger('change');
    expect(liveEffects()).toBeGreaterThan(0);
    await run(0.05);
    expect(input.attributes('style')).not.toBe('--s: 1;');
    await run(2);
    expect(input.attributes('style')).toBe('--s: 1;');
    expect(liveEffects()).toBe(0);
    await input.setValue('');
    await input.trigger('change');
    expect(w.props('modelValue')).toBe('');
    expect(liveEffects()).toBeGreaterThan(0);
    w.unmount();
  });
  it('MRating pops stars in one after another and bursts on full marks', async () => {
    const w = mount(MRating, { ...attach, props: { max: 3, 'onUpdate:modelValue': (v: number) => w.setProps({ modelValue: v }) } });
    const radios = w.findAll('input');
    expect(radios.map((r) => r.attributes('aria-label'))).toEqual(['1 of 3', '2 of 3', '3 of 3']);
    await radios[2]?.setValue(true);
    expect(w.props('modelValue')).toBe(3);
    await run(0.01);
    const early = w.findAll('.full').map((p) => p.attributes('style'));
    expect(early[2]).toContain('scale(0)');
    await run(1.5);
    expect(w.findAll('.full').every((p) => p.attributes('style')?.includes('scale(1)'))).toBe(true);
    w.unmount();
  });
});

describe('MTabs', () => {
  const host = defineComponent({
    data: () => ({ i: 0 }),
    render() {
      return h(MTabs, { tabs: ['One', 'Two', 'Three'], label: 'Sections', modelValue: this.i, 'onUpdate:modelValue': (v: number) => (this.i = v) }, { default: ({ tab }: { tab: string }) => `Panel ${tab}` });
    },
  });
  it('follows the ARIA tabs pattern with arrow keys, Home and End', async () => {
    const w = mount(host, attach);
    const tabs = (): string[] => w.findAll('[role=tab]').map((t) => `${t.attributes('aria-selected') ?? ''}/${t.attributes('tabindex') ?? ''}`);
    expect(w.get('[role=tablist]').attributes('aria-label')).toBe('Sections');
    expect(tabs()).toEqual(['true/0', 'false/-1', 'false/-1']);
    expect(w.get('[role=tabpanel]').text()).toBe('Panel One');
    await w.get('[role=tablist]').trigger('keydown', { key: 'ArrowLeft' });
    expect(tabs()[2]).toBe('true/0');
    expect(document.activeElement?.textContent.trim()).toBe('Three');
    await w.get('[role=tablist]').trigger('keydown', { key: 'Home' });
    await w.get('[role=tablist]').trigger('keydown', { key: 'ArrowRight' });
    expect(w.get('[role=tabpanel]').text()).toBe('Panel Two');
    await w.get('[role=tablist]').trigger('keydown', { key: 'End' });
    expect(tabs()[2]).toBe('true/0');
    await w.get('[role=tablist]').trigger('keydown', { key: 'x' });
    await w.findAll('[role=tab]')[0]?.trigger('click');
    expect(w.get('[role=tabpanel]').text()).toBe('Panel One');
    await run(1);
    w.unmount();
  });
});

describe('MProgress', () => {
  it('reports progress and emits done once per run', async () => {
    const w = mount(MProgress, { ...attach, props: { label: 'Upload', value: 0 } });
    const bar = w.get('[role=progressbar]');
    expect(bar.attributes('aria-label')).toBe('Upload');
    await w.setProps({ value: 0.4 });
    expect(bar.attributes('aria-valuenow')).toBe('40');
    await run(1);
    await w.setProps({ value: 1 });
    await w.setProps({ value: 1.5 });
    expect(w.emitted('done')).toHaveLength(1);
    await w.setProps({ value: 0 });
    await w.setProps({ value: 1 });
    expect(w.emitted('done')).toHaveLength(2);
    w.unmount();
  });
});

describe('MToast', () => {
  it('shows a message in a live region and leaves after duration', async () => {
    const w = mount(MToast, { ...attach, props: { duration: 1 } });
    const vm = w.vm as unknown as { show: (t: string) => void; hide: () => void };
    expect(w.get('[role=status]').attributes('aria-live')).toBe('polite');
    vm.show('Saved');
    await nextTick();
    expect(w.get('.card').text()).toBe('Saved');
    expect(w.get('.card').isVisible()).toBe(true);
    await run(2.5);
    await nextTick();
    expect(w.get('.card').isVisible()).toBe(false);
    w.unmount();
  });
  it('a second show restarts the timer', async () => {
    const w = mount(MToast, { ...attach, props: { duration: 1 } });
    const vm = w.vm as unknown as { show: (t: string) => void };
    vm.show('One');
    await run(0.8);
    vm.show('Two');
    await run(0.8);
    await nextTick();
    expect(w.get('.card').text()).toBe('Two');
    expect(w.get('.card').isVisible()).toBe(true);
    w.unmount();
  });
});

describe('MTooltip', () => {
  it('opens on focus and hover, closes on Escape, and describes its button', async () => {
    const w = mount(MTooltip, { ...attach, props: { text: 'Helpful hint!' } });
    const btn = w.get('button');
    const tip = w.get('[role=tooltip]');
    expect(btn.attributes('aria-describedby')).toBe(tip.attributes('id'));
    expect(btn.attributes('aria-label')).toBe('Help');
    await btn.trigger('focus');
    expect(tip.classes()).toContain('open');
    await w.trigger('keydown', { key: 'Escape' });
    expect(tip.classes()).not.toContain('open');
    await w.trigger('pointerenter');
    expect(tip.classes()).toContain('open');
    await w.trigger('pointerleave');
    await btn.trigger('click');
    expect(tip.classes()).toContain('open');
    w.unmount();
  });
});
