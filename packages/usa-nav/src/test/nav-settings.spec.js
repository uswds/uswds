const assert = require("assert");
const path = require("path");
const sass = require("sass");

const PACKAGES = path.resolve(__dirname, "../../..");

const compile = (source) =>
  sass.compileString(source, {
    loadPaths: [PACKAGES],
    quietDeps: true,
    silenceDeprecations: ["import", "global-builtin", "mixed-decls"],
    logger: sass.Logger.silent,
  }).css;

// Collect the `color` declared on an exact selector in compiled CSS.
const colorOf = (css, selector) => {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const rule = rules.find(([, sel]) => sel.trim() === selector);
  const match = rule && rule[2].match(/(?:^|[\s;])color:\s*([^;]+);/);
  return match ? match[1].trim() : null;
};

const PRIMARY_LINK = ".usa-nav__primary > .usa-nav__primary-item > a";
const MOBILE_LINK = ".usa-nav__primary a:not(.usa-button):not(.usa-current)";
const SIDENAV_LINK = ".usa-sidenav a:not(.usa-button):not(.usa-current)";

// Pull the value of a `content` declaration out of compiled CSS.
const contentOf = (css, selector) => {
  const match = css.match(
    new RegExp(`${selector.replace(".", "\\.")}\\s*{\\s*content:\\s*([^;]+);`),
  );
  return match ? match[1].trim() : null;
};

describe("usa-nav link color settings", function navSettings() {
  this.timeout(60000);

  it("keeps the exported $nav-link-color variable", () => {
    const css = compile(`
      @use "sass:meta";
      @use "usa-nav" as nav;
      .probe { content: meta.inspect(nav.$nav-link-color); }
    `);

    assert.strictEqual(contentOf(css, ".probe"), '"base-dark"');
  });

  it("aliases $nav-link-color to the configured link color", () => {
    const css = compile(`
      @use "sass:meta";
      @use "uswds-core" with (
        $theme-navigation-link-color: "ink",
        $theme-navigation-link-hover-color: "secondary"
      );
      @use "usa-nav" as nav;
      .probe { content: meta.inspect(nav.$nav-link-color); }
    `);

    assert.strictEqual(contentOf(css, ".probe"), '"ink"');
  });

  it("applies the configured link and hover colors to nav links", () => {
    const defaults = compile(`@use "usa-nav";`);
    const custom = compile(`
      @use "uswds-core" with (
        $theme-navigation-link-color: "ink",
        $theme-navigation-link-hover-color: "secondary"
      );
      @use "usa-nav";
    `);

    // Defaults are unchanged: base-dark links, primary hover.
    assert.strictEqual(colorOf(defaults, PRIMARY_LINK), "#565c65");
    assert.strictEqual(colorOf(defaults, `${PRIMARY_LINK}:hover`), "#005ea2");

    // Custom settings flow through: ink links, secondary hover.
    assert.strictEqual(colorOf(custom, PRIMARY_LINK), "#1b1b1b");
    assert.strictEqual(colorOf(custom, `${PRIMARY_LINK}:hover`), "#d83933");
  });

  it("applies the configured colors to links in the mobile menu only", () => {
    const defaults = compile(`@use "usa-nav";`);
    const custom = compile(`
      @use "uswds-core" with (
        $theme-navigation-link-color: "ink",
        $theme-navigation-link-hover-color: "secondary"
      );
      @use "usa-nav";
      @use "usa-sidenav";
    `);

    assert.strictEqual(colorOf(defaults, MOBILE_LINK), "#565c65");
    assert.strictEqual(colorOf(defaults, `${MOBILE_LINK}:hover`), "#005ea2");
    assert.strictEqual(colorOf(custom, MOBILE_LINK), "#1b1b1b");
    assert.strictEqual(colorOf(custom, `${MOBILE_LINK}:hover`), "#d83933");

    // The shared nav-list mixin keeps its defaults for other components.
    assert.strictEqual(colorOf(custom, SIDENAV_LINK), "#565c65");
    assert.strictEqual(colorOf(custom, `${SIDENAV_LINK}:hover`), "#005ea2");
  });
});
