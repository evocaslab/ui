import { defineComponent, watch } from "vue";

/** Renders nothing; tells its parent the size the chart frame gave the slot (so a parent can draw outside the slot's scope). */
export default defineComponent({
  name: "ChartSizeSink",
  props: { width: { type: Number, required: true }, height: { type: Number, required: true } },
  emits: { size: (_width: number, _height: number) => true },
  setup(props, { emit }) {
    watch(
      () => [props.width, props.height] as const,
      ([width, height]) => {
        emit("size", width, height);
      },
      { immediate: true },
    );
    return () => null;
  },
});
