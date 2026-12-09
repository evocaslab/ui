import { nextTick, reactive, watch, type UnwrapNestedRefs } from 'vue'
import { useRoute, useRouter, type LocationQuery } from 'vue-router'

/** A list screen's state with a `page`; filter keys reset it to 1. */
export interface PagedState {
  page: number
}

/** `useUrlState`'s keys: the ones that reset the page, and (optional) which query keys the state owns. */
export interface UrlStateKeys<S> {
  resetKeys: readonly (keyof S)[]
  owns?: (key: string) => boolean
}

function isKeyList<S>(keys: readonly (keyof S)[] | UrlStateKeys<S>): keys is readonly (keyof S)[] {
  return Array.isArray(keys)
}

/**
 * Keep a list screen's state in the URL query, so reloads, shared links and Back/Forward keep it.
 *
 * `toQuery` should leave out defaults so the URL only shows what the user changed. Changing any of
 * `resetKeys` (the filters) starts again at page 1, except when Back/Forward restores a URL.
 *
 * The third argument is `resetKeys`, or `{ resetKeys, owns }`. Without `owns` the state owns the whole query (a write
 * drops every other key). With `owns`, a write replaces only the keys it owns and keeps the rest, so a page's own
 * keys, or a second state on the same route, survive.
 */
export function useUrlState<S extends PagedState>(
  fromQuery: (query: LocationQuery) => S,
  toQuery: (state: S) => Record<string, string>,
  keys: readonly (keyof S)[] | UrlStateKeys<S>,
): UnwrapNestedRefs<S> {
  const { resetKeys, owns } = isKeyList(keys) ? { resetKeys: keys, owns: undefined } : keys
  const route = useRoute()
  const router = useRouter()
  // `reactive` over a generic `S` stays unresolved for TypeScript, so it cannot infer `UnwrapNestedRefs<S>`.
  const state = reactive(fromQuery(route.query)) as UnwrapNestedRefs<S>
  const plain = () => state as S
  const same = (a: S, b: S) => JSON.stringify(toQuery(a)) === JSON.stringify(toQuery(b))
  let fromUrl = false

  watch(
    () => resetKeys.map((key) => plain()[key]),
    () => {
      if (!fromUrl) {
        plain().page = 1
      }
    },
  )
  watch(state, () => {
    if (!same(plain(), fromQuery(route.query))) {
      const kept = owns === undefined ? {} : Object.fromEntries(Object.entries(route.query).filter(([key]) => !owns(key)))
      void router.replace({ query: { ...kept, ...toQuery(plain()) } })
    }
  })
  watch(
    () => route.query,
    async (query) => {
      const next = fromQuery(query)
      if (same(next, plain())) {
        return
      }
      fromUrl = true
      Object.assign(state, next)
      await nextTick()
      fromUrl = false
    },
  )
  return state
}
