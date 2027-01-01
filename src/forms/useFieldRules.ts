/**
 * `rules` arrays (the `v-text-field` form) for the shared fields, with no Vuetify import.
 *
 * A field inside a `<v-form>` joins it through the same injection Vuetify's own inputs use
 * (`Symbol.for("vuetify:form")`), so `form.validate()`, `v-model` validity, `reset()` and `validate-on` work. Without a
 * form (or without Vuetify) the injection is empty and only `validate()` of the field itself is left.
 */
import { computed, getCurrentInstance, inject, onBeforeMount, onBeforeUnmount, onMounted, ref, shallowRef, toValue, useId, watch } from "vue";
import type { ComponentInternalInstance, ComputedRef, MaybeRefOrGetter, Ref } from "vue";

import { useAnnouncer } from "../shell/announce";
import { useShellText } from "../shell/shellText";

/**
 * One rule: `true` passes, a string is the message, `false` fails without one. A bare string or boolean works too, and a
 * rule may answer with a promise (a server check).
 */
export type UiFieldRule<T = unknown> = ((value: T) => boolean | string | PromiseLike<boolean | string>) | boolean | string;

export interface UseFieldRulesOptions {
  /** The id a form reports in `errors`: the input's DOM id, so `focusFirstError` can focus it. */
  id?: string | undefined;
  /** Messages from outside (a server error): they win over the rules' messages and make the field invalid. */
  external?: (() => readonly string[]) | undefined;
  /** What the field itself finds wrong (text it cannot read): unlike `external` it holds back a `UiPageForm` submit. */
  blocking?: (() => readonly string[]) | undefined;
  /** Empty the value; `form.reset()` calls it. Without it a reset only forgets the messages. */
  reset?: (() => void | Promise<void>) | undefined;
  /** Vuetify's `validate-on` words (`input`, `blur`, `submit`, `lazy`, `eager`, `invalid-input`); default: the form's, else `input`. */
  validateOn?: MaybeRefOrGetter<string | undefined>;
  /** `false` never joins a surrounding form. */
  register?: boolean | undefined;
}

export interface UiFieldRules {
  /** The messages to show now: the external ones, else the first failing rule's (none before the value was touched). */
  messages: ComputedRef<string[]>;
  /** The first of `messages`, for a field's `error` prop. */
  error: ComputedRef<string | undefined>;
  /** Whether to mark the field: a rule that returns `false` marks it without a message. */
  invalid: ComputedRef<boolean>;
  /** Whether the rules ran for the current value and all passed (never true without rules or before a run). */
  passed: ComputedRef<boolean>;
  /** Run the rules and show the result; resolves, for the current value, to the outside messages, else the failures. */
  validate: () => Promise<string[]>;
  /** Forget the messages, as on a fresh form. */
  resetValidation: () => Promise<void>;
  /** `@focusout` of the field's root: validates when focus leaves it (not into its own popup), once the value was changed or an attempt made. */
  onFocusout: (event: Pick<FocusEvent, "currentTarget" | "relatedTarget">) => void;
}

/** What Vuetify's `VForm` provides to its inputs (the same in Vuetify 3 and 4). */
interface FormContext {
  register: (item: {
    id: string;
    vm: ComponentInternalInstance | null;
    validate: () => Promise<string[]>;
    /** Ours, not Vuetify's: the failed rules and the field's own problems, without outside (server) messages. */
    validateRules: () => Promise<string[]>;
    reset: () => Promise<void>;
    resetValidation: () => Promise<void>;
  }) => void;
  unregister: (id: string) => void;
  update: (id: string, isValid: boolean | null, errorMessages: string[]) => void;
  validateOn?: Ref<string | undefined>;
}

function validateWhen(words: string): { input: boolean; blur: boolean; invalidInput: boolean; lazy: boolean; eager: boolean } {
  const full = words === "lazy" || words === "eager" ? `input ${words}` : words;
  const set = new Set(full.split(" "));
  return {
    input: set.has("input"),
    blur: set.has("blur") || set.has("input") || set.has("invalid-input"),
    invalidInput: set.has("invalid-input"),
    lazy: set.has("lazy"),
    eager: set.has("eager"),
  };
}

/** The first failing rule's message (`""` for `false`), in a list; empty when the value passes. */
async function firstFailure<T>(rules: readonly UiFieldRule<T>[], subject: T): Promise<string[]> {
  for (const rule of rules) {
    const result = await (typeof rule === "function" ? rule(subject) : rule);
    if (result !== true) return [typeof result === "string" ? result : ""];
  }
  return [];
}

/** Whether focus left the field: not for another of its parts or its own popup. */
function leavesField(event: Pick<FocusEvent, "currentTarget" | "relatedTarget">): boolean {
  // Bound to the field's root or to its input: either way the whole field (its own buttons too) is "inside".
  const current = event.currentTarget;
  const root = current instanceof Element ? (current.closest(".ui-field") ?? current) : null;
  const next = event.relatedTarget;
  return !(next instanceof Element && (root?.contains(next) === true || next.closest("[data-ui-field-popup]") !== null));
}

type FormItem = Omit<Parameters<FormContext["register"]>[0], "vm">;

/** Register with the form for the component's life and report every change of validity. */
function joinForm(form: FormContext, item: FormItem, report: { changed: () => unknown; update: () => void }): void {
  const vm = getCurrentInstance();
  onBeforeMount(() => {
    form.register({ ...item, vm });
  });
  onBeforeUnmount(() => {
    form.unregister(item.id);
  });
  watch(report.changed, report.update);
}

/**
 * Runs of the rules over a changing value. Every caller of `check` gets the answer for the current value: an older run
 * hands over to the newer one, and a run whose value changed under it starts again. `show` gets only such answers.
 */
function ruleRuns<T>(
  value: MaybeRefOrGetter<T>,
  rules: MaybeRefOrGetter<readonly UiFieldRule<T>[] | undefined>,
  hooks: { show: (failures: string[], silent: boolean) => string[]; onChange?: () => void },
) {
  let changes = 0;
  watch(
    () => toValue(value),
    () => {
      changes += 1;
      hooks.onChange?.();
    },
    { deep: true, flush: "sync" },
  );
  let run = 0;
  /** The newest run; none after `forget`. */
  let latest: Promise<string[]> | undefined;

  async function answer(silent: boolean, mine: number, asked: number): Promise<string[]> {
    const found = await firstFailure(toValue(rules) ?? [], toValue(value));
    if (mine !== run) return latest ?? check(true);
    if (asked !== changes) return check(silent);
    return hooks.show(found, silent);
  }

  function check(silent: boolean): Promise<string[]> {
    latest = answer(silent, ++run, changes);
    return latest;
  }

  function forget(): void {
    run += 1;
    latest = undefined;
  }

  return { check, forget };
}

/** The rules' answers and what they make of the field; `check` runs them, `forget` drops the answers. */
function ruleState<T>(
  value: MaybeRefOrGetter<T>,
  rules: MaybeRefOrGetter<readonly UiFieldRule<T>[] | undefined>,
  state: { id: string; lazy: () => boolean; external: () => readonly string[]; blocking: () => readonly string[] },
) {
  /** `null` until the rules ran; a silent run (on mount) keeps the messages hidden. */
  const failures = shallowRef<string[]>([]);
  const pristine = ref(true);
  const verified = ref(false);

  const outside = computed(state.external);
  sayLateErrors(state.id, () => outside.value);
  const isValid = computed<boolean | null>(() => {
    if (outside.value.length > 0) return false;
    if ((toValue(rules) ?? []).length === 0) return true;
    if (pristine.value) return failures.value.length > 0 || state.lazy() ? null : true;
    return failures.value.length === 0;
  });
  const shown = computed(() => (pristine.value ? [] : failures.value));
  const messages = computed(() => (outside.value.length > 0 ? [...outside.value] : shown.value.filter((message) => message !== "")));
  const error = computed(() => messages.value[0]);
  const invalid = computed(() => outside.value.length > 0 || shown.value.length > 0);
  const passed = computed(() => verified.value && outside.value.length === 0);

  const show = (found: string[], silent: boolean): string[] => {
    failures.value = found;
    pristine.value = silent;
    verified.value = !silent && (toValue(rules) ?? []).length > 0 && found.length === 0;
    // The outside messages count, as on a Vuetify input: a form must not pass while one shows.
    return outside.value.length > 0 ? [...outside.value] : found;
  };
  const runs = ruleRuns(value, rules, { show, onChange: () => { verified.value = false; } });

  function forget(): void {
    runs.forget();
    pristine.value = true;
    failures.value = [];
    verified.value = false;
  }

  async function checkRules(): Promise<string[]> {
    await runs.check(false);
    return [...state.blocking(), ...failures.value];
  }

  /** A run that shows no error: it only marks a value that passes. */
  const affirm = (): Promise<void> => runs.check(true).then(() => { verified.value = (toValue(rules) ?? []).length > 0 && failures.value.length === 0; });

  return { isValid, messages, error, invalid, passed, check: runs.check, checkRules, affirm, forget };
}

export interface UiFieldState {
  /** Whether the field is off: its own `disabled` attribute when set, else the surrounding `<v-form disabled>`. */
  disabled: ComputedRef<boolean>;
  /** Whether the field only shows its value: its own `readonly` when set, else `<v-form readonly>`. */
  readonly: ComputedRef<boolean>;
  /** Whether the field has the `required` attribute. */
  required: ComputedRef<boolean>;
  /** The word that marks a required field, for `data-required` on its label (CSS draws it); undefined on an optional one. */
  mark: ComputedRef<string | undefined>;
  /** The attributes for the field's control: `rest` with `disabled`/`readonly` filled in from the form when `rest` has none. */
  apply: (rest: Record<string, unknown>) => Record<string, unknown>;
}

/** `disabled` and `readonly` of a field, as Vuetify's inputs take them from a surrounding `<v-form>` unless the field says otherwise. */
export function useFieldState(attrs: Record<string, unknown>): UiFieldState {
  const form = inject<{ isDisabled?: Ref<boolean | null>; isReadonly?: Ref<boolean | null> } | null>(Symbol.for("vuetify:form"), null);
  const text = useShellText();
  const flag = (own: unknown, inherited: boolean | null | undefined): boolean => (own === undefined ? inherited === true : own !== false && own !== null);
  const disabled = computed(() => flag(attrs.disabled, form?.isDisabled?.value));
  const readonly = computed(() => flag(attrs.readonly, form?.isReadonly?.value));
  const required = computed(() => flag(attrs.required, false));
  const mark = computed(() => (required.value && text.fieldRequired !== "" ? text.fieldRequired : undefined));
  const apply = (rest: Record<string, unknown>): Record<string, unknown> => ({
    ...rest,
    ...(rest.disabled === undefined && disabled.value ? { disabled: true } : {}),
    ...(rest.readonly === undefined && readonly.value ? { readonly: true } : {}),
  });
  return { disabled, readonly, required, mark, apply };
}

/**
 * A message from outside (the server's answer) that arrives while the user is in the field: the reader has read the
 * field's description already, so say the new words. Elsewhere, and after a move to another field, the description does
 * it. The pause lets a message that changes with each key settle.
 */
function sayLateErrors(id: string, external: () => readonly string[]): void {
  const control = (): HTMLElement | null => document.getElementById(id);
  const inside = (): boolean => control()?.closest(".ui-field")?.contains(document.activeElement) === true;
  const announce = useAnnouncer(control);
  watch(
    () => [...external()],
    (now, before) => {
      const fresh = now.filter((message) => !before.includes(message));
      if (now.length === 0) announce("");
      else if (fresh.length > 0 && inside()) announce(() => (inside() ? fresh.join(" ") : ""), 600);
    },
  );
}

/** When the rules run: on a change, on leaving a field that was changed or tried before, on an attempt; and the reset. */
function ruleTriggers<T>(
  value: MaybeRefOrGetter<T>,
  when: ComputedRef<ReturnType<typeof validateWhen>>,
  { isValid, check, checkRules, affirm, forget, empty }: Pick<ReturnType<typeof ruleState>, "isValid" | "check" | "checkRules" | "affirm" | "forget"> & { empty: () => unknown },
) {
  /** The value was changed or an attempt was made: before that, passing by shows no error. */
  let tried = false;
  const validate = (): Promise<string[]> => {
    tried = true;
    return check(false);
  };
  const attempt = (): Promise<string[]> => {
    tried = true;
    return checkRules();
  };
  let resetting = false; // while `reset` empties the value: that change is not the user's
  async function resetValidation(): Promise<void> {
    tried = false;
    forget();
    if (!when.value.lazy) await check(!when.value.eager);
  }

  async function reset(): Promise<void> {
    resetting = true;
    await empty();
    // The model change reaches the watcher before the next tick.
    await Promise.resolve();
    resetting = false;
    await resetValidation();
  }

  watch(
    () => toValue(value),
    () => {
      if (resetting) return;
      tried = true;
      if (when.value.input || (when.value.invalidInput && isValid.value === false)) void validate();
    },
    { deep: true },
  );

  function onFocusout(event: Pick<FocusEvent, "currentTarget" | "relatedTarget">): void {
    if (when.value.blur && leavesField(event)) void (tried ? validate() : affirm());
  }

  return { validate, attempt, reset, resetValidation, onFocusout };
}

export function useFieldRules<T>(
  value: MaybeRefOrGetter<T>,
  rules: MaybeRefOrGetter<readonly UiFieldRule<T>[] | undefined>,
  options: UseFieldRulesOptions = {},
): UiFieldRules {
  const generated = useId();
  const id = options.id ?? `ui-rules-${generated}`;
  const form = options.register === false ? null : inject<FormContext | null>(Symbol.for("vuetify:form"), null);
  const when = computed(() => validateWhen(toValue(options.validateOn) ?? form?.validateOn?.value ?? "input"));
  const state = ruleState(value, rules, {
    id, lazy: () => when.value.lazy,
    external: () => options.external?.() ?? [], blocking: () => options.blocking?.() ?? [],
  });
  const { isValid, messages, error, invalid, passed, check } = state;
  const { validate, attempt, reset, resetValidation, onFocusout } = ruleTriggers(value, when, { ...state, empty: () => options.reset?.() });
  const update = (): void => form?.update(id, isValid.value, messages.value);
  if (form !== null) joinForm(form, { id, validate, validateRules: attempt, reset, resetValidation }, { changed: () => [isValid.value, messages.value], update });
  onMounted(async () => {
    if (!when.value.lazy) await check(!when.value.eager);
    update();
  });

  return { messages, error, invalid, passed, validate, resetValidation, onFocusout };
}
