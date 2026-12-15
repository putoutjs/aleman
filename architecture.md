# Four Menus, One Package: The Architecture of `aleman`

*A field guide to `menu`, `nemo`, `menos`, and `lunes`: why there are four
implementations of the same context menu in one repository, what each one
actually got right, and what it cost.*

***

## Why does one package contain four menus?

Most UI libraries ship one component per concept. `aleman` ships **four**
implementations of the exact same context menu, with the same keyboard
shortcuts, the same hover behavior, and the same pixel-identical look
(`test-e2e/client/menu-look` diffs raw PNG buffers between them and fails
the build if they drift), and it keeps all four in the tree at once.

That is not an accident or technical debt left over from a half-finished
migration. It is a deliberate lineage: each engine is a hypothesis about how
to represent **one hard problem**, *the state of an open menu, and how a DOM
event changes it*, and the repository keeps every hypothesis alive because
each one answers a different question well.

```
        menu                          v2 (framework)
   (mutable object state)                  │
         │                                 │
         │  "can we make the state         │  "can we make the
         │   diffable / testable           │   addon ↔ command ↔ rule
         │   as text?"                     │   boundary impossible
         ▼                                 │   to violate?"
        nemo                               ▼
   (hand-rolled string DSL)              menos
         │                          (createComponent, pure
         │  "what if the text            commands, declarative
         │   IS real, parseable           addons)
         │   source code, and we
         │   reuse Putout itself
         │   instead of hand-writing
         │   a parser?"
         ▼
        lunes
   (state = a string of Putout code)
```

`menu` and `nemo` are the old generation, direct descendants of the
project's original design. `lunes` is where that lineage arrives after one
intermediate experiment. `menos` is a parallel branch that didn't touch state
representation at all; it rebuilt the *layering* instead, as a proof-of-concept
for a new internal framework (`v2`). Below is each stop on that path, in
detail.

***

## 1. `menu`: the original

**State:** a single mutable JS object.

```js
// menu/state.js
export const initState = ({name = 'menu'}) => ({
    name,
    command: 'hide',
    insideSubmenu: false,
    submenuIndex: 0,
    showSubmenu: false,
    index: -1,
    position: {
        x: 0,
        y: 20,
    },
});
```

**Event -> state -> DOM:**

```
 keydown/click ──► addon.listener(state, options) ──► new state fields
                                                              │
                                                              ▼
                                                   rules/build-menu (Putout)
                                                              │
                                                              ▼
                                                        innerHTML
```

An addon is a plain object export: `keys`, `filter`, `listener`. The
`listener` receives the *current* mutable state and returns a patch; nothing
enforces that it only reads what it's supposed to read:

```js
// menu/addons/down/down.js
export const keys = ['ArrowDown'];
export const filter = ({state}) => state.command === 'show';
export const listener = ({state, options}) => {
    let {
        index,
        insideSubmenu,
        submenuIndex,
    } = state;
    
    const {menu, infiniteScroll} = options;
    const n = Object.keys(menu).length - 1;
    
    if (!insideSubmenu && (infiniteScroll && index === n || index < n))
        ++index;
    
    // …20 more lines of index arithmetic…
    return {
        index,
        submenuIndex,
        showSubmenu,
    };
};
```

**Click resolution:** coordinate-based. `document.elementFromPoint(x, y)`
walks up from whatever the browser says was actually under the pointer, and
every rendered `<li>` carries `data-menu-path` directly, so the click always
resolves regardless of which descendant element was hit.

**Verdict:** ~1,410 lines across 33 files. It is battle-tested: this is what
has run in Cloud Commander for years. The addon layer mixes declaration with
logic (every `down.js` both *declares* a keybinding and *computes* the new
index), which means the surface area for a bug is every single addon file,
not one shared module. It works, but it does not scale to someone unfamiliar
with the codebase making a safe change on their first try.

***

## 2. `nemo`: the missing link

`nemo` keeps `menu`'s addon/rule split almost unchanged, but it asks one new
question: *what if the state were text, not an object graph?* Text is
diffable, loggable, and trivially equal-comparable, useful properties for
testing a UI that otherwise mutates in place.

```js
// nemo/state/print-state.js
export const printState = ({items}) => {
    const result = [];
    
    for (const {selected, name, submenu} of items) {
        const mark = selected ? '+' : '-';
        const suffix = submenu ? submenu.show ? '>' : '*' : '';
        
        result.push(`${mark}${name}${suffix}`);
        
        if (submenu?.show)
            for (const {selected, name} of submenu.items)
                result.push(`    ${selected ? '+' : '-'}${name}`);
    }
    
    return result.join('\n');
};
```

A menu becomes a tiny hand-rolled markup language:

```
+View
-Upload To Cloud
-New>
    +File
    -Directory
```

`nemo` ships its *own* `parseState`/`printState` pair, a bespoke
mini-parser, written and maintained by hand, that nobody outside this file
needs to understand but everybody touching the state format has to.

**Verdict:** ~1,025 lines across 27 files, smaller than `menu`, but only
because the state representation is denser; the addon/rule split (and its
coupling problem) is identical to `menu`'s. `nemo` is valuable mainly as
*evidence*: it proves text-based state is useful before anyone commits to
building a parser for it from scratch, and it is the direct ancestor of the
idea `lunes` runs with.

***

## 3. `lunes`: text-state, taken all the way

`lunes` asks the obvious next question: *if the state is going to be text,
why hand-write a parser for it at all, when the project already ships a
general-purpose parser for a much richer text format, JavaScript?*

**State:** a literal string of Putout rule-config syntax.

```js
['on', 'no-cursor', {
    'View': 'cursor',
    'Upload To Cloud': null,
    'New': ['off', {
        File: null,
    }],
}];
```

Every keypress or click is compiled into a **Putout transform** that rewrites
this string, and the same Putout infrastructure the project already uses for
codemods (`build-menu`, `select`, `submenu`, ...) renders the next string back
into the `<ul>`/`<li>` markup. No hand-rolled parser exists anywhere in
`lunes`: parsing and printing are just `@putout/engine-parser` and
`@putout/engine-printer`, already fully tested, already used everywhere else
in the repo.

```
 DOM event ──► engine ──► state ──► render ──► DOM
 (key, click)  (listen)   (commit)   (build)   (innerHTML)
                 ▲                                 │
                 └────────── hydrate-menu ◄────────┘
                       (hooks, API, wiring)
```

#### Actions: the one place `lunes` is unambiguously the best of the four

Instead of a `.js` addon file per keybinding, every action is a plain `.json`
file with *zero code in it*:

```jsonc
// lunes/actions/down.json
{"keys": ["ArrowDown"], "when": "shown", "preventDefault": true, "operations": ["next"]}
```

```jsonc
// lunes/actions/j.json
{"keys": ["j"], "commands": ["j"], "when": "shown", "preventDefault": true, "operations": ["next"]}
```

A single shared `engine/listen.js` interprets every one of these JSON files
into DOM listeners, including vim-style numeric prefixes (`5j`) via one
shared `createVimParser()`. There is no `filter()` function to get wrong, no
`listener()` to duplicate across two files for the same logical command:
adding a hotkey is a JSON file, full stop. Compare that to `menos`'s
still-JS, still-conditional `filter`:

```js
// menos/down.js — a step forward from menu/nemo, but still code
export const filter = ({event, vim}) => {
    if (event.key === 'ArrowDown')
        return true;
    
    const [command] = vim(event);
    
    return command === 'j';
};
```

**Hooks:** 7 lifecycle hooks (`beforeShow`, `afterShow`, `beforeHide`,
`beforeClose`, `afterHide`, `beforeClick`, `afterClick`) vs. 2 in `menu`/
`nemo`. The contract is stricter too: `beforeShow` only cancels on an explicit
`false`, not any falsy value, which removes a whole class of "oops, I
returned `undefined`" bugs.

#### The cost, and the bug we just fixed

Everything above is a real win, but `lunes` pays for it with an extra layer of indirection: debugging a
`lunes` issue means reasoning about DOM events *and* Putout AST transforms
*and* the custom state-string grammar, three abstraction layers instead of
one. That cost is exactly what produced the regression this repo just
shipped and fixed: `lunes`'s renderer put `data-menu-path` only on the inner
`<label>`, and its click handler required `event.target.closest('label[data-menu-path]')`,
so clicking anywhere in the visually-highlighted `<li>` row *outside* the
narrow label text did nothing. `menu` never had this bug because its
`<li>` carries `data-menu-path` too, and resolves clicks by coordinate
(`elementFromPoint`) rather than by bubbling to a specific tag. The fix
(`fix: lunes: menu item click area`, confirmed upstream at `16d1ecb`) mirrors
`menu`'s approach: put `data-menu-path` on the `<li>` as well, and widen the
selector to `closest('[data-menu-path]')`. Crucially, none of `lunes`'s
*existing* unit tests could have caught this, because they drive a fake DOM
whose `closest()` mock ignores the selector string entirely, which is why
this package now also ships a real-browser Playwright regression test
(`e2e/lunes-only/click-area.spec.js`) that clicks the edge of the row, not
the label, and is wired into both `madrun test:e2e` and CI.

**Verdict:** ~1,461 lines across 39 files, the largest of the four by raw
size, but that size buys the richest hook surface, a parser/printer that is
someone else's well-tested problem, and (now) the cleanest possible
actions layer. The debugging tax is real; it is the price of reuse.

***

## 4. `menos`: a parallel branch that fixes the *layers*, not the *state*

`menos` doesn't touch state-as-text at all: its state is back to a plain
in-memory object, same family as `menu`/`nemo`. What it fixes instead is the
*coupling* between declaring a keybinding and implementing its behavior,
which both `menu` and `nemo` leave totally unenforced.

It is built on a new internal framework, `v2`, whose own README states the
goal in one line: *"the proof that v2 is simpler."* `v2` draws hard layer
boundaries and refuses to let anything cross them except through one
function:

```
createComponent(element, config)        ← one function, consumer entry point
        ↓
addons  [{keys/events/vim, command}]    ← declarative, no logic, no imports
        ↓
commands  {name: (state) => state}      ← pure functions, only thing to write
        ↓
rules  {name: putout rule}              ← pure transform, JSX in → JSX out
        ↓
🐊 putout                               ← infrastructure, unchanged
```

```js
// menos/down.js — declares the trigger, nothing else
export const keys = [
    'ArrowDown',
    'j',
];
export const filter = ({event, vim}) => event.key === 'ArrowDown' || vim(event)[0] === 'j';
export const command = 'down';
```

```js
// menos/commands.js — pure function, no DOM, no imports of other layers
export const down = (state) => ({/* … */});
```

This is a real improvement over `menu`/`nemo`'s addon files: the *logic* for
"what does pressing down do" lives in exactly one place
(`commands.js`), not duplicated per-key, and it is trivially unit-testable
with zero mocking: a pure function in, a pure object out.

**Verdict:** ~637 lines in `menos` itself plus ~231 lines of shared `v2`
framework that every *future* component built on `v2` gets for free. It has
fewer files and the cleanest separation of the four, but `v2` is explicitly
still
forming (its own README marks `index.js` as *"currently a temporary
re-export"*), and this package's own e2e suite currently has a known-flaky
`pointer.spec.js` test, unrelated to `lunes`'s regression, that pre-dates any
of the work in this document. Treat `menos` as the architecture to watch,
not (yet) the one to depend on in production.

***

## Side by side

|                           | `menu`                               | `nemo`                         | `menos`                                     | `lunes`                                                   |
|---------------------------|--------------------------------------|--------------------------------|---------------------------------------------|-----------------------------------------------------------|
| State representation      | mutable object                       | hand-rolled string DSL         | mutable object (via `v2` store)             | string of **Putout** source code                          |
| Parser/printer            | n/a                                  | hand-written, bespoke          | n/a                                         | reused from Putout's own engine                           |
| Addon/action layer        | JS, logic inline                     | JS, logic inline               | JS, declarative (`keys`/`filter`/`command`) | **JSON, zero code**                                       |
| Click resolution          | coordinate (`elementFromPoint`)      | coordinate                     | n/a                                         | event bubbling (`closest`), the source of the regression |
| Lifecycle hooks           | 2                                    | 2                              | n/a                                         | **7**, strict (`false`-only cancel)                       |
| Files / LOC (excl. tests) | 33 / ~1,410                          | 27 / ~1,025                    | 17 / ~637 (+231 shared `v2`)                | 39 / ~1,461                                               |
| Maturity                  | production, years in Cloud Commander | superseded by `lunes`          | forming, POC for `v2`                       | production, now the cloudcmd default                      |
| Best property             | simplicity, proven                   | state-as-text (early proof)    | strict layering, pure functions             | **data-only actions**, richest hooks                      |
| Worst property            | logic duplicated per addon           | hand-rolled parser to maintain | framework still settling                    | extra abstraction layer to debug through                  |

***

## Takeaways

- **If you're adding a keybinding today**, `lunes`'s `actions/*.json` is the
  best place to learn the pattern from: it is the only one of the four
  where "add a hotkey" cannot also mean "introduce a logic bug," because
  there is no logic to introduce.
- **If you're debugging a `lunes` issue**, budget time for three layers
  (DOM -> Putout transform -> string state), not one. The regression fixed in
  this repo is the textbook example of that cost: a one-line markup/selector
  mismatch that no amount of fake-DOM unit testing could surface, and that
  needed a real browser to catch.
- **`menos` is where the project is heading**, not where it is. Its
  `v2`-enforced boundaries (`addons` -> `commands` -> `rules`, one direction
  only) are a direct answer to the exact coupling problem `menu` and `nemo`
  both have. It is not yet the thing to pick for new production surfaces.
- **`nemo` has no future on its own**: it already did its job as the proof
  that text-based state is worth having, and `lunes` subsumed that idea
  completely by reusing Putout's parser instead of a bespoke one.
