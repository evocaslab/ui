// Fallback for tools that do not understand .vue files; vue-tsc itself reads the real component types.
declare module "*.vue" {
  import type { DefineComponent } from "vue";
  const component: DefineComponent<object, object, unknown>;
  export default component;
}
