# Auditor Toolkit: React + TypeScript Anti-Patterns & Best Practices

An exhaustive reference of code smells, anti-patterns, and their corrections for React, TypeScript, and the modern framework ecosystem. Every entry follows a consistent **Bad → Good → Why → Rule** format. Use this as a checklist during code reviews, a reference for refactoring, and a training tool for team consistency.

---

## 0. Core Audit Rules & Enforcement

A process checklist for auditing React 19 code. Each rule maps to an ESLint rule (automated), a toolkit entry (reference), or a manual check (process).

### 0.1 Rule Mapping

| # | Rule | Automation | Rule / Entry |
|---|------|-----------|-------------|
| 1 | AST Dependency Mapping — every reactive var in `useEffect` must be in its dep array | ✅ Automated | `@eslint-react/exhaustive-deps` / 2.1 |
| 2 | Stale Closure Detection — empty dep `[]` with outer mutable refs is stale | ✅ Automated | `@eslint-react/exhaustive-deps` / 2.1–2.2 |
| 3 | Zero Linter Bypasses — no `eslint-disable-next-line react-hooks/exhaustive-deps` | ✅ Automated | `local-rules/no-restricted-disable` bans the pattern |
| 4 | Helper-in-Closure — single-use helpers belong inside the effect | ❌ Manual | Refactor inline |
| 5 | React 19 Actions — use `useActionState`, not manual `useState` chains | ✅ Automated | `@eslint-react/dom-no-use-form-state` / Toolkit 2.13 |
| 6 | React 19 Optimistic UI — use `useOptimistic` for optimistic updates | ❌ Manual | Toolkit 2.14 |
| 7 | Derived State — compute during render, not in effects | ✅ Automated | `local-rules/no-derived-state-in-effect` (best-effort) / Toolkit 2.3 |
| 8 | Invisible State → `useRef` — non-rendering state belongs in refs | ✅ Automated | `local-rules/no-invisible-state` (best-effort) / Toolkit 2.9 |
| 9 | Inline Objects in Props — creates new refs every render, defeats memo | ✅ Automated | `@eslint-react/no-unstable-context-value` / 3.11 |
| 10 | Redundant `useCallback` — native HTML elements don't benefit | ✅ Automated | `local-rules/no-redundant-usecallback-native` (best-effort) / Toolkit 2.6 |
| 11 | Context Granularity — split fast-changing state from static values | ❌ Manual | Toolkit 3.9, 12.4 |
| 12 | URL-Driven State — filters/pagination belong in search params | ❌ Manual | Toolkit 4.5 |
| 13 | SPA Data Fetching — use route loaders or TanStack Query, not effects | ❌ Manual | Toolkit 2.12 |
| 14 | No Blocking Await — stream promises via `<Suspense>` + `use()` | ❌ Manual | Toolkit 2.12 |
| 15 | Consolidated Query Config — centralize query keys and fetchers | ❌ Manual | Architecture review |
| 16 | No Swallowed Errors — errors must bubble, not get caught silently | ✅ Automated | `@typescript-eslint/no-floating-promises` |
| 17 | Subscription Cleanup — every listener/WS/interval/fetch needs cleanup | ✅ Automated | `@eslint-react/web-api-no-leaked-*` rules / 2.16 |
| 18 | Hook Composition — compound hooks over render props | ❌ Manual | Architecture review |
| 19 | Minimize `useImperativeHandle` / `forwardRef` — use ref-as-prop instead | ✅ Automated | `no-restricted-syntax` + `@eslint-react/no-forward-ref` (React 19) |
| 20 | Component Decoupling — split monoliths via compound components | ✅ Automated | `sonarjs/cognitive-complexity`, `max-lines`, `max-lines-per-function` / 3.12, 11.4 |
| 21 | Domain Co-location — group by feature, not file type | ✅ Automated | `import-x/no-restricted-paths` blocks cross-feature imports |
| 22 | Naming Conventions — Context/Ref/Id naming consistency | ✅ Automated | `@eslint-react/naming-convention-*` rules |
| 23 | Purity — components/hooks must not call impure functions during render | ✅ Automated | `@eslint-react/purity` |
| 24 | Error Boundaries — validate error boundary usage | ✅ Automated | `@eslint-react/error-boundaries` |
| 25 | React 19 Migration — forwardRef, Context.Provider, useContext, useFormState | ✅ Automated | `@eslint-react/no-forward-ref`, `no-context-provider`, `no-use-context`, `dom-no-use-form-state` (auto-fix) |

### 0.2 Audit Process

Before approving code:

1. **`npm run lint`** — fix all errors before manual review
2. **Check dep arrays** — verify every reactive value is listed in `useEffect`/`useMemo`/`useCallback`
3. **Search `eslint-disable`** — automated by `local-rules/no-restricted-disable`
4. **Scan `useState` → `useRef`** — timer IDs, subscription handles that don't need rendering
5. **Check context consumers** — fast-changing values split from static ones?
6. **Verify subscription cleanup** — `web-api-no-leaked-*` rules auto-detect missing cleanup for event listeners, fetch, intervals, timeouts, observers
7. **Audit component size** — any file > 300 lines or function > 80 lines? Split it (`max-lines`, `max-lines-per-function`).
8. **Check file organization** — feature files co-located or scattered in `/components`?
9. **React 19 migration** — `no-forward-ref`, `no-context-provider`, `no-use-context`, `dom-no-use-form-state` auto-fix deprecated patterns
10. **Naming conventions** — `naming-convention-*` rules enforce consistent Context/Ref/Id naming

---

## 1. TypeScript Type System

### 1.1 Ban on `any`

**Bad:**

```ts
function process(data: any) {
  return data.value
}
```

**Good:**

```ts
function process<T extends { value: unknown }>(data: T) {
  return data.value
}
function process(data: unknown) {
  return (data as { value: unknown }).value
}
```

**Why:** `any` disables the entire type checker for that value and anything derived from it, causing viral instability.
**Rule:** `@typescript-eslint/no-explicit-any`

---

### 1.2 Type Assertion Instead of Declaration

**Bad:**

```ts
const user = { name: "Alice" } as User
```

**Good:**

```ts
const user: User = { name: "Alice" }
```

**Why:** Assertions silence errors that would catch real bugs during refactoring; declarations let the compiler verify the shape.
**Rule:** `@typescript-eslint/consistent-type-assertions`

---

### 1.3 Non-null Assertion (`!`) as Crutch

**Bad:**

```ts
const el = document.getElementById("root")!
```

**Good:**

```ts
const el = document.getElementById("root")
if (!el) throw new Error("root not found")
```

**Why:** `!` is a compile-time-only assertion; it throws at runtime if the value is actually null/undefined.
**Rule:** `@typescript-eslint/no-non-null-assertion`

---

### 1.4 `{}` Type (Empty Object Type)

**Bad:**

```ts
function log(obj: {}) {
  console.log(obj)
}
```

**Good:**

```ts
function log(obj: Record<string, unknown>) {
  console.log(obj)
}
function log(obj: object) {
  console.log(obj)
}
```

**Why:** `{}` means "any non-nullish value" (including primitives), not "empty object". Use `Record<string, unknown>` or `object` for the intended meaning.
**Rule:** `@typescript-eslint/ban-types`

---

### 1.5 `String`/`Number`/`Boolean` (Boxed Types)

**Bad:**

```ts
function greet(name: String) {
  return `Hello ${name}`
}
```

**Good:**

```ts
function greet(name: string) {
  return `Hello ${name}`
}
```

**Why:** Boxed types (`String`, `Number`, `Boolean`) are primitives wrapped in objects and behave differently in comparisons. Always use lowercase primitives.
**Rule:** `@typescript-eslint/ban-types`

---

### 1.6 `enum` vs `as const` Unions

**Bad:**

```ts
enum Status {
  Active,
  Inactive,
}
```

**Good:**

```ts
const Status = { Active: "active", Inactive: "inactive" } as const
type Status = (typeof Status)[keyof typeof Status]
```

**Why:** TypeScript `enum`s are values at runtime (causing bundle bloat) and are not structurally typed. `as const` unions are tree-shakeable, structurally typed, and give you the same editor DX.
**Rule:** `@typescript-eslint/prefer-enum-initializer`, `@typescript-eslint/no-mixed-enums`

---

### 1.7 Loose `null`/`undefined` Unions

**Bad:**

```ts
type User = { name: string | null | undefined }
function getName(user: User) {
  return user.name
}
```

**Good:**

```ts
type User = { name?: string }
function getName(user: User) {
  return user.name ?? "Guest"
}
```

**Why:** `null` and `undefined` together in a union create impossible-to-handle states. Pick one: `undefined` for optional values, `null` for explicitly-empty values.
**Rule:** `@typescript-eslint/no-unnecessary-type-assertion`

---

### 1.8 `interface` vs `type` Confusion

**Bad:**

```ts
type Props = { name: string }
type ExtendedProps = Props & { age: number }
```

**Good:**

```ts
interface Props {
  name: string
}
interface ExtendedProps extends Props {
  age: number
}
```

**Why:** Prefer `interface` for object shapes (better error messages, extends, declaration merging), `type` for unions, intersections, and mapped types.
**Rule:** `@typescript-eslint/consistent-type-definitions`

---

### 1.9 Discriminated Unions as Boolean Flags

**Bad:**

```ts
const [loading, setLoading] = useState(false)
const [error, setError] = useState<Error | null>(null)
const [data, setData] = useState<User | null>(null)
```

**Good:**

```ts
type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; error: Error }
  | { status: "success"; data: User }
const [state, setState] = useState<State>({ status: "idle" })
```

**Why:** Boolean-flags-plus-null creates impossible states (loading + error both true). Discriminated unions make impossible states unrepresentable.
**Rule:** `@typescript-eslint/switch-exhaustiveness-check`

---

### 1.10 Missing `satisfies` for Complex Type Checks

**Bad:**

```ts
const palette = {
  red: [255, 0, 0],
  green: "#00ff00",
} as const
// Type of palette.green is readonly ["#00ff00"] — lost the string type
```

**Good:**

```ts
const palette = {
  red: [255, 0, 0],
  green: "#00ff00",
} satisfies Record<string, string | readonly [number, number, number]>
// palette.green is still string, palette.red is readonly [255, 0, 0]
```

**Why:** `satisfies` checks the type without widening it, preserving the narrowest inferred type for each property.
**Rule:** `@typescript-eslint/prefer-reduce-type-parameter`

---

### 1.11 `Promise<void>` Instead of `Promise<undefined>`

**Bad:**

```ts
async function save(): Promise<undefined> {
  await db.save()
}
```

**Good:**

```ts
async function save(): Promise<void> {
  await db.save()
}
```

**Why:** `void` communicates "do not use the return value". `undefined` implies the caller should check for it.
**Rule:** `@typescript-eslint/no-misused-promises`

---

### 1.12 `Array<T>` vs `T[]` Inconsistency

**Bad:**

```ts
const items: Array<string> = []
const counts: number[] = []
```

**Good:**

```ts
const items: string[] = []
const counts: number[] = []
```

**Why:** Pick one style (`T[]` is more idiomatic) and enforce it consistently via linting.
**Rule:** `@typescript-eslint/array-type`

---

### 1.13 Missing `readonly` on Parameters

**Bad:**

```ts
function sort(items: string[]) {
  items.sort()
}
```

**Good:**

```ts
function sort(items: readonly string[]) {
  ;[...items].sort()
}
```

**Why:** Without `readonly`, you're telling callers you might mutate their data. Implicit mutation causes hard-to-find bugs.
**Rule:** `@typescript-eslint/prefer-readonly-parameter-types`

---

### 1.14 `isNaN` vs `Number.isNaN`

**Bad:**

```ts
if (isNaN(value)) { ... }
```

**Good:**

```ts
if (Number.isNaN(value)) { ... }
```

**Why:** `isNaN` coerces the value to number first (so `isNaN("foo")` is true). `Number.isNaN` checks actual NaN values only.
**Rule:** `@typescript-eslint/no-unsafe-call`

---

### 1.15 Loose Generics Without Constraints

**Bad:**

```ts
function first<T>(arr: T[]) {
  return arr[0]
}
```

**Good:**

```ts
function first<T>(arr: T[]): T | undefined {
  return arr[0]
}
```

**Why:** Indexing arrays can return `undefined`. The return type should reflect that possibility. Also, prefer constraints like `T extends HasId` over bare `T`.
**Rule:** `@typescript-eslint/no-unnecessary-type-parameters`

---

### 1.16 `switch` Without Exhaustiveness Check

**Bad:**

```ts
function handle(status: Status) {
  switch (status) {
    case "active":
      return doActive()
    case "inactive":
      return doInactive()
  }
}
```

**Good:**

```ts
function handle(status: Status): string {
  switch (status) {
    case "active":
      return doActive()
    case "inactive":
      return doInactive()
    default:
      return exhaustive(status)
  }
}
function exhaustive(value: never): never {
  throw new Error(`unhandled: ${value}`)
}
```

**Why:** Adding a new variant to the union won't produce a compile error without exhaustiveness checking, causing runtime crashes.
**Rule:** `@typescript-eslint/switch-exhaustiveness-check`

---

### 1.17 `any` in Catch Clauses

**Bad:**

```ts
try { ... } catch (e: any) { console.log(e.message); }
```

**Good:**

```ts
try { ... } catch (e: unknown) {
  if (e instanceof Error) console.log(e.message);
}
```

**Why:** In modern JS/TS, caught values can be anything — not just `Error`. Using `unknown` forces proper type narrowing.
**Rule:** `@typescript-eslint/no-unsafe-member-access` (on the result of `catch (e: any)`)

---

### 1.18 Mapped Types Instead of Manual Union-to-Object Mapping

**Bad:**

```ts
type Permissions = { read: boolean; write: boolean; execute: boolean }
```

**Good:**

```ts
type Permission = "read" | "write" | "execute"
type Permissions = Record<Permission, boolean>
```

**Why:** Manual mapping means adding a new permission requires updating in N places. Mapped types automatically stay in sync.
**Rule:** `@typescript-eslint/consistent-indexed-object-style`

---

## 2. React Hooks & Lifecycle

### 2.1 Missing Dependencies in `useEffect`/`useMemo`/`useCallback`

**Bad:**

```ts
useEffect(() => {
  fetchUser(userId)
}, [])
```

**Good:**

```ts
useEffect(() => {
  fetchUser(userId)
}, [userId])
```

**Why:** Omitting dependencies creates stale closures that read outdated values from the closure scope.
**Rule:** `react-hooks/exhaustive-deps`

---

### 2.2 Stale Closure in `useEffect` with Intervals

**Bad:**

```ts
useEffect(() => {
  setInterval(() => setCount(count + 1), 1000)
}, [])
```

**Good:**

```ts
useEffect(() => {
  setInterval(() => setCount((c) => c + 1), 1000)
}, [])
```

**Why:** The closure captures `count` on mount and never updates. Using the functional updater form avoids the stale reference.
**Rule:** `react-hooks/exhaustive-deps`

---

### 2.3 `useEffect` for Derived State

**Bad:**

```ts
const [fullName, setFullName] = useState("")
useEffect(() => {
  setFullName(`${firstName} ${lastName}`)
}, [firstName, lastName])
```

**Good:**

```ts
const fullName = `${firstName} ${lastName}`
```

**Why:** Derived state causes an extra render (and potential infinite loops). Compute it directly during render instead.
**Rule:** `react-hooks/exhaustive-deps` / manual review

---

### 2.4 `useEffect` for Event Responses

**Bad:**

```ts
const [count, setCount] = useState(0)
useEffect(() => {
  sendAnalytics("click", count)
}, [count])
```

**Good:**

```ts
const handleClick = () => {
  setCount((c) => {
    sendAnalytics("click", c + 1)
    return c + 1
  })
}
```

**Why:** `useEffect` adds latency and indirection. If the side effect should happen synchronously with the event, put it in the handler.
**Rule:** `react-hooks/exhaustive-deps` / manual review

---

### 2.5 Over-using `useMemo` for Trivial Computations

**Bad:**

```ts
const fullName = useMemo(() => `${first} ${last}`, [first, last])
```

**Good:**

```ts
const fullName = `${first} ${last}`
```

**Why:** `useMemo` adds memory overhead and dependency-management burden. String concatenation is free; only memoize expensive computations (filtering 1000+ items, complex math).
**Rule:** `react-hooks/exhaustive-deps` / manual review

---

### 2.6 Over-using `useCallback` for Handlers Not Passed to Children

**Bad:**

```ts
const handleClick = useCallback(() => {
  doSomething(id)
}, [id])
```

**Good:**

```ts
const handleClick = () => {
  doSomething(id)
}
```

**Why:** `useCallback` without `React.memo` on the child is meaningless — the child re-renders anyway. Only stabilize references when passed to memo'd children or as effect deps.
**Rule:** `react-hooks/exhaustive-deps` / manual review

---

### 2.7 Conditional Hooks

**Bad:**

```ts
if (enabled) { useEffect(() => { ... }, []); }
```

**Good:**

```ts
useEffect(() => { if (enabled) { ... } }, [enabled]);
```

**Why:** Hooks must be called in the same order on every render. Conditional hooks cause React to corrupt internal state between renders.
**Rule:** `react-hooks/rules-of-hooks`

---

### 2.8 Hooks in Loops

**Bad:**

```ts
items.forEach(item => { useEffect(() => { ... }, [item]); });
```

**Good:**

```ts
useEffect(() => { items.forEach(item => { ... }); }, [items]);
```

**Why:** Same reason as conditional hooks — hooks must have a stable call order.
**Rule:** `react-hooks/rules-of-hooks`

---

### 2.9 `useState` for Non-rendering Values

**Bad:**

```ts
const [timeoutId, setTimeoutId] = useState<NodeJS.Timeout | null>(null)
```

**Good:**

```ts
const timeoutRef = useRef<NodeJS.Timeout | null>(null)
```

**Why:** If changing the value shouldn't cause a re-render, use `useRef`. `useState` triggers unnecessary renders for internal bookkeeping values.
**Rule:** manual review

---

### 2.10 Async Function in `useEffect` Directly

**Bad:**

```ts
useEffect(async () => {
  const data = await fetch(url)
  setData(data)
}, [url])
```

**Good:**

```ts
useEffect(() => {
  let cancelled = false
  fetch(url)
    .then((res) => res.json())
    .then((data) => {
      if (!cancelled) setData(data)
    })
  return () => {
    cancelled = true
  }
}, [url])
```

**Why:** `useEffect` expects a cleanup function (or nothing). An async function returns a Promise, which React ignores — errors are silently swallowed.
**Rule:** `@typescript-eslint/no-misused-promises`

---

### 2.11 Missing Cleanup in `useEffect`

**Bad:**

```ts
useEffect(() => {
  window.addEventListener("resize", handleResize)
}, [])
```

**Good:**

```ts
useEffect(() => {
  window.addEventListener("resize", handleResize)
  return () => window.removeEventListener("resize", handleResize)
}, [])
```

**Why:** Missing cleanup causes memory leaks, duplicate event handlers, and stale subscriptions — especially in development with Strict Mode double-mounting.
**Rule:** `react-hooks/exhaustive-deps` / manual review

---

### 2.12 `useEffect` for Data Fetching Instead of `use()` (React 19+)

**Bad:**

```ts
const [user, setUser] = useState<User | null>(null)
useEffect(() => {
  fetchUser(id).then(setUser)
}, [id])
```

**Good:**

```ts
function UserProfile({ userId }: { userId: string }) {
  const user = use(fetchUser(userId));
  return <div>{user.name}</div>;
}
```

**Why:** `use()` integrates with Suspense, eliminates loading-state boilerplate, and avoids the cleanup/race-condition pitfalls of `useEffect` fetching.
**Rule:** `react-hooks/exhaustive-deps` / manual review

---

### 2.13 Manual Form State Instead of `useActionState` (React 19+)

**Bad:**

```ts
const [isPending, setIsPending] = useState(false);
const [error, setError] = useState<string | null>(null);
const handleSubmit = async () => { setIsPending(true); try { ... } catch (e) { setError(e); } finally { setIsPending(false); } };
```

**Good:**

```ts
const [state, formAction, isPending] = useActionState(submitAction, null)
```

**Why:** `useActionState` bundles pending state, error handling, and form submission into one hook — less boilerplate, fewer bugs.
**Rule:** manual review

---

### 2.14 Manual Optimistic UI Instead of `useOptimistic` (React 19+)

**Bad:**

```ts
const [messages, setMessages] = useState<Message[]>([])
const sendMessage = async (text: string) => {
  const prev = messages
  setMessages((m) => [...m, { text, pending: true }])
  try {
    await api.send(text)
  } catch {
    setMessages(prev)
  }
}
```

**Good:**

```ts
const [optimisticMessages, addOptimistic] = useOptimistic(
  messages,
  (state, newMsg: Message) => [...state, newMsg]
)
const sendMessage = async (text: string) => {
  addOptimistic({ text, pending: true })
  await api.send(text)
}
```

**Why:** `useOptimistic` handles rollback automatically, avoids the stale-closure problem, and integrates with the React 19 action model.
**Rule:** manual review

---

### 2.15 Patterns That Break React Compiler

**Bad:**

```ts
// Local mutation — compiler can't safely memoize
function List({ items }: { items: Item[] }) {
  const filtered: Item[] = []
  for (const item of items) {
    if (item.active) filtered.push(item)
  }
  return <ul>{filtered.map(i => <li key={i.id}>{i.name}</li>)}</ul>
}
```

**Good:**

```ts
// Immutable transform — compiler can hoist and skip
function List({ items }: { items: Item[] }) {
  const filtered = items.filter(i => i.active)
  return <ul>{filtered.map(i => <li key={i.id}>{i.name}</li>)}</ul>
}
```

**Why:** React Compiler auto-memoizes components and hooks. Local mutations (`push`, `sort`, `delete` on arrays/objects created outside hooks) force the compiler to bail out of optimization. Prefer `.filter()`, `.map()`, `.concat()`, spread, and other immutable operations.

**Rule:** `react-compiler/react-compiler` / manual review

---

### 2.16 Web API Resource Leaks

**Bad:**

```ts
useEffect(() => {
  const timer = setTimeout(() => setData(result), 1000)
  // no cleanup — timer leaks if component unmounts
}, [])
```

**Good:**

```ts
useEffect(() => {
  const timer = setTimeout(() => setData(result), 1000)
  return () => clearTimeout(timer)
}, [])
```

**Why:** Every `setTimeout`, `setInterval`, `addEventListener`, `fetch`, `IntersectionObserver`, and `ResizeObserver` created in a component or hook must have a corresponding cleanup. Leaked resources cause memory leaks, duplicate handlers, and stale state — especially in development with Strict Mode double-mounting.

**Rules (all ✅ Automated):**
- `@eslint-react/web-api-no-leaked-timeout` — setTimeout ↔ clearTimeout
- `@eslint-react/web-api-no-leaked-interval` — setInterval ↔ clearInterval
- `@eslint-react/web-api-no-leaked-event-listener` — addEventListener ↔ removeEventListener
- `@eslint-react/web-api-no-leaked-fetch` — fetch ↔ AbortController
- `@eslint-react/web-api-no-leaked-intersection-observer` — IntersectionObserver ↔ disconnect()
- `@eslint-react/web-api-no-leaked-resize-observer` — ResizeObserver ↔ disconnect()

---

## 3. React Component Design

### 3.1 `React.FC` / `FunctionComponent` Typing

**Bad:**

```ts
const MyComp: React.FC<Props> = ({ name }) => <div>{name}</div>;
```

**Good:**

```ts
function MyComp({ name }: Props) { return <div>{name}</div>; }
const MyComp = ({ name }: Props) => <div>{name}</div>;
```

**Why:** `React.FC` adds `children` implicitly, doesn't support generics well, and implies a return type of `ReactElement | null` which can mask errors.
**Rule:** `@typescript-eslint/ban-types` / manual review

---

### 3.2 Array Index as Key

**Bad:**

```ts
{items.map((item, i) => <li key={i}>{item}</li>)}
```

**Good:**

```ts
{items.map(item => <li key={item.id}>{item.name}</li>)}
```

**Why:** Index-based keys cause incorrect DOM reconciliation when items are reordered, added, or removed — leading to stale state and broken inputs.
**Rule:** `react/no-array-index-key`

---

### 3.3 Boolean Props That Should Be String Unions

**Bad:**

```ts
<Button primary secondary danger />
```

**Good:**

```ts
<Button variant="primary" />
```

**Why:** Boolean props are binary — you can't have mutually exclusive variants. String unions are type-safe, self-documenting, and extensible.
**Rule:** `react/boolean-prop-naming` / manual review

---

### 3.4 Prop Drilling Beyond 3 Levels

**Bad:**

```ts
<App user={user}> → <Layout user={user}> → <Header user={user}> → <Avatar user={user} />
```

**Good:**

```ts
// Context or state library
const UserCtx = createContext(user);
<Avatar />
```

**Why:** Prop drilling couples intermediate components to data they don't use. Context or zustand/jotai removes the coupling.
**Rule:** manual review

---

### 3.5 Default Export for Components

**Bad:**

```ts
export default function Button() { ... }
```

**Good:**

```ts
export function Button() { ... }
```

**Why:** Named exports enable IDE auto-import, explicit imports (no guessing the name), and better tree-shaking. Default exports also cause issues with React.lazy.
**Rule:** `import/no-default-export` / manual review

---

### 3.6 `children` Typed Incorrectly

**Bad:**

```ts
interface Props {
  children: React.ReactNode
}
```

**Good:**

```ts
interface Props {
  children?: React.ReactNode
}
// Or for render functions:
interface Props {
  children: (value: T) => React.ReactNode
}
```

**Why:** `children` should be optional (your component might work without children), and render-prop patterns need explicit function types.
**Rule:** `@typescript-eslint/no-unused-vars` / manual review

---

### 3.7 `...rest` Forwarding Without Narrowing

**Bad:**

```ts
function Button(props: ButtonProps) {
  return <button {...props} />;
}
```

**Good:**

```ts
function Button({ variant, ...nativeProps }: ButtonProps) {
  return <button {...nativeProps} className={cn(style[variant], nativeProps.className)} />;
}
```

**Why:** Spreading `props` directly passes invalid HTML attributes (like `variant`) to the DOM, causing React warnings and potential issues.
**Rule:** `react/forbid-dom-props` / manual review

---

### 3.8 Declaring Components Inside Other Components

**Bad:**

```ts
function Parent() {
  const Child = () => <div />;
  return <Child />;
}
```

**Good:**

```ts
function Child() { return <div />; }
function Parent() { return <Child />; }
```

**Why:** Inner components are recreated on every render, destroying React's reconciliation and forcing React to unmount/remount the child every time.
**Rule:** `react/no-unstable-nested-components`

---

### 3.9 Context Misuse — Single Context for Everything

**Bad:**

```ts
const AppContext = createContext({ user, theme, locale, notifications, ... });
```

**Good:**

```ts
const UserContext = createContext(user)
const ThemeContext = createContext(theme)
```

**Why:** A single context re-renders all consumers when any value changes. Split contexts minimize re-render scope.
**Rule:** manual review

---

### 3.10 `React.memo` Wrapping Trivially Simple Components

**Bad:**

```ts
const Label = React.memo(({ text }: { text: string }) => <span>{text}</span>);
```

**Good:**

```ts
function Label({ text }: { text: string }) { return <span>{text}</span>; }
```

**Why:** `React.memo` adds a shallow-equal comparison cost. If the component is cheap to render, memoization is slower than just rendering. With React Compiler, it's unnecessary.
**Rule:** manual review

---

### 3.11 Inline Object/Array in Props

**Bad:**

```ts
<Child config={{ key: value }} />
```

**Good:**

```ts
const config = useMemo(() => ({ key: value }), [value]);
<Child config={config} />
```

**Why:** Inline objects create a new reference every render, defeating `React.memo` on the child. Extract to a stable reference or use `useMemo`.
**Rule:** `react/jsx-no-constructed-context-values`

---

### 3.12 Huge Components (>300 Lines)

**Bad:**

```ts
function Page() {
  // 400 lines of JSX, state, effects, handlers...
}
```

**Good:**

```ts
function Page() { return <PageHeader /><PageContent /><PageFooter />; }
function PageHeader() { ... }
function PageContent() { ... }
function PageFooter() { ... }
```

**Why:** Large components are impossible to reason about, test, or memoize effectively. Split by concern; extract hooks for logic and child components for UI sections.
**Rule:** `sonarjs/cognitive-complexity`, `max-lines`, `max-lines-per-function` / manual review

---

## 4. React Router v7 (SPA Mode)

### 4.1 Using `useNavigate` Instead of `<Link>` for Internal Navigation

**Bad:**

```ts
const navigate = useNavigate();
<button onClick={() => navigate("/about")}>About</button>
```

**Good:**

```ts
<Link to="/about">About</Link>
```

**Why:** `<Link>` provides native browser behaviors: right-click → open in new tab, middle-click, accessibility, SEO. `useNavigate` loses all of these.
**Rule:** manual review

---

### 4.2 Loaders Calling Browser-Only APIs (SSR/SPA Mode Mismatch)

**Bad:**

```ts
export async function loader() {
  return { theme: localStorage.getItem("theme") }
}
```

**Good:**

```ts
export async function loader() {
  return {
    theme: typeof window !== "undefined" ? localStorage.getItem("theme") : null,
  }
}
```

**Why:** In SPA mode with `ssr: false`, the root route still renders at build time. `localStorage` is not available during that pre-render.
**Rule:** manual review

---

### 4.3 Missing `HydrateFallback` in SPA Mode

**Bad:**

```ts
// root.tsx — renders an empty shell while JS loads
export function Layout() { return <html><body><Outlet /></body></html>; }
```

**Good:**

```ts
export function Layout() { return <html><body><Outlet /></body></html>; }
export function HydrateFallback() { return <LoadingScreen />; }
```

**Why:** Without `HydrateFallback`, the user sees a blank page (or an empty `<div>`) while the SPA bundle loads and hydrates.
**Rule:** manual review

---

### 4.4 Flat Route Config Without Error Boundaries

**Bad:**

```ts
export default [index("routes/home.tsx")]
```

**Good:**

```ts
export default [layout("routes/layout.tsx", [index("routes/home.tsx")])]
// In layout.tsx: export function ErrorBoundary() { ... }
```

**Why:** Without a top-level error boundary, any uncaught error crashes the entire app or shows a white screen.
**Rule:** manual review

---

### 4.5 Over-using `useSearchParams` Instead of Co-located State

**Bad:**

```ts
const [params, setParams] = useSearchParams()
const view = params.get("view") ?? "grid"
```

**Good:**

```ts
// For UI-only state, use useState:
const [view, setView] = useState<"grid" | "list">("grid")
// For shareable state, use useSearchParams with a schema:
const [view, setView] = useSearchParamState("view", "grid")
```

**Why:** URL search params should represent shareable/browser-history state. UI-only toggle state belongs in React state to avoid URL pollution.
**Rule:** manual review

---

## 5. shadcn/ui v0.2 + Radix

### 5.1 Importing Components From Node Modules Instead of Local Source

**Bad:**

```ts
import { Button } from "shadcn"
```

**Good:**

```ts
import { Button } from "~/components/ui/button"
```

**Why:** shadcn/ui is designed as source-code — you own the components. Importing from `node_modules` means you lose customization control and get locked into a dependency.
**Rule:** manual review

---

### 5.2 Overriding `cn()` Instead of Using Variants

**Bad:**

```ts
<Button className="bg-red-500 text-white" variant="outline">Delete</Button>
```

**Good:**

```ts
<Button variant="destructive">Delete</Button>
```

**Why:** Direct class overrides bypass the design system. Use CVA variants for component-level styling, and reserve `className` for layout/parent overrides only.
**Rule:** manual review

---

### 5.3 Ignoring `asChild` Pattern

**Bad:**

```ts
<DropdownMenu.Trigger><Button>Open</Button></DropdownMenu.Trigger>
```

**Good:**

```ts
<DropdownMenu.Trigger asChild><Button>Open</Button></DropdownMenu.Trigger>
```

**Why:** Without `asChild`, React renders nested `<button>` elements, breaking accessibility and event propagation. `asChild` merges the Radix trigger props into your Button.
**Rule:** manual review

---

### 5.4 Duplicating Radix Primitives Instead of Composing

**Bad:**

```ts
function MyModal({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
}) {
  // re-implements focus trap, escape key, aria-modal...
}
```

**Good:**

```ts
function MyModal({ open, onOpenChange }: DialogProps) {
  return <Dialog open={open} onOpenChange={onOpenChange}><Dialog.Content>...</Dialog.Content></Dialog>;
}
```

**Why:** Radix provides battle-tested, accessible primitives. Re-implementing them introduces bugs, a11y violations, and unnecessary code.
**Rule:** manual review

---

### 5.5 Hardcoding Colors Instead of CSS Variables

**Bad:**

```tsx
<div className="bg-blue-500 text-white">
```

**Good:**

```tsx
<div className="bg-primary text-primary-foreground">
```

**Why:** Semantic tokens (`primary`, `muted`, `accent`) automatically switch in dark mode. Hardcoded utility colors don't, creating inconsistent themes.
**Rule:** manual review

---

### 5.6 Mixing `@shadcn/react` With Manual Component Copies

**Bad:**

```ts
// Some components from @shadcn/react, some from components/ui/
```

**Good:**

```ts
// All components sourced consistently via npx shadcn add [component]
```

**Why:** Mixed sources create version drift, inconsistent APIs, and confusion about which components can be updated how.
**Rule:** manual review

---

### 5.7 Sonner Toast Forgetting `id` for Updates

**Bad:**

```tsx
toast("Saving...")
// later — creates a second toast instead of updating
toast("Saved!")
```

**Good:**

```tsx
const { id } = toast.loading("Saving...")
await save()
toast.success("Saved!", { id })
```

**Why:** Without a shared `id`, each `toast()` creates a new toast. Passing `id` updates the existing toast in-place, preventing toast spam.
**Rule:** manual review

---

## 6. Tailwind CSS v4

### 6.1 Using `tailwind.config.js` Instead of `@theme`

**Bad:**

```ts
// tailwind.config.ts — v3 style
export default { theme: { extend: { colors: { brand: "#6366F1" } } } }
```

**Good:**

```css
/* app.css — v4 style */
@import "tailwindcss";
@theme {
  --color-brand: #6366f1;
}
```

**Why:** Tailwind v4's CSS-first config is the canonical approach. JavaScript config is deprecated and may be removed. CSS variables in `@theme` are also available outside Tailwind utilities.
**Rule:** manual review

---

### 6.2 Using `@tailwind` Directives Instead of `@import`

**Bad:**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

**Good:**

```css
@import "tailwindcss";
```

**Why:** The `@tailwind` directives are v3 syntax. v4 uses a single `@import` that automatically registers all layers. The old syntax may produce warnings or fail in v4.
**Rule:** manual review

---

### 6.3 Over-using `@apply`

**Bad:**

```css
.btn {
  @apply rounded bg-blue-500 px-4 py-2 text-white;
}
```

**Good:**

```css
/* Use utility classes in JSX directly, or extract to a component */
<button className="px-4 py-2 bg-blue-500 text-white rounded">
```

**Why:** `@apply` is discouraged in v4 and may be removed. It recreates the very problem Tailwind solves (separate CSS files) and produces larger CSS bundles.
**Rule:** manual review

---

### 6.4 Using Hex Colors Instead of OKLCH

**Bad:**

```css
@theme {
  --color-primary: #6366f1;
}
```

**Good:**

```css
@theme {
  --color-primary: oklch(0.53 0.24 280);
}
```

**Why:** v4's default palette uses OKLCH for perceptual uniformity. Hex colors don't respond to `color-mix()` or relative color syntax as well. OKLCH also produces smoother dark-mode variants.
**Rule:** manual review

---

### 6.5 Ignoring `darkMode: "selector"` for Class-Based Dark Mode

**Bad:**

```css
/* v4 defaults to @media (prefers-color-scheme: dark) */
```

**Good:**

```ts
// react-router.config.ts or app.css
// Ensure dark mode uses class-based strategy for programmatic control
```

**Why:** `@media` dark mode follows the OS setting — users can't toggle independently. Most apps need a manual toggle with persistence.
**Rule:** manual review

---

### 6.6 Massive JSX Utility Chains Without Organization

**Bad:**

```tsx
<div className="flex items-center justify-between px-4 py-3 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 hover:shadow-md transition-shadow duration-200">
```

**Good:**

```tsx
<div className={cn("card", className)}>
```

**Why:** Long utility chains are hard to read and maintain. Extract common patterns to a reusable component or use `cn()` with conditional variants.
**Rule:** manual review

---

## 7. State & Persistence (Dexie + OPFS)

### 7.1 Looping `put()` Instead of `bulkPut()`

**Bad:**

```ts
for (const item of items) {
  await db.items.put(item)
}
```

**Good:**

```ts
await db.items.bulkPut(items)
```

**Why:** Each `put()` creates a separate IndexedDB transaction. `bulkPut` batches them into a single transaction, 10-100x faster for large datasets.
**Rule:** manual review

---

### 7.2 Using `filter()` Instead of `where()` for Indexed Fields

**Bad:**

```ts
const results = await db.items.filter((i) => i.category === "books").toArray()
```

**Good:**

```ts
const results = await db.items.where("category").equals("books").toArray()
```

**Why:** `filter()` scans every record in memory. `where()` uses the IndexedDB index, which is orders of magnitude faster for large datasets.
**Rule:** manual review

---

### 7.3 Missing Schema Versioning

**Bad:**

```ts
const db = new Dexie("AppDB")
db.version(1).stores({ items: "++id, name" })
```

**Good:**

```ts
const db = new Dexie("AppDB")
db.version(1).stores({ items: "++id, name" })
db.version(2).stores({ items: "++id, name, category" })
```

**Why:** Schema changes without versioning cause data loss — IndexedDB drops stores that don't match the current schema. Each schema change needs a new version.
**Rule:** manual review

---

### 7.4 Over-using `liveQuery` for Non-reactive Data

**Bad:**

```ts
const config = useLiveQuery(() => db.config.toArray())
```

**Good:**

```ts
const config = await db.config.get("viewer")
```

**Why:** `liveQuery` sets up an observable subscription that re-renders the component on every DB change. For one-time reads (config load on mount), a direct query is simpler and doesn't cause re-renders.
**Rule:** manual review

---

### 7.5 Not Evicting Stale Data

**Bad:**

```ts
// Never removes old data — store grows unbounded
```

**Good:**

```ts
export async function evictStaleData() {
  const count = await db.documents.count()
  if (count > MAX_DOCUMENTS) {
    const oldest = await db.documents
      .orderBy("lastOpened")
      .limit(count - MAX_DOCUMENTS)
      .primaryKeys()
    await db.documents.bulkDelete(oldest)
  }
}
```

**Why:** IndexedDB has storage limits (usually ~50-80% of disk). Without eviction, the app will fail to save data silently once the quota is reached.
**Rule:** manual review

---

### 7.6 OPFS Holds File References Instead of Blob URLs

**Bad:**

```ts
// Keeps fileHandle open indefinitely
const fileHandle = await opfsRoot.getFileHandle("doc.pdf")
```

**Good:**

```ts
const fileHandle = await opfsRoot.getFileHandle("doc.pdf")
const file = await fileHandle.getFile()
const blobUrl = URL.createObjectURL(file)
// Use blobUrl, then revoke when done
```

**Why:** Holding file handles prevents other tabs from accessing the file and can leak memory. Convert to blob URLs for standard web APIs and revoke them when the document is closed.
**Rule:** manual review

---

## 8. PWA / Service Workers

### 8.1 Missing SW Update Handling

**Bad:**

```ts
// User never knows there's a new version
```

**Good:**

```ts
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    window.location.reload()
  })
}
```

**Why:** Without update handling, users run stale code indefinitely. The SW updates silently but the old page keeps running until closed.
**Rule:** manual review

---

### 8.2 Using `generateSW` When Custom Logic Is Needed

**Bad:**

```ts
VitePWA({ strategies: "generateSW" })
// Then try to add custom caching logic elsewhere
```

**Good:**

```ts
VitePWA({ strategies: "injectManifest", srcDir: "app", filename: "sw.ts" })
```

**Why:** `generateSW` auto-generates the SW from config — you can't add custom logic (e.g., background sync, custom fetch handling). `injectManifest` gives full control.
**Rule:** manual review

---

### 8.3 Not Using `self.__WB_MANIFEST` in Custom SW

**Bad:**

```ts
// sw.ts — no precache manifest
```

**Good:**

```ts
import { precacheAndRoute } from "workbox-precaching"
precacheAndRoute(self.__WB_MANIFEST)
```

**Why:** Without the injection point, Workbox doesn't know which assets to precache, so the app won't work offline.
**Rule:** manual review

---

### 8.4 Aggressive Cache-Only Strategy for Dynamic Content

**Bad:**

```ts
registerRoute(/\/api\//, new CacheFirst())
```

**Good:**

```ts
registerRoute(
  /\/api\//,
  new NetworkFirst({ cacheName: "api-cache", networkTimeoutSeconds: 3 })
)
```

**Why:** `CacheFirst` for API responses means the user sees stale data until you manually invalidate the cache. `NetworkFirst` shows fresh data on good connections with a fallback to cache.
**Rule:** manual review

---

### 8.5 Forgetting to Clean Up Old Caches

**Bad:**

```ts
self.addEventListener("activate", (event) => {
  clientsClaim()
})
```

**Good:**

```ts
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys()
      await Promise.all(
        cacheNames
          .filter((n) => n !== CURRENT_CACHE)
          .map((n) => caches.delete(n))
      )
      await clientsClaim()
    })()
  )
})
```

**Why:** Old caches consume disk space indefinitely. SW updates don't automatically clean up previous cache versions.
**Rule:** manual review

---

## 9. Motion v12 (framer-motion successor)

### 9.1 Using `framer-motion` Import Instead of `motion/react`

**Bad:**

```ts
import { motion, AnimatePresence } from "framer-motion"
```

**Good:**

```ts
import { motion, AnimatePresence } from "motion/react"
```

**Why:** The library has rebranded to "Motion". The `framer-motion` package is legacy. `motion/react` is the canonical import path for v12+.
**Rule:** manual review

---

### 9.2 Not Using `LazyMotion` for Bundle Reduction

**Bad:**

```ts
// Always imports full Motion bundle
<motion.div animate={{ x: 100 }} />
```

**Good:**

```ts
import { LazyMotion, m, domAnimation } from "motion/react";
<LazyMotion features={domAnimation}>
  <m.div animate={{ x: 100 }} />
</LazyMotion>
```

**Why:** Full Motion bundle is ~35KB gzipped. `LazyMotion` with `domAnimation` loads only the subset needed, reducing bundle by ~60%.
**Rule:** manual review

---

### 9.3 Animating Non-GPU Properties

**Bad:**

```ts
<motion.div animate={{ width: 200 }} />
```

**Good:**

```ts
<motion.div animate={{ scaleX: 2 }} />
```

**Why:** `width` triggers layout recalculation. `transform` (scale, translate, rotate) runs on the compositor thread, avoiding layout thrashing for 60fps.
**Rule:** manual review

---

### 9.4 Forgetting `unique key` on `AnimatePresence` Children

**Bad:**

```ts
<AnimatePresence>
  {items.map(item => <motion.div>{item}</motion.div>)}
</AnimatePresence>
```

**Good:**

```ts
<AnimatePresence>
  {items.map(item => <motion.div key={item.id}>{item}</motion.div>)}
</AnimatePresence>
```

**Why:** `AnimatePresence` uses `key` to detect which elements entered/exited. Without unique keys, exit animations won't play.
**Rule:** manual review

---

### 9.5 Ignoring `useReducedMotion`

**Bad:**

```ts
<motion.div animate={{ x: 100, rotate: 360 }} />
```

**Good:**

```ts
const prefersReduced = useReducedMotion();
<motion.div animate={prefersReduced ? { opacity: 1 } : { x: 100, rotate: 360 }} />
```

**Why:** ~5% of users have motion sensitivity (vestibular disorders). Ignoring OS-level "reduce motion" settings is an accessibility violation.
**Rule:** manual review

---

### 9.6 Over-using Variants for Simple One-Off Animations

**Bad:**

```ts
const variants = { hidden: { opacity: 0 }, visible: { opacity: 1 } };
<motion.div variants={variants} initial="hidden" animate="visible" />
```

**Good:**

```ts
<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
```

**Why:** Variants add indirection and are best for coordinated parent/child animation. For simple one-off animations, inline props are clearer.
**Rule:** manual review

---

## 10. Testing (Vitest + React Testing Library)

### 10.1 Using `getByTestId` as Default Query

**Bad:**

```ts
const btn = screen.getByTestId("submit-btn")
```

**Good:**

```ts
const btn = screen.getByRole("button", { name: /submit/i })
```

**Why:** `getByRole`/`getByLabelText`/`getByText` test how users actually find elements. `getByTestId` is implementation-detailed and doesn't validate accessibility.
**Rule:** manual review

---

### 10.2 Using `fireEvent` Instead of `userEvent`

**Bad:**

```ts
fireEvent.click(button)
```

**Good:**

```ts
await userEvent.click(button)
```

**Why:** `fireEvent` dispatches a single event. `userEvent` simulates the full user interaction (hover, focus, mousedown, mouseup, click) — catching bugs like disabled states not preventing click.
**Rule:** manual review

---

### 10.3 Testing Implementation Details

**Bad:**

```ts
expect(container.querySelector(".modal")).toBeInTheDocument()
```

**Good:**

```ts
expect(screen.getByRole("dialog")).toBeInTheDocument()
```

**Why:** Tests that query by className or DOM structure break on every CSS change. Role-based queries survive refactoring.
**Rule:** manual review

---

### 10.4 Using `getBy` Instead of `findBy` for Async Elements

**Bad:**

```ts
const toast = screen.getByText("Saved!")
```

**Good:**

```ts
const toast = await screen.findByText("Saved!")
```

**Why:** `getBy` throws immediately if the element isn't in the DOM. `findBy` retries (up to 1s default) for async-rendered elements.
**Rule:** manual review

---

### 10.5 Not Wrapping State Updates in `act`

**Bad:**

```ts
await new Promise((r) => setTimeout(r, 100))
expect(screen.getByText("done")).toBeInTheDocument()
```

**Good:**

```ts
await waitFor(() => expect(screen.getByText("done")).toBeInTheDocument())
```

**Why:** Raw timeouts are flaky. `waitFor` uses `act` internally and polls the assertion at React's rendering cadence.
**Rule:** manual review

---

### 10.6 Snapshot Testing Large Trees

**Bad:**

```ts
expect(container).toMatchSnapshot()
```

**Good:**

```ts
expect(screen.getByRole("heading")).toHaveTextContent("Welcome")
```

**Why:** Large snapshots are rarely reviewed, frequently break on trivial changes, and provide no meaningful confidence.
**Rule:** manual review

---

### 10.7 Over-Mocking Dependencies

**Bad:**

```ts
vi.mock("../../hooks/use-auth")
vi.mock("../../lib/api")
vi.mock("../../components/header")
```

**Good:**

```ts
// Mock only external boundaries (network, storage), not internal modules
import { server } from "../mocks/server"
beforeAll(() => server.listen())
```

**Why:** Mocking internal modules decouples tests from implementation. Integration-testing real modules catches more bugs and survives refactoring.
**Rule:** manual review

---

### 10.8 Not Using `fake-indexeddb` for Dexie Tests

**Bad:**

```ts
// Tests hit real IndexedDB — flaky, slow, requires browser
```

**Good:**

```ts
import "fake-indexeddb/auto"
// Now Dexie works in jsdom without a real browser
```

**Why:** Real IndexedDB isn't available in jsdom. `fake-indexeddb` provides an in-memory implementation that makes Dexie tests fast and deterministic.
**Rule:** manual review

---

## 11. Architecture & Organization

### 11.1 File-Type Top-Level (Components, Hooks, Utils) Without Feature Grouping

**Bad:**

```
src/
  components/ (Button.tsx, UserCard.tsx, LoginForm.tsx, ...)
  hooks/ (useAuth.ts, useViewer.ts, useTheme.ts, ...)
```

**Good:**

```
src/
  features/
    auth/ (components/, hooks/, api/, types/)
    viewer/ (components/, hooks/, engine/, types/)
  components/ui/ (shared primitives only)
  hooks/ (genuinely cross-cutting hooks only)
```

**Why:** Flat file-type organization scatters feature logic across 30 directories. Feature-first grouping co-locates related code, making it easier to add/modify/remove features.
**Rule:** manual review

---

### 11.2 Barrel Files That Re-export Everything

**Bad:**

```ts
// features/auth/index.ts
export * from "./auth-api"
export * from "./auth-types"
export * from "./auth-hooks"
export * from "./auth-components"
```

**Good:**

```ts
// No barrel file — import directly:
import { useAuth } from "~/features/auth/hooks/use-auth"
```

**Why:** Barrel files create circular dependency risks, increase module resolution time, and cause tree-shaking failures. Explicit imports are clearer for both humans and bundlers.
**Rule:** manual review

---

### 11.3 Circular Dependencies Between Modules

**Bad:**

```ts
// a.ts → imports from b.ts
// b.ts → imports from a.ts
```

**Good:**

```ts
// Extract shared types to a third module:
// types.ts → used by both a.ts and b.ts
```

**Why:** Circular dependencies cause runtime errors (undefined imports), confusing initialization order, and fragile test setup.
**Rule:** `import/no-cycle`

---

### 11.4 Cognitive Complexity > 15 (SonarJS)

**Bad:**

```ts
function process(data: Input) {
  if (data.a) {
    for (const x of data.b) {
      if (x.c) {
        while (x.d) {
          // 3 levels of nesting — complexity > 20
        }
      }
    }
  }
}
```

**Good:**

```ts
function process(data: Input) {
  if (!data.a) return
  for (const x of data.b) {
    processItem(x)
  }
}
function processItem(x: Item) {
  if (!x.c) return
  handleNested(x)
}
```

**Why:** High cognitive complexity means the code is hard to understand, test, and modify. Extract conditions into early returns and nested logic into named functions.
**Rule:** `sonarjs/cognitive-complexity`, `max-depth`

---

### 11.5 Nested Ternary Operators

**Bad:**

```ts
const label = status === "active" ? "On" : status === "pending" ? "..." : "Off"
```

**Good:**

```ts
const labels: Record<Status, string> = {
  active: "On",
  pending: "...",
  inactive: "Off",
}
const label = labels[status]
```

**Why:** Nested ternaries are nearly impossible to read at a glance. A lookup table or early-return `if` chain is clearer.
**Rule:** `sonarjs/no-nested-conditional` / manual review

---

### 11.6 Magic Numbers and Strings

**Bad:**

```ts
if (age > 65) { ... }
```

**Good:**

```ts
const RETIREMENT_AGE = 65;
if (age > RETIREMENT_AGE) { ... }
```

**Why:** Magic values have no semantic meaning. Named constants document intent and make it easy to find/change the value.
**Rule:** `sonarjs/no-magic-numbers` (configured threshold)

---

### 11.7 God Object / Parameter Object

**Bad:**

```ts
function save(name: string, email: string, age: number, role: string, active: boolean, ...) { }
```

**Good:**

```ts
interface SaveUserParams {
  name: string
  email: string
  age: number
  role: string
  active: boolean
}
function save(params: SaveUserParams) {}
```

**Why:** Functions with 6+ parameters are impossible to call correctly without checking the source. A parameter object is self-documenting and extensible.
**Rule:** `max-params` (default 4)

---

### 11.8 Logic Mixed Into JSX Instead of Extracted Into Hooks

**Bad:**

```tsx
function Page() {
  const [items, setItems] = useState<Item[]>([])
  return <div>{items.filter(i => i.active).sort((a, b) => a.name.localeCompare(b.name)).map(i => <span key={i.id}>{i.name}</span>)}</div>
}
```

**Good:**

```tsx
function useFilteredItems(items: Item[]) {
  return useMemo(() => items.filter(i => i.active).sort((a, b) => a.name.localeCompare(b.name)), [items])
}
function Page() {
  const [items] = useState<Item[]>([])
  const visible = useFilteredItems(items)
  return <div>{visible.map(i => <span key={i.id}>{i.name}</span>)}</div>
}
```

**Why:** Inline chained logic in JSX is untestable, unreadable, and can't be reused. Extract data transformations into hooks or pure functions. Component's job is layout, not computation.

**Rule:** `sonarjs/cognitive-complexity`, `max-lines-per-function` / manual review

---

### 11.9 Huge `useEffect` Dependency Arrays

**Bad:**

```ts
useEffect(() => {
  // 30 lines of logic
}, [a, b, c, d, e, f, g, h])
```

**Good:**

```ts
useEffect(() => {
  handleComplexEffect()
}, [a])
// Or split into multiple focused effects
```

**Why:** Effect deps are a contract — when any dep changes, the entire effect re-runs. Large dep arrays mean the effect runs too often and is hard to reason about.
**Rule:** manual review

---

## 12. Performance & Bundle

### 12.1 Not Using `React.lazy` for Heavy Routes

**Bad:**

```ts
import { ViewerPage } from "./pages/viewer"
```

**Good:**

```ts
const ViewerPage = lazy(() => import("./pages/viewer"))
```

**Why:** Synchronous imports add 100% of the module's size to the initial bundle. Lazy loading defers it until the user navigates to that route.
**Rule:** manual review

---

### 12.2 Not Splitting Third-Party Vendors by Domain

**Bad:**

```ts
// All node_modules in one chunk
```

**Good:**

```ts
// vite.config.ts
output: { manualChunks(id) {
  if (id.includes("three")) return "vendor-three";
  if (id.includes("pdfjs-dist")) return "vendor-pdfjs";
  if (id.includes("katex")) return "vendor-katex";
}}
```

**Why:** A single vendor chunk forces users to download all third-party code, even if they never visit the PDF or 3D pages. Domain-based splitting loads only what's needed.
**Rule:** manual review

---

### 12.3 `useMemo` for Simple Expressions (Post React Compiler)

**Bad:**

```ts
const config = useMemo(() => ({ key: value }), [value])
```

**Good:**

```ts
const config = { key: value } // React Compiler handles memoization
```

**Why:** With React Compiler enabled, manual `useMemo` is redundant for most cases. The compiler automatically stabilizes values when safe. Reserve manual memoization for interop with non-React libraries.
**Rule:** manual review

---

### 12.4 Context Value That Changes Too Often

**Bad:**

```ts
<ThemeCtx.Provider value={{ theme, setTheme, user, locale, ... }}>
```

**Good:**

```ts
<ThemeCtx.Provider value={useMemo(() => ({ theme, setTheme }), [theme])}>
```

**Why:** Context re-renders ALL consumers when the value changes. If the value changes on every interaction (e.g., mouse position), the entire subtree re-renders.
**Rule:** manual review

---

### 12.5 Not Using `useDeferredValue` for Heavy Lists

**Bad:**

```ts
const filtered = items.filter((i) => i.name.includes(query))
// Re-renders the entire list on every keystroke
```

**Good:**

```ts
const deferredQuery = useDeferredValue(query)
const filtered = useMemo(
  () => items.filter((i) => i.name.includes(deferredQuery)),
  [items, deferredQuery]
)
```

**Why:** `useDeferredValue` lets urgent keystrokes stay responsive while deferring the expensive list re-render to a lower-priority frame.
**Rule:** manual review

---

### 12.6 `motion` Bundle Cost on Every Page

**Bad:**

```ts
// In a shared layout — loads full motion library everywhere
import { motion } from "motion/react"
```

**Good:**

```ts
// Only import motion in the component that uses it
const FadeIn = lazy(() => import("./fade-in"))
```

**Why:** `motion` is ~35KB gzipped. Lazy loading animation components and using `LazyMotion` with `domAnimation` ensures users who never see animations don't pay for them.
**Rule:** manual review

---

### 12.7 Heavy Imports From Wrong Entry Points

**Bad:**

```ts
import { debounce } from "lodash" // imports entire lodash
```

**Good:**

```ts
import debounce from "lodash/debounce" // imports only debounce
// Or better: native Promise-based patterns
```

**Why:** Importing from the top-level barrel (`lodash`) imports the entire library. Sub-path imports (`lodash/debounce`) tree-shake to the function alone.
**Rule:** `import/no-extraneous-dependencies` / manual review

---

### 12.8 Three.js / heavy library Without Cleanup

**Bad:**

```ts
useEffect(() => {
  const scene = new THREE.Scene()
  renderer.render(scene, camera)
  // No cleanup
}, [])
```

**Good:**

```ts
useEffect(() => {
  const scene = new THREE.Scene()
  // ...setup
  return () => {
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose()
    })
    renderer.dispose()
  }
}, [])
```

**Why:** Three.js allocates GPU memory (textures, geometries, buffers) that isn't freed by GC. Missing cleanup causes memory leaks that crash the tab.
**Rule:** manual review

---

## External Resources

### Linter Rulebases (Structured Anti-pattern → Fix)

- **[typescript-eslint Rules](https://typescript-eslint.io/rules/)** — 100+ rules with Bad/Good code for every TypeScript pattern
- **[eslint-plugin-react-hooks](https://www.npmjs.com/package/eslint-plugin-react-hooks)** — `rules-of-hooks`, `exhaustive-deps`, plus React Compiler rules
- **[eslint-plugin-sonarjs](https://github.com/SonarSource/eslint-plugin-sonarjs)** — Cognitive complexity, bug detection, code smells
- **[ESLint Core Rules](https://eslint.org/docs/latest/rules/)** — `no-unused-vars`, `no-console`, `eqeqeq`, and 200+ built-in rules

### Architecture & Best Practice Guides

- **[Bulletproof React](https://github.com/alan2207/bulletproof-react)** — Enterprise React architecture, folder structure, component patterns
- **[React TypeScript Cheatsheet](https://react-typescript-cheatsheet.netlify.app/)** — Industry gold standard for typing React with TypeScript
- **[Clean Code TypeScript](https://github.com/labs42io/clean-code-typescript)** — Robert C. Martin's Clean Code adapted for TypeScript, Bad/Good format

### Official Documentation

- **[React 19 Blog](https://react.dev/blog/2024/12/05/react-19)** — Actions, `use()`, `useActionState`, `useOptimistic`, Server Components
- **[React Compiler v1.0](https://react.dev/blog/2025/10/07/react-compiler-1)** — Automatic memoization, what it replaces, migration guide
- **[React Router v7 SPA Guide](https://reactrouter.com/how-to/spa)** — SPA mode setup, HydrateFallback, SPA best practices
- **[shadcn/ui Docs](https://ui.shadcn.com/)** — Component installation, theming, Radix integration
- **[Tailwind CSS v4](https://tailwindcss.com/blog/tailwindcss-v4)** — CSS-first config, `@theme`, OKLCH colors, Oxide engine
- **[Dexie.js Best Practices](https://dexie.org/docs/Tutorial/Best-Practices)** — Schema versioning, bulk operations, transactions, `liveQuery`
- **[vite-plugin-pwa](https://vite-pwa-org.netlify.app/guide/)** — `injectManifest`, Workbox strategies, SW lifecycle
- **[Motion (React)](https://motion.dev/)** — LazyMotion, `motion/react` import, accessibility, performance
- **[React Testing Library](https://testing-library.com/docs/react-testing-library/intro/)** — User-centric queries, async patterns, `user-event` vs `fireEvent`
- **[Vitest](https://vitest.dev/)** — Jest-compatible API, ESM, coverage, `vi.mock` patterns

### Key Articles (2025-2026)

- [React 19 in Mid-2026: What We Ship, What We Removed](https://techglock.com/blog/react-19-in-mid-2026-trends-patterns-migration-order)
- [7 React Anti-Patterns Killing Your Performance (2026)](https://stacknotice.com/blog/react-anti-patterns-performance-2026)
- [React Compiler vs Manual Memoization](https://blog.openreplay.com/react-compiler-vs-manual-memoization/)
- [React Performance Patterns: Rendering, Memoization, Scheduling](https://sujeet.pro/articles/react-performance-patterns)
- [shadcn/ui Best Practices for 2026](https://medium.com/write-a-catalyst/shadcn-ui-best-practices-for-2026-444efd204f44)
- [Tailwind CSS v4 Design Tokens Migration](https://www.oneminutebranding.com/blog/tailwind-v4-design-tokens)
- [Motion in Production: Layout Animations & Accessible Motion](https://dev.to/bishopz/motion-motionreact-in-production-layout-animations-and-accessible-motion-patterns-16ln)
- [Dexie.js: IndexedDB Architecture Guide](https://dev.to/maxxmini/storing-financial-data-in-the-browser-an-indexeddb-dexiejs-architecture-guide-pf1)
- [Testing React with Vitest: Best Practices](https://blog.incubyte.co/blog/vitest-react-testing-library-guide)
- [React Compiler in Production: Migration Strategies](https://letsbuildsolutions.com/blog/web-engineering/react-compiler-in-production-automatic-memoization-build-time-optimization-and-migration-strategies-for-existing-codebases)

---

_Maintain this toolkit as patterns evolve. Add entries when new anti-patterns are identified during code reviews. Remove entries when linters or compilers make them obsolete._
