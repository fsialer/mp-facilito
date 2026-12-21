---
name: bdd-gherkin
description: Behavior-Driven Development (BDD) testing with Gherkin feature files and Cucumber.js for Next.js applications and NestJS APIs, wired into vitest so `pnpm test` runs both unit specs and Gherkin scenarios.
user-invocable: true
---

# BDD / Gherkin Testing

Apply this skill when you want to add behavior-driven tests written in Gherkin (`.feature` files) to a **Next.js** frontend or a **NestJS** API, executed through **vitest** via Cucumber.js's programmatic API (`runCucumber`).

This skill is based on a working, verified implementation in the Albumcito Facilito monorepo (Next.js 16 + React 19 frontend, NestJS v11 API), where `pnpm test` now runs both unit specs and Gherkin scenarios in each workspace.

## When to Apply

- Adding acceptance-style tests for a user flow (e.g. "browse the album", "mark a sticker as collected")
- Expressing API behavior in business-readable form (Given/When/Then)
- Keeping frontend and backend test contracts in sync with a shared Given/When/Then vocabulary
- Running BDD scenarios as part of the standard `pnpm test` command (not a separate runner)

## Overview

Gherkin describes behavior in plain language:

```gherkin
Feature: Browse Cody's sticker album
  As a collector
  I want to browse the album and see which stickers I own

  Scenario: The API welcomes the collector
    Given the albumcito API is running
    When I request the root endpoint
    Then the response should be "Albumcito Facilito API"
```

Cucumber.js executes these `.feature` files against TypeScript step definitions (`Given`/`When`/`Then`). A thin vitest spec calls Cucumber's programmatic API (`loadConfiguration` → `loadSupport` → `runCucumber`) so the scenarios run inside `vitest run` and fail the build when a scenario fails.

## Stack & Dependencies

| Package | Purpose | Workspace |
|---------|---------|-----------|
| `@cucumber/cucumber` | Cucumber.js — Gherkin runner + `Given`/`When`/`Then` + programmatic `runCucumber` API | both |
| `tsx` | Loads TypeScript step definitions under ESM (Cucumber bypasses vite/tsc) | both |
| `vitest` | Test runner that executes the BDD spec | both (already present) |
| `jsdom` + `@testing-library/react` | DOM for rendering React components in Next.js step definitions | frontend |

Add them as dev dependencies:

```bash
# backend
cd apis/albumcito-facilito-api
pnpm add -D @cucumber/cucumber@^10.0.0 tsx@^4.0.0

# frontend
cd apps/albumcito-facilito-app
pnpm add -D @cucumber/cucumber@^10.0.0 tsx@^4.0.0
```

## Setup Steps (per workspace)

### 1. Feature file — `features/<name>.feature`

Write one `.feature` per flow. Keep scenarios short and use the Given/When/Then structure.

Backend example (`features/album.feature`):

```gherkin
Feature: Browse Cody's sticker album
  As a collector
  I want to browse the album and see which stickers I own
  So that I know which stickers are still missing to complete the collection

  Scenario: The API welcomes the collector
    Given the albumcito API is running
    When I request the root endpoint
    Then the response should be "Albumcito Facilito API"

  Scenario: Tracking owned and missing stickers
    Given the album contains stickers 1, 2, and 3
    And I own sticker 1
    When I check my collection
    Then I should own sticker 1
    And I should be missing stickers 2 and 3
```

Frontend example (`features/home.feature`):

```gherkin
Feature: Browse the album home page
  As a visitor
  I want to see the album home page
  So that I can start browsing Cody's sticker album

  Scenario: The home page renders its heading
    When I visit the home page
    Then I should see the heading "To get started, edit the"
```

### 2. tsx register — `src/bdd/tsx-register.js`

Cucumber loads step-definition files directly with Node, so TypeScript needs to be registered at runtime under ESM:

```js
// Register tsx so Cucumber can load TypeScript support code under ESM.
import { register } from 'tsx/esm/api';

register();
```

### 3. Step definitions — `src/bdd/step-definitions/<name>.steps.ts` (or `.tsx`)

Use `Given`/`When`/`Then` from `@cucumber/cucumber`. Each capture group in the pattern becomes a function argument.

Backend example (`album.steps.ts`):

```typescript
import { Given, When, Then } from '@cucumber/cucumber';
import { AppController } from '../../app.controller.js';
import { AppService } from '../../app.service.js';
import { strict as assert } from 'node:assert';

let controller: AppController;
let response: string | null = null;

Given('the albumcito API is running', () => {
  controller = new AppController(new AppService());
});

When('I request the root endpoint', () => {
  response = controller.getHello();
});

Then('the response should be {string}', (expected: string) => {
  assert.strictEqual(response, expected);
});

Given('the album contains stickers {int}, {int}, and {int}', (a: number, b: number, c: number) => {
  // ... set up collection state
});

Given('I own sticker {int}', (sticker: number) => {
  // ...
});
```

Frontend example (`home.steps.tsx`):

```typescript
import { Given, When, Then } from '@cucumber/cucumber';
import { render, screen } from '@testing-library/react';
import { strict as assert } from 'node:assert';
import * as HomeModule from '../../app/page';

const Home = HomeModule.default;

let rendered = false;

Given('I am on the album home page', () => {
  render(<Home />);
  rendered = true;
});

When('I visit the home page', () => {
  if (!rendered) {
    render(<Home />);
    rendered = true;
  }
});

Then('I should see the heading {string}', (expected: string) => {
  assert.ok(rendered, 'the home page was not rendered');
  expect(screen.getByText(new RegExp(expected, 'i'))).toBeInTheDocument();
});
```

### 4. Cucumber profile — `cucumber.json`

A Cucumber configuration file tells the runner which imports and features to use:

```json
{
  "default": [
    "--import",
    "src/bdd/tsx-register.js",
    "--import",
    "src/bdd/step-definitions/<name>.steps.ts",
    "features/<name>.feature"
  ]
}
```

### 5. vitest spec — `src/bdd/<name>.feature.spec.ts`

This is the glue that runs Cucumber from vitest using the documented programmatic API:

```typescript
import { describe, expect, it } from 'vitest';
import { loadConfiguration, loadSupport, runCucumber } from '@cucumber/cucumber/api';

describe('BDD — <name> feature (Gherkin)', () => {
  it('passes the Gherkin <name> feature', async () => {
    const { runConfiguration } = await loadConfiguration();
    const support = await loadSupport(runConfiguration);
    const result = await runCucumber({ ...runConfiguration, support });
    expect(result.success).toBe(true);
  });
});
```

`loadConfiguration()` reads `cucumber.json` by default, so no extra options are needed.

## Platform-Specific Notes

### NestJS API (Node environment)

- Run under vitest's default `node` environment.
- Step definitions can import controllers/services directly and assert with `node:assert`.
- No special environment setup required beyond `tsx-register.js`.

### Next.js frontend (jsdom environment)

Cucumber's `tsx` dependency pulls in `esbuild`, whose load-time `TextEncoder` invariant breaks under vitest's `jsdom` environment. Workaround:

1. Mark the spec with `@vitest-environment node` so it runs in Node.
2. Provide a minimal DOM manually so React Testing Library can render:

```typescript
// @vitest-environment node
import { JSDOM } from 'jsdom';
import { describe, expect, it } from 'vitest';
import { loadConfiguration, loadSupport, runCucumber } from '@cucumber/cucumber/api';

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;

describe('BDD — home feature (Gherkin)', () => {
  it('passes the Gherkin home feature', async () => {
    const { runConfiguration } = await loadConfiguration();
    const support = await loadSupport(runConfiguration);
    const result = await runCucumber({ ...runConfiguration, support });
    expect(result.success).toBe(true);
  });
});
```

3. Avoid importing Next.js internals (`next/font`, `next/image`, `@/*` aliases) inside step definitions that run under `tsx`/Node, since they won't resolve outside `next dev`/`next build`. Either render a self-contained stand-in component or import with a relative path and `import * as Mod` / `Mod.default` for ESM default-interop.

## Running the Tests

From each workspace:

```bash
pnpm test        # vitest run — runs unit specs AND Gherkin scenarios
```

Example backend output:

```
2 scenarios (2 passed)
8 steps (8 passed)
✓ src/bdd/album.feature.spec.ts (1 test)
```

Example frontend output:

```
1 scenario (1 passed)
2 steps (2 passed)
✓ src/bdd/home.feature.spec.ts (1 test)
```

## Integration into the Monorepo

- Keep feature files under `features/` and step definitions under `src/bdd/step-definitions/` in each workspace.
- Add new user flows as additional `.feature` files plus step definitions; they automatically run as part of `pnpm test`.
- Update each workspace's `CLAUDE.md` to list Cucumber.js + tsx in the testing stack and note that new flows go in `features/` / `src/bdd/step-definitions/`.
- Keep the API contract (routes, request/response shapes) consistent between the NestJS backend and Next.js frontend, and reflect shared behavior in both suites' Gherkin vocabularies.

## Key Files Created

| Path | Purpose |
|------|---------|
| `cucumber.json` | Cucumber profile (imports + feature path) |
| `features/<name>.feature` | Gherkin specification |
| `src/bdd/tsx-register.js` | tsx ESM registration for TypeScript step definitions |
| `src/bdd/step-definitions/<name>.steps.ts(x)` | Given/When/Then implementations |
| `src/bdd/<name>.feature.spec.ts` | vitest spec driving `runCucumber` |
