// Lets plain TypeScript tooling (typescript-eslint) see .vue imports; vue-tsc resolves the real component types.
declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent;
  export default component;
}
