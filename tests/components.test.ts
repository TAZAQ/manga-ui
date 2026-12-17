import { mount, type DOMWrapper, type VueWrapper } from '@vue/test-utils';
import { createApp, defineComponent, h, nextTick } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import * as kit from '../src/index.ts';
import MangaUi, { clock, dialog, liveEffects, MButton, MCalendar, MCheckbox, MDate, MDialog, MDivider, MInput, MModal, MProgress, MRadio, MRating, MSlider, MTabs, MToast, MToggle, MTooltip } from '../src/index.ts';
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
    const names = Object.keys(kit).filter((k) => /^M[A-Z]/.test(k));
    expect(names).toContain('MDivider');
    for (const name of names) expect(app.component(name), name).toBeTruthy();
  });
});

describe('MButton', () => {
  it('measures a shared scroller once per resize and fits both back layers', () => {
    const w = mount({ render: () => h('div', { style: { overflowX: 'auto', overflowY: 'auto' } }, [h(MButton), h(MButton)]) }, attach);
    const box = w.get<HTMLElement>('div').element;
    const canvases = w.findAll('canvas').map((c) => c.element);
    for (const wrap of w.findAll<HTMLElement>('.m-button-wrap')) {
      wrap.element.style.overflowX = 'visible';
      wrap.element.style.overflowY = 'visible';
    }
    const width = vi.spyOn(box, 'scrollWidth', 'get').mockImplementation(() => {
      expect(canvases.every((c) => c.style.display === 'none')).toBe(true);
      return 100;
    });
    const height = vi.spyOn(box, 'scrollHeight', 'get').mockReturnValue(80);
    for (const canvas of canvases) {
      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 200, 150));
      vi.spyOn(canvas, 'offsetWidth', 'get').mockReturnValue(200);
      vi.spyOn(canvas, 'offsetHeight', 'get').mockReturnValue(150);
    }
    window.dispatchEvent(new Event('resize'));
    expect(width).toHaveBeenCalledTimes(1);
    expect(height).toHaveBeenCalledTimes(1);
    expect(canvases.map((c) => [c.style.width, c.style.height, c.style.display])).toEqual([['90px', '60px', ''], ['90px', '60px', '']]);
    w.unmount();
    window.dispatchEvent(new Event('resize'));
    expect(width).toHaveBeenCalledTimes(1);
  });
  it('draws on the current canvas after changing variants', async () => {
    const w = mount(MButton, attach);
    const old = w.get('canvas').element;
    await w.setProps({ variant: 'secondary' });
    await w.setProps({ variant: 'primary' });
    const current = w.get('canvas').element;
    const contexts = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    contexts.mockClear();
    await w.get('button').trigger('click');
    await run(0.1);
    w.unmount();
    expect(contexts.mock.contexts).toContain(current);
    expect(contexts.mock.contexts).not.toContain(old);
  });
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
    await run(3);
    const d = mount(MButton, { ...attach, props: { disabled: true } });
    expect(d.get('button').attributes('disabled')).toBeDefined();
    // trigger() skips disabled elements, but browsers still deliver pointer events to them
    d.get('button').element.dispatchEvent(new MouseEvent('pointerdown', { button: 0 }));
    expect(liveEffects()).toBe(0);
    w.unmount();
    d.unmount();
  });
});

describe('value controls', () => {
  it('MSlider recovers after an invalid value without keeping the clock awake', async () => {
    const w = mount(MSlider, { ...attach, props: { modelValue: 25 } });
    await w.setProps({ modelValue: NaN });
    await run(0.1);
    await w.setProps({ modelValue: 60 });
    await run(2);
    const style = w.get('.rail').attributes('style');
    const busy = clock.busy;
    w.unmount();
    expect(style).toContain('--p: 0.6');
    expect(busy).toBe(false);
  });
  it('MCalendar moves its active day when limits change without changing the selection', async () => {
    const w = mount(MCalendar, { ...attach, props: { modelValue: '2026-03-10' } });
    await w.setProps({ min: '2026-09-01' });
    expect(w.get('.day[tabindex="0"]').attributes('id')).toMatch(/-2026-09-01$/);
    expect(w.emitted('update:modelValue')).toBeUndefined();
    w.unmount();
  });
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
  it('MRadio aims its effects at the picked option after the options change', async () => {
    const w = mount(MRadio, { ...attach, props: { options: [{ value: 'b', label: 'B' }], modelValue: 'b' } });
    await w.setProps({ options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }] });
    const measured: Element[] = [];
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      measured.push(this);
      return new DOMRect();
    });
    await w.setProps({ modelValue: 'a' });
    spy.mockRestore();
    expect(measured.filter((el) => el.classList.contains('ring')).map((el) => el.closest('label')?.textContent.trim())).toEqual(['A']);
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
      props: { label: 'Due', min: '2026-01-01' as const, max: '2026-12-31' as const, name: 'due', modelValue: '2026-06-15', 'onUpdate:modelValue': (v: string) => w.setProps({ modelValue: v }) },
      attrs: { required: '' },
    });
    const input = w.get('input');
    expect(input.attributes()).toMatchObject({ type: 'date', min: '2026-01-01', max: '2026-12-31', name: 'due', required: '' });
    expect(w.get('label').text()).toBe('Due');
    expect(w.get('label').attributes('for')).toBe(input.attributes('id'));
    expect((input.element as HTMLInputElement).value).toBe('2026-06-15');
    await input.setValue('2026-12-31');
    expect(w.props('modelValue')).toBe('2026-12-31');
    await input.trigger('change');
    expect(liveEffects()).toBeGreaterThan(0);
    await run(0.05);
    expect(w.get('.box').attributes('style')).not.toBe('--s: 1;');
    await run(2);
    expect(w.get('.box').attributes('style')).toBe('--s: 1;');
    expect(liveEffects()).toBe(0);
    await input.setValue('');
    await input.trigger('change');
    expect(w.props('modelValue')).toBe('');
    expect(liveEffects()).toBeGreaterThan(0);
    w.unmount();
  });
  it('MDate opens MCalendar from its button and Alt+Down, and a picked day lands in the field', async () => {
    const w = mount(MDate, {
      ...attach,
      props: { label: 'Due', min: '2026-06-03' as const, modelValue: '2026-06-15', 'onUpdate:modelValue': (v: string) => w.setProps({ modelValue: v }) },
    });
    const sheet = w.get('[role="dialog"]');
    const opener = w.get('button.opener');
    expect(sheet.attributes('popover')).toBe('auto');
    expect(opener.attributes('aria-expanded')).toBe('false');
    await opener.trigger('click');
    await nextTick();
    expect(sheet.attributes('data-open')).toBeDefined();
    expect(opener.attributes('aria-expanded')).toBe('true');
    expect(document.activeElement?.id).toMatch(/-2026-06-15$/);
    // the calendar gets the field's limits
    expect(sheet.get('[id$="-2026-06-02"]').attributes('aria-disabled')).toBe('true');
    await sheet.get('[id$="-2026-06-20"]').trigger('click');
    expect(w.props('modelValue')).toBe('2026-06-20');
    expect(sheet.attributes('data-open')).toBeUndefined();
    expect(document.activeElement).toBe(opener.element);
    await nextTick();
    expect(liveEffects()).toBeGreaterThan(0);
    // keyboard: Alt+Down on the field opens it; closing it (Escape, a click outside) hands focus back to the button
    await w.get('input').trigger('keydown', { key: 'ArrowDown', altKey: true });
    await nextTick();
    expect(sheet.attributes('data-open')).toBeDefined();
    (sheet.element as HTMLElement).hidePopover();
    await nextTick();
    expect(document.activeElement).toBe(opener.element);
    // Space in the field opens it too (the browser would open its own picker)
    await w.get('input').trigger('keydown', { key: ' ' });
    await nextTick();
    expect(sheet.attributes('data-open')).toBeDefined();
    w.unmount();
  });
  it('MCalendar shows the month in the reader\'s locale, moves by keyboard and stays inside min and max', async () => {
    const w = mount(MCalendar, {
      ...attach,
      props: { min: '2026-12-05' as const, max: '2027-01-10' as const, modelValue: '2026-12-17', 'onUpdate:modelValue': (v: string) => w.setProps({ modelValue: v }) },
    });
    const fmt = (d: string, o: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat(undefined, { ...o, timeZone: 'UTC' }).format(new Date(d));
    const heading = (): string => w.get('.month').text();
    const focused = (): string => document.activeElement?.id.slice(-10) ?? '';
    const day = (d: string): Omit<DOMWrapper<Element>, 'exists'> => w.get(`[id$="-${d}"]`);
    expect(heading()).toBe(fmt('2026-12-01', { month: 'long', year: 'numeric' }));
    expect(w.get('[role="grid"]').attributes('aria-labelledby')).toBe(w.get('.month').attributes('id'));
    expect(w.findAll('[role="grid"] button')).toHaveLength(42);
    expect(w.findAll('[role="columnheader"]')).toHaveLength(7);
    expect(w.findAll('[role="row"]')).toHaveLength(7);
    expect(day('2026-12-17').attributes('aria-label')).toBe(fmt('2026-12-17', { dateStyle: 'full' }));
    expect(day('2026-12-17').attributes('tabindex')).toBe('0');
    expect(w.findAll('[tabindex="0"]').filter((b) => b.classes('day'))).toHaveLength(1);
    expect(day('2026-12-17').element.parentElement?.getAttribute('aria-selected')).toBe('true');

    const press = async (key: string, shiftKey = false): Promise<void> => {
      await day(focused() || '2026-12-17').trigger('keydown', { key, shiftKey });
      await nextTick();
      await nextTick();
    };
    (day('2026-12-17').element as HTMLElement).focus();
    await press('ArrowRight');
    expect(focused()).toBe('2026-12-18');
    await press('ArrowDown');
    expect(focused()).toBe('2026-12-25');
    await press('ArrowUp');
    await press('ArrowLeft');
    expect(focused()).toBe('2026-12-17');
    await press('End');
    const end = focused();
    await press('Home');
    expect(focused() <= '2026-12-17').toBe(true);
    expect(Number(end.slice(8)) - Number(focused().slice(8))).toBe(6);
    // Page Down crosses into January; a further step stops at max, Shift+Page Up stops at min
    await press('PageDown');
    expect(heading()).toBe(fmt('2027-01-01', { month: 'long', year: 'numeric' }));
    await press('PageDown');
    expect(focused()).toBe('2027-01-10');
    await press('PageUp', true);
    expect(focused()).toBe('2026-12-05');

    // month buttons stop at the limits too
    const [prev, next] = w.findAll('.nav');
    expect(prev?.attributes('disabled')).toBeDefined();
    await next?.trigger('click');
    expect(heading()).toBe(fmt('2027-01-01', { month: 'long', year: 'numeric' }));
    expect(next?.attributes('disabled')).toBeDefined();
    expect(liveEffects()).toBeGreaterThan(0);
    await prev?.trigger('click');

    // a day outside the limits cannot be picked; one inside can, and pops
    await day('2026-12-04').trigger('click');
    expect(w.props('modelValue')).toBe('2026-12-17');
    await day('2026-12-20').trigger('click');
    expect(w.props('modelValue')).toBe('2026-12-20');
    expect(day('2026-12-20').classes()).toContain('picked');
    await run(0.05);
    const scale = (): number => Number(w.get<HTMLElement>('.m-calendar').element.style.getPropertyValue('--m-day-scale'));
    expect(scale()).toBeGreaterThan(0);
    expect(scale()).not.toBe(1);
    await run(2);
    expect(scale()).toBe(1);
    w.unmount();
  });
  it('MCalendar speaks the locale it is given, else <html lang>, and takes its own button labels', async () => {
    const ru = (d: string, o: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat('ru', { ...o, timeZone: 'UTC' }).format(new Date(d));
    const w = mount(MCalendar, { ...attach, props: { modelValue: '2026-12-17', locale: 'ru', prevLabel: 'Назад', nextLabel: 'Вперёд' } });
    expect(w.get('.month').text()).toBe(ru('2026-12-01', { month: 'long', year: 'numeric' }));
    // Russian weeks start on Monday: 2026-11-30
    expect(w.get('[role="columnheader"]').attributes('aria-label')).toBe(ru('2026-11-30', { weekday: 'long' }));
    expect(w.findAll('.nav').map((b) => b.attributes('aria-label'))).toEqual(['Назад', 'Вперёд']);
    await w.setProps({ locale: 'en-US' });
    expect(w.get('[role="columnheader"]').attributes('aria-label')).toBe('Sunday');
    w.unmount();
    document.documentElement.lang = 'ru';
    try {
      const v = mount(MCalendar, { ...attach, props: { modelValue: '2026-12-17' } });
      expect(v.get('.month').text()).toBe(ru('2026-12-01', { month: 'long', year: 'numeric' }));
      v.unmount();
    } finally {
      document.documentElement.lang = '';
    }
  });
  it('MCalendar moves today on when a page left open passes midnight', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 11, 17, 23, 59));
      const w = mount(MCalendar, attach);
      const current = (): string => w.get('[aria-current=date]').attributes('id')?.slice(-10) ?? '';
      expect(current()).toBe('2026-12-17');
      vi.setSystemTime(new Date(2026, 11, 18, 0, 1));
      (w.vm as unknown as { focus: () => void }).focus();
      await nextTick();
      expect(current()).toBe('2026-12-18');
      expect(document.activeElement?.id.slice(-10)).toBe('2026-12-18');
      w.unmount();
    } finally {
      vi.useRealTimers();
    }
  });
  it('MDate passes locale and labels on and flies the sheet in on a spring', async () => {
    const w = mount(MDate, { ...attach, props: { locale: 'ru', pickerLabel: 'Выбрать дату', prevLabel: 'Назад', modelValue: '2026-06-15' } });
    const sheet = w.get('[role="dialog"]');
    expect(sheet.attributes('aria-label')).toBe('Выбрать дату');
    expect(w.get('button.opener').attributes('aria-label')).toBe('Выбрать дату');
    expect(sheet.get('.nav').attributes('aria-label')).toBe('Назад');
    expect(sheet.get('.month').text()).toBe(new Intl.DateTimeFormat('ru', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date('2026-06-01')));
    await w.get('button.opener').trigger('click');
    const css = (v: string): number => Number((sheet.element as HTMLElement).style.getPropertyValue(v));
    expect(css('--m-pop')).toBe(0);
    expect(css('--m-reveal')).toBe(0);
    expect(liveEffects()).toBeGreaterThan(0);
    await run(0.1);
    expect(css('--m-pop')).toBeGreaterThan(0);
    expect(css('--m-reveal')).toBeGreaterThan(0.1);
    expect(css('--m-reveal')).toBeLessThan(1);
    await run(2);
    expect(css('--m-pop')).toBe(1);
    expect(css('--m-reveal')).toBe(1);
    // closing by any route (here as Escape would) leaves a cloud of smoke where the sheet was
    expect(liveEffects()).toBe(0);
    (sheet.element as HTMLElement).hidePopover();
    expect(liveEffects()).toBeGreaterThan(4);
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
  it('MRating settles after removing stars or receiving a value above max', async () => {
    const w = mount(MRating, { ...attach, props: { max: 5, modelValue: 5 } });
    await w.setProps({ max: 3, modelValue: 3 });
    await run(2);
    const shrunk = clock.busy;
    await w.setProps({ modelValue: 6 });
    await run(2);
    const over = clock.busy;
    w.unmount();
    expect([shrunk, over]).toEqual([false, false]);
  });
  it('MRating ignores pending pops after unmount', async () => {
    const w = mount(MRating, { ...attach, props: { max: 5, modelValue: 5 } });
    await w.setProps({ max: 3, modelValue: 3 });
    w.unmount();
    await run(2);
    expect(clock.busy).toBe(false);
  });
  it('MRating fills stars added by a larger max', async () => {
    const w = mount(MRating, { ...attach, props: { max: 3, modelValue: 0, 'onUpdate:modelValue': (v: number) => w.setProps({ modelValue: v }) } });
    await w.setProps({ max: 5 });
    await w.findAll('input')[4]?.setValue(true);
    await run(1.5);
    expect(w.findAll('.full').map((p) => p.attributes('style'))).toEqual(Array(5).fill('transform: scale(1);'));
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
    expect(tabs()).toEqual(['false/-1', 'false/-1', 'true/0']);
    await w.findAll('[role=tab]')[0]?.trigger('click');
    expect(w.get('[role=tabpanel]').text()).toBe('Panel One');
    w.unmount();
  });
  it('keys and the raised tab follow a tab list that changes', async () => {
    const w = mount(MTabs, { ...attach, props: { tabs: ['B', 'C'], modelValue: 0, 'onUpdate:modelValue': (v: number) => w.setProps({ modelValue: v }) } });
    // a tab inserted first: Vue appends its ref, so a ref array no longer matches the tab order
    await w.setProps({ tabs: ['A', 'B', 'C'] });
    await w.get('[role=tablist]').trigger('keydown', { key: 'End' });
    expect(document.activeElement?.textContent.trim()).toBe('C');
    w.unmount();
  });
});

describe('MProgress', () => {
  it('keeps the last valid fraction and never signals completion for NaN', async () => {
    const w = mount(MProgress, { ...attach, props: { value: 0.25 } });
    await w.setProps({ value: NaN });
    await run(0.1);
    expect(w.emitted('done')).toBeUndefined();
    expect(w.get('.bar').attributes('aria-valuenow')).toBe('25');
    await w.setProps({ value: 0.6 });
    await run(2);
    expect(clock.busy).toBe(false);
    await w.setProps({ value: 1 });
    expect(w.emitted('done')).toHaveLength(1);
    w.unmount();
  });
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
  it('shown while a modal is open, it goes into the modal: over its veil and not inert', async () => {
    // happy-dom does not know :modal; the toast asks it of dialogs only
    const spy = vi.spyOn(HTMLDialogElement.prototype, 'matches').mockImplementation(function (this: HTMLDialogElement, s: string) {
      return s === ':modal' && this.open;
    });
    const host = defineComponent({
      data: () => ({ open: true }),
      render() {
        return [h(MToast, { duration: 0 }), h(MModal, { title: 'Busy', modelValue: this.open, 'onUpdate:modelValue': (v: boolean) => (this.open = v) })];
      },
    });
    const w = mount(host, attach);
    try {
      await settle();
      const toast = w.findComponent(MToast).vm as unknown as { show: (t: string) => void };
      const live = (): Element | null => document.querySelector('[role=status]');
      toast.show('Saved');
      await nextTick();
      await nextTick();
      expect(live()?.closest('dialog')).toBe(document.querySelector('dialog'));
      expect(live()?.textContent.trim()).toBe('Saved');
      // the modal gone, the next toast is back where it was placed
      (w.vm as unknown as { open: boolean }).open = false;
      await run(1);
      toast.show('Again');
      await nextTick();
      await nextTick();
      expect(live()?.closest('dialog')).toBeNull();
      expect(live()?.closest('.m-toast')).not.toBeNull();
      expect(live()?.textContent.trim()).toBe('Again');
    } finally {
      spy.mockRestore();
      w.unmount();
    }
  });
});

/** Let an opening dialog mount its content and call showModal(). */
async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) await nextTick();
}
const wheel = (el: Element): boolean => {
  const e = new Event('wheel', { bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e.defaultPrevented;
};
const cancel = (el: Element): boolean => {
  const e = new Event('cancel', { cancelable: true });
  el.dispatchEvent(e);
  return e.defaultPrevented;
};

describe('MModal', () => {
  it('ignores a queued native close after reopening', async () => {
    const w = mount(MModal, { ...attach, props: { title: 'T', modelValue: true } });
    await settle();
    await w.setProps({ modelValue: false });
    await run(0.5);
    await w.setProps({ modelValue: true });
    await settle();
    await w.get('dialog').trigger('close');
    expect(w.get('dialog').element.open).toBe(true);
    expect(w.emitted('closed')).toHaveLength(1);
    w.unmount();
  });
  it('opens a modal dialog named by its title, cuts in with effects and settles in place', async () => {
    const w = mount(MModal, { ...attach, props: { title: 'Next episode', modelValue: true }, slots: { default: '<p>Grab a seat</p>' } });
    await settle();
    const d = w.get('dialog');
    expect(d.element.open).toBe(true);
    expect(d.attributes('aria-labelledby')).toBe(w.get('h2').attributes('id'));
    expect(w.get('h2').text()).toBe('Next episode');
    expect(w.text()).toContain('Grab a seat');
    expect(liveEffects()).toBeGreaterThan(0);
    await run(1.5);
    expect(d.element.style.getPropertyValue('--pop')).toBe('1.0000');
    w.unmount();
  });
  it('✕ and Escape close it: it slides out, then the dialog closes and `closed` fires', async () => {
    const w = mount(MModal, { ...attach, props: { title: 'T', modelValue: true, 'onUpdate:modelValue': (v: boolean) => w.setProps({ modelValue: v }) } });
    await settle();
    await w.get('button.x').trigger('click');
    expect(w.emitted('update:modelValue')).toEqual([[false]]);
    await run(0.1);
    expect(w.get('dialog').element.open).toBe(true); // still sliding out
    await run(0.4);
    expect(w.get('dialog').element.open).toBe(false);
    expect(w.emitted('closed')).toHaveLength(1);
    expect(w.find('h2').exists()).toBe(false);

    await w.setProps({ modelValue: true });
    await settle();
    expect(cancel(w.get('dialog').element)).toBe(true); // Escape: the browser's own close is held for the slide-out
    expect(w.emitted('update:modelValue')).toEqual([[false], [false]]);
    w.unmount();
  });
  it('one that must be answered has no ✕ and stays open on Escape', async () => {
    const w = mount(MModal, { ...attach, props: { title: 'T', modelValue: true, dismissible: false } });
    await settle();
    expect(w.find('button.x').exists()).toBe(false);
    expect(cancel(w.get('dialog').element)).toBe(true);
    expect(w.emitted('update:modelValue')).toBeUndefined();
    expect(w.get('dialog').element.open).toBe(true);
    w.unmount();
  });
  it('holds the page still without rewriting inline overflow and lets go after', async () => {
    const w = mount(MModal, { ...attach, props: { title: 'T', modelValue: true } });
    await settle();
    expect(wheel(w.get('.veil').element)).toBe(true);
    expect(document.documentElement.style.overflow).toBe('');
    await w.setProps({ modelValue: false });
    await run(0.5);
    expect(wheel(document.body)).toBe(false);
    w.unmount();
  });
  it('gives the focus back to the button that opened it', async () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const w = mount(MModal, { ...attach, props: { title: 'T', modelValue: false }, slots: { default: '<input>' } });
    await w.setProps({ modelValue: true });
    await settle();
    w.get('input').element.focus();
    await w.setProps({ modelValue: false });
    await run(0.5);
    expect(document.activeElement).toBe(opener);
    w.unmount();
    opener.remove();
  });
  it('lifts the effects layer above the dialog it just opened', async () => {
    const order: string[] = [];
    const modal = vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (this: HTMLDialogElement) {
      order.push('dialog');
      this.setAttribute('open', '');
    });
    const pop = vi.spyOn(HTMLElement.prototype, 'showPopover');
    pop.mockImplementation(function (this: HTMLElement) {
      order.push(this.className);
    });
    const w = mount(MModal, { ...attach, props: { title: 'T', modelValue: true } });
    await settle();
    expect(document.querySelector('canvas.m-fx')?.getAttribute('popover')).toBe('manual');
    expect(order.at(-1)).toBe('m-fx');
    expect(order.indexOf('dialog')).toBeLessThan(order.lastIndexOf('m-fx'));
    w.unmount();
    modal.mockRestore();
    pop.mockRestore();
  });
});

describe('MDialog and dialog.open()', () => {
  const open = (): HTMLDialogElement => {
    const d = [...document.querySelectorAll('dialog')].at(-1);
    if (!d) throw new Error('no dialog');
    return d;
  };
  const button = (text: string): HTMLButtonElement => {
    const b = [...open().querySelectorAll('button')].find((x) => x.textContent.trim() === text || x.getAttribute('aria-label') === text);
    if (!b) throw new Error(`no ${text} button`);
    return b;
  };
  const submit = (): void => {
    open().querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
  };

  it('each stacked dialog points to its own title and description', async () => {
    const first = dialog.open({ title: 'First', text: 'One' });
    await settle();
    const second = dialog.open({ title: 'Second', text: 'Two' });
    await settle();
    const d = open();
    expect(document.getElementById(d.getAttribute('aria-labelledby') ?? '')).toBe(d.querySelector('h2'));
    expect(document.getElementById(d.getAttribute('aria-describedby') ?? '')).toBe(d.querySelector('p'));
    button('Yes').click();
    await second;
    await run(0.5);
    button('No').click();
    await first;
    await run(0.5);
  });
  it('resolves to confirmed, canceled or closed; closed always comes with canceled', async () => {
    const yes = dialog.open({ title: 'Board?' });
    await settle();
    submit();
    expect(await yes).toEqual({ confirmed: true, canceled: false, closed: false });
    await run(0.5);

    const no = dialog.open({ title: 'Board?' });
    await settle();
    button('No').click();
    expect(await no).toEqual({ confirmed: false, canceled: true, closed: false });
    await run(0.5);

    const x = dialog.open({ title: 'Board?', closeLabel: 'Schließen' });
    await settle();
    button('Schließen').click();
    expect(await x).toEqual({ confirmed: false, canceled: true, closed: true });
    await run(0.5);

    const esc = dialog.open({ title: 'Board?' });
    await settle();
    cancel(open());
    expect(await esc).toEqual({ confirmed: false, canceled: true, closed: true });
    await run(0.5);
    // each one cleaned up after itself
    expect(document.querySelectorAll('dialog')).toHaveLength(0);
  });
  it('is an alertdialog described by its text; a danger one focuses No first', async () => {
    const done = dialog.open({ title: 'Delete it?', text: 'No way back.', tone: 'danger', confirm: 'Delete', cancel: 'Keep' });
    await settle();
    const d = open();
    expect(d.getAttribute('role')).toBe('alertdialog');
    expect(document.getElementById(d.getAttribute('aria-describedby') ?? '')?.textContent).toBe('No way back.');
    expect(d.classList).toContain('danger');
    expect(button('Keep').hasAttribute('autofocus')).toBe(true);
    expect(button('Delete').hasAttribute('autofocus')).toBe(false);
    button('Keep').click();
    await done;
  });
  it('cancel: false leaves a single button', async () => {
    const done = dialog.open({ title: 'Saved', confirm: 'OK', cancel: false });
    await settle();
    expect([...open().querySelectorAll('.actions button')].map((b) => b.textContent.trim())).toEqual(['OK']);
    submit();
    expect(await done).toEqual({ confirmed: true, canceled: false, closed: false });
  });
  it('validate holds a bad value back with an error on the field, then lets a good one through with its value', async () => {
    const done = dialog.open({ title: 'Rename', input: { label: 'Name', value: 'ab', validate: (v) => (v.length < 3 ? 'Too short' : undefined) } });
    await settle();
    const input = open().querySelector('input');
    if (!input) throw new Error('no input');
    expect(input.hasAttribute('autofocus')).toBe(true);
    submit();
    await nextTick();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(input.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Too short');
    expect(open().open).toBe(true);
    input.value = 'abc';
    input.dispatchEvent(new Event('input'));
    await nextTick();
    expect(input.hasAttribute('aria-invalid')).toBe(false);
    submit();
    expect(await done).toEqual({ confirmed: true, canceled: false, closed: false, value: 'abc' });
  });
  it('works as a component with v-model too', async () => {
    const w = mount(MDialog, { ...attach, props: { title: 'Q', modelValue: true } });
    await settle();
    submit();
    await nextTick();
    expect(w.emitted('update:modelValue')).toEqual([[false]]);
    w.unmount();
  });
  it('the plugin puts dialog on $dialog', () => {
    const app = createApp({ render: () => null });
    app.use(MangaUi);
    expect(app.config.globalProperties.$dialog).toBe(dialog);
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
    expect(tip.classes()).not.toContain('open');
    await btn.trigger('click');
    expect(tip.classes()).toContain('open');
    w.unmount();
  });
});

describe('MDivider', () => {
  // NaN, not 0, when the variable is missing
  const style = (w: VueWrapper, name: string): number => Number((w.get('[role=separator]').element as HTMLElement).style.getPropertyValue(name) || Number.NaN);

  it('is a separator named by its label; each divider has its own id and its own stroke', () => {
    const w = mount({ render: () => [h(MDivider, () => 'or'), h(MDivider, () => 'or')] }, attach);
    const [a, b] = w.findAll('[role=separator]');
    expect(a?.attributes('aria-orientation')).toBe('horizontal');
    const id = a?.attributes('aria-labelledby') ?? '';
    expect(w.get(`[id="${id}"]`).text()).toBe('or');
    expect(b?.attributes('aria-labelledby')).not.toBe(id);
    expect(a?.findAll('svg path').map((p) => p.attributes('d'))).not.toEqual(b?.findAll('svg path').map((p) => p.attributes('d')));
    for (const svg of w.findAll('svg')) expect(svg.attributes('aria-hidden')).toBe('true');
    w.unmount();
  });
  it('keeps a short stroke between a start or end label and the edge', () => {
    const strokes = (align: 'start' | 'center' | 'end'): string[] => {
      const w = mount(MDivider, { ...attach, props: { align }, slots: { default: 'Chapter 2' } });
      const out = w.get('[role=separator]').element.children;
      const kinds = [...out].map((el) => (el.tagName === 'SPAN' ? 'label' : el.classList.contains('lead') ? 'lead' : 'stroke'));
      w.unmount();
      return kinds;
    };
    expect(strokes('start')).toEqual(['lead', 'label', 'stroke']);
    expect(strokes('center')).toEqual(['stroke', 'label', 'stroke']);
    expect(strokes('end')).toEqual(['stroke', 'label', 'lead']);
  });
  it('without a label is one stroke and has no name', () => {
    const w = mount(MDivider, attach);
    expect(w.get('[role=separator]').attributes('aria-labelledby')).toBeUndefined();
    expect(w.findAll('svg')).toHaveLength(1);
    expect(w.find('.label').exists()).toBe(false);
    w.unmount();
  });
  it('stamps the label and sweeps the brush once it scrolls into view, then lets the clock sleep', async () => {
    let enter: (e: { isIntersecting: boolean }[]) => void = () => undefined;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: typeof enter) {
          enter = cb;
        }
        observe = (): void => undefined;
        disconnect = (): void => undefined;
      },
    );
    const w = mount(MDivider, { ...attach, slots: { default: 'or' } });
    await nextTick();
    // out of view: nothing drawn yet, the label not inked
    expect(style(w, '--draw')).toBe(0);
    expect(w.get('.label').classes()).not.toContain('inked');
    enter([{ isIntersecting: true }]);
    await run(0.05);
    expect(w.get('.label').classes()).toContain('inked');
    expect(style(w, '--stamp')).toBeGreaterThan(1.05);
    await run(0.15);
    expect(style(w, '--draw')).toBeGreaterThan(0);
    expect(style(w, '--draw')).toBeLessThan(1);
    await run(1);
    expect(style(w, '--draw')).toBe(1);
    expect(style(w, '--stamp')).toBe(1);
    expect(clock.busy).toBe(false);
    w.unmount();
    vi.unstubAllGlobals();
  });
});
