import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { chooseComponents, workflow } from "./accessibility-components.mjs";

// A checkout with packages and the harness suites that render them.
function checkout(files) {
  const root = mkdtempSync(join(tmpdir(), "accessibility-components-"));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(join(root, file, ".."), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  return {
    root,
    choose: (changed) =>
      chooseComponents(changed, {
        suites: join(root, "suites"),
        packages: join(root, "packages"),
      }),
  };
}

const sample = checkout({
  "suites/usa-button/fixture.mjs":
    'const t = "packages/usa-button/src/x.twig";',
  "suites/usa-modal/fixture.mjs": 'const t = "packages/usa-modal/src/x.twig";',
  "suites/usa-header/fixture.mjs":
    'const a = "packages/usa-header/src/a.twig", b = "packages/usa-nav/src/b.twig";',
  "suites/usa-text-input/fixture.mjs":
    'const t = "packages/usa-input/src/usa-input.twig";',
  "packages/usa-button/src/usa-button.twig": '<button class="usa-button">',
  "packages/usa-modal/src/usa-modal.twig":
    '<div class="usa-modal"><button class="usa-button">',
  "packages/usa-header/src/a.twig": '<header class="usa-header">',
  "packages/usa-nav/src/b.twig": '<nav class="usa-nav">',
  "packages/usa-input/src/usa-input.twig": '<input class="usa-input">',
  "packages/usa-button-group/src/g.twig": '<ul class="usa-button-group">',
});
test.after(() => rmSync(sample.root, { recursive: true, force: true }));

test("tests a changed component and the components that reuse it", () => {
  assert.deepEqual(
    sample.choose(["packages/usa-button/src/_usa-button.scss"]),
    {
      components: ["button", "modal"],
      run: true,
      reason: "packages changed: usa-button",
    },
  );
});

test("reaches a suite through a package it renders under another name", () => {
  assert.deepEqual(
    sample.choose(["packages/usa-nav/src/index.js"]).components,
    ["header"],
  );
  assert.deepEqual(
    sample.choose(["packages/usa-input/src/styles/_usa-input.scss"]).components,
    ["text-input"],
  );
});

test("does not mistake a longer package name for a shorter one", () => {
  assert.deepEqual(sample.choose(["packages/usa-button-group/src/g.twig"]), {
    components: [],
    run: false,
    reason: "packages changed: usa-button-group",
  });
});

test("tests every component for a shared package or the workflow", () => {
  for (const changed of [
    ["packages/uswds-core/src/styles/_tokens.scss"],
    ["packages/usa-button/src/x.scss", workflow],
  ])
    assert.deepEqual(
      { ...sample.choose(changed), reason: undefined },
      { components: [], run: true, reason: undefined },
    );
});

test("runs nothing for unit tests, Markdown or files outside packages", () => {
  assert.deepEqual(
    sample.choose([
      "packages/usa-button/src/test/button.spec.js",
      "packages/usa-modal/README.md",
      "src/stylesheets/uswds.scss",
    ]),
    { components: [], run: false, reason: "packages changed: none" },
  );
});
