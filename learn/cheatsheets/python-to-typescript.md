# Cheat-sheet · Python → TypeScript

A side-by-side for reading and writing the TypeScript in this repo. Concepts and traps are explained in
[02 · TypeScript for Python devs](../01-foundations/02-typescript-for-python-devs.md); this page is
the quick lookup. Examples marked *(repo)* are real code you can search for.

## Syntax basics

| Python | TypeScript | Notes |
|---|---|---|
| `x = 1` | `const x = 1;` / `let x = 1;` | `const` can't be reassigned (its contents can still change). Never use `var`. |
| `# comment` | `// comment` · `/* block */` · `/** doc */` | `/** ... */` is a doc comment that VS Code shows on hover. |
| indentation | `{ ... }` | Semicolons are optional but this repo uses them. |
| `True` / `False` / `None` | `true` / `false` / `null` (and `undefined`) | See "Nothing" below. |
| `and` / `or` / `not` | `&&` / `\|\|` / `!` | |
| `==` | `===` | `==` converts types (`"5" == 5` is true). Always `===` / `!==`. |
| `a if cond else b` | `cond ? a : b` | |
| `x // y` | `Math.floor(x / y)` | `/` always gives a float. `%` keeps the sign of the left side (`-7 % 3` is `-1`; Python gives `2`). |
| `x ** y` | `x ** y` | Same. |
| `f"{n} days"` | `` `${n} days` `` | Template literal (backticks). Not inside `t()`: the i18n checker forbids it. |
| `print(x)` | `console.log(x)` | |
| `pass` | `{}` | |

## Functions

| Python | TypeScript |
|---|---|
| `def add(a: int, b: int) -> int:` | `function add(a: number, b: number): number { ... }` |
| `lambda x: x * 2` | `(x) => x * 2` |
| `def f(n, rnd=random.random):` | `function f(n: number, rnd: () => number = Math.random)` (*repo*: `randInt`) |
| keyword arguments `f(prior=p, extra=50)` | one options object: `f({ prior: p, extra: 50 })` (*repo*: `whatIfToday`) |
| `*args` | `...args: number[]` |
| `a, b = pair` | `const [a, b] = pair;` |
| `d["x"], d["y"]` unpacking | `const { x, y } = obj;` |

## Types

| Python (typing) | TypeScript |
|---|---|
| `int`, `float` | `number` (one type for both) |
| `str`, `bool` | `string`, `boolean` |
| `list[int]` | `number[]` |
| `Sequence[int]` (read-only) | `readonly number[]` |
| `tuple[str, int]` | `[string, number]` |
| `dict[str, int]` | `Record<string, number>` |
| `Optional[int]` / `int \| None` | `number \| null` (value may be empty) or `x?: number` (key may be missing) |
| `Union[A, B]` / `A \| B` | `A \| B` |
| `Literal["en", "zh"]` | `"en" \| "zh"` (*repo*: `type Lang` in `shared/i18n.ts`) |
| `TypedDict` / `@dataclass` (shape only) | `interface Pt { date: string; value: number }` or `type Pt = { ... }` |
| `Protocol` | any interface: TypeScript is structural |
| `TypeVar` / `def f[T](x: T) -> T` | `function f<T>(x: T): T` |
| `Any` | `any` (avoid) · `unknown` (safe: must narrow before use) |
| `TypeGuard[Lang]` | `(x: unknown): x is Lang` (*repo*: `isLang`) |
| `Final` / frozen constant | `as const` (*repo*: `RARITIES` in `shared/levels.ts`) |
| `cast(T, x)` | `x as T` (unchecked) |
| `assert x is not None` (for mypy) | `x!` (non-null assertion, unchecked) |
| `Enum` | prefer a literal union; derive it from data with `(typeof LIST)[number]` |

## Nothing: `None` vs `null` / `undefined`

| Python | TypeScript |
|---|---|
| `x is None` | `x === null` (or `x == null` to catch both `null` and `undefined`, a common exception to the `===` rule) |
| `d.get("k")` → `None` | `obj.k` → `undefined` |
| `x if x is not None else 0` | `x ?? 0` |
| `a.b if a else None` | `a?.b` |
| `x or 0` | `x \|\| 0` (careful: also replaces `0` and `""`) |

## Collections

| Python | TypeScript |
|---|---|
| `len(xs)` | `xs.length` |
| `xs.append(x)` | `xs.push(x)` |
| `xs[-1]` | `xs.at(-1)` (returns `T \| undefined`) or `xs[xs.length - 1]` |
| `xs[1:3]` | `xs.slice(1, 3)` |
| `x in xs` | `xs.includes(x)` |
| `sorted(xs)` | `[...xs].sort((a, b) => a - b)` (`sort()` is in place and compares as text by default) |
| `[f(x) for x in xs]` | `xs.map((x) => f(x))` |
| `[x for x in xs if p(x)]` | `xs.filter((x) => p(x))` |
| `sum(xs)` | `xs.reduce((a, b) => a + b, 0)` |
| `any(...)` / `all(...)` | `xs.some(p)` / `xs.every(p)` |
| `next(x for x in xs if p(x))` | `xs.find(p)` (returns `undefined` if none) |
| `enumerate(xs)` | `xs.map((x, i) => ...)` or `for (const [i, x] of xs.entries())` |
| `range(n)` | `Array.from({ length: n }, (_, i) => i)` |
| `for x in xs:` | `for (const x of xs) { ... }` (`of`, not `in`: `in` iterates keys) |
| `dict` with string keys | plain object `{ a: 1 }`; `Object.keys/values/entries(obj)` |
| `dict` with any keys, ordered | `new Map<K, V>()`: `.get`, `.set`, `.has`, `.size` |
| `set()` | `new Set<T>()`: `.add`, `.has`, `.size`; `[...set]` to list |
| `{**a, "x": 1}` | `{ ...a, x: 1 }` (spread) |
| `[*a, *b]` | `[...a, ...b]` |
| `json.dumps(x)` / `json.loads(s)` | `JSON.stringify(x)` / `JSON.parse(s)` |

## Classes and errors

| Python | TypeScript |
|---|---|
| `class ApiError(Exception):` | `class ApiError extends Error { ... }` (*repo*: `src/api.ts`, `HttpError` in `worker/db.ts`) |
| `def __init__(self, status): self.status = status` | `constructor(public status: number) { super(); }` (parameter property) |
| `self` | `this` |
| `raise ValueError("x")` | `throw new Error("x")` |
| `try: ... except ValueError as e: ... finally: ...` | `try { ... } catch (e) { ... } finally { ... }` (one catch; check `e instanceof X`) |
| `isinstance(e, HttpError)` | `e instanceof HttpError` |

## Async

| Python (asyncio) | TypeScript |
|---|---|
| `async def f() -> int:` | `async function f(): Promise<number>` |
| `await f()` | `await f()` |
| `asyncio.gather(a(), b())` | `await Promise.all([a(), b()])` |
| `asyncio.sleep(0.4)` | `await new Promise((ok) => setTimeout(ok, 400))` (*repo*: `api()` retry) |
| `asyncio.run(main())` | not needed: the event loop always runs |
| coroutine doesn't start until awaited | an async call **starts immediately**; `void f()` marks deliberate fire-and-forget |
| `requests.get(url).json()` | `await (await fetch(url)).json()` |

## Modules and packaging

| Python | TypeScript / npm |
|---|---|
| `from shared.health import bmi, ema` | `import { bmi, ema } from "../shared/health";` (relative path, no `.ts`) |
| `import shared.health as h` | `import * as h from "../shared/health";` |
| public by default, `_private` by convention | private by default; `export` to share |
| `if TYPE_CHECKING:` imports | `import type { GameState } from "../shared/types";` |
| `pyproject.toml` | `package.json` |
| lock file (`uv.lock`, `poetry.lock`) | `package-lock.json` |
| venv / `site-packages` | `node_modules/` |
| `pip install x` / `uv add x` | `npm install x` (`-D` for dev tools) |
| exact reinstall from the lock | `npm ci` |
| `python -m tool` | `npx tool` |
| `make test` / `uv run pytest` | `npm run test` (the `scripts` block) |
| `mypy --strict` | `tsc` with `"strict": true` (`npm run typecheck`) |

## Testing

| pytest | vitest |
|---|---|
| `test_*.py` | `tests/*.test.ts` (see `vitest.config.ts`) |
| `def test_x(): assert a == b` | `it("x", () => { expect(a).toEqual(b); })` |
| `assert a is b` / numbers | `expect(a).toBe(b)` |
| `pytest.approx(0.3)` | `expect(x).toBeCloseTo(0.3)` |
| `with pytest.raises(E):` | `expect(() => f()).toThrow(E)` |
| class grouping | `describe("group", () => { ... })` |
| `pytest -k name path` | `npx vitest run tests/file.test.ts -t "name"` |
| `pytest --lf` / watch plugins | `npx vitest` (watch mode) |
| monkeypatch / mocks | `vi.fn()`, `vi.spyOn()`; better, inject the dependency (*repo*: `randInt(n, rnd)`) |

## Validation: Pydantic ↔ zod

| Pydantic | zod |
|---|---|
| `class Band(BaseModel): name: str; start: int` | `const Band = z.object({ name: z.string(), start: z.number().int() })` |
| `Band.model_validate(data)` | `Band.parse(data)` (throws) / `Band.safeParse(data)` (returns success or error) |
| the class is the type | `type Band = z.infer<typeof Band>` |
| `Field(ge=0, le=20000)` | `z.number().int().min(0).max(20000)` |

This repo has no zod; it validates by hand (`bandsProblem` in `shared/emaplan.ts`, the whitelists in
`worker/crud.ts`). In LLM apps, zod or Pydantic schemas also define tool inputs and structured outputs.

## Official references

- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
- [MDN JavaScript reference](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference)
- [Vitest API: expect](https://vitest.dev/api/expect.html)
- [zod](https://zod.dev/)
- [Python typing module](https://docs.python.org/3/library/typing.html)
