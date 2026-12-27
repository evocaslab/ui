// Types of the modules "@evocaslab/ui/vite" makes: add "@evocaslab/ui/vite/client" to `compilerOptions.types`.
declare module "virtual:ui-brand" {
  export const kit: import("../brandKit").UiBrandKit;
  const brand: { install(app: import("vue").App): void };
  export default brand;
}
