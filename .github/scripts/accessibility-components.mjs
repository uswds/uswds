// Chooses the accessibility harness components a pull request needs to test,
// for .github/workflows/accessibility.yml.
//
//   node .github/scripts/accessibility-components.mjs <changed-files>
//     [--suites .accessibility-suites/testing/components] [--packages packages]
//
// Reads the changed file paths, one per line, and prints `components=<a,b>`
// and `run=<true|false>` for GITHUB_OUTPUT. A suite is chosen when it renders
// a changed package, which its files name as `usa-<package>/src`, or renders
// a package whose source names a changed package, as a style or markup the
// component reuses, or names the changed package itself in its fixtures. A
// change to a shared package, one whose name does not start with `usa-`, or
// to the workflow, or a list the compare cut short (`*`), tests every
// component, printed as an empty list. Unit tests, their jsdom templates and
// Markdown in packages/ change nothing the suites render; the test-pattern
// templates and data beside them can, since some suites render them.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

export const workflow = ".github/workflows/accessibility.yml";

// The packages a change touches that the suites can render.
export function changedPackages(changed) {
  return new Set(
    changed
      .filter(
        (file) =>
          file.startsWith("packages/") &&
          !(/\/test\//.test(file) && /\.(m?js|html)$/.test(file)) &&
          !file.endsWith(".md"),
      )
      .map((file) => file.split("/")[1]),
  );
}

// Every file under `directory`, as text; none when it does not exist.
function texts(directory) {
  let names;
  try {
    names = readdirSync(directory, { recursive: true });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  return names
    .map((name) => path.join(directory, name))
    .filter((file) => statSync(file).isFile())
    .map((file) => readFileSync(file, "utf8"));
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const names = (text, name) =>
  new RegExp(`(^|[^a-z-])${escape(name)}($|[^a-z-])`).test(text);

// `{ components, run, reason }` for the changed file paths: `components` is
// the list of harness component names, empty for every component.
export function chooseComponents(changed, { suites, packages }) {
  const everything = (reason) => ({ components: [], run: true, reason });
  if (changed.includes(workflow)) return everything(`${workflow} changed`);
  if (changed.includes("*"))
    return everything("the compare listed only part of the changed files");
  const touched = changedPackages(changed);
  const shared = [...touched].filter((name) => !name.startsWith("usa-"));
  if (shared.length)
    return everything(`shared packages changed: ${shared.join(", ")}`);
  const sources = new Map();
  const source = (name) => {
    if (!sources.has(name))
      sources.set(name, texts(path.join(packages, name, "src")));
    return sources.get(name);
  };
  const components = [];
  for (const suite of readdirSync(suites)
    .filter((name) => name.startsWith("usa-"))
    .sort()) {
    const own = texts(path.join(suites, suite)).join("\n");
    const rendered = new Set([
      suite,
      ...[...own.matchAll(/\b(usa-[a-z-]+)\/src\b/g)].map(([, name]) => name),
    ]);
    const reached =
      [...touched].some((changedName) => names(own, changedName)) ||
      [...rendered].some(
        (name) =>
          touched.has(name) ||
          [...touched].some((changedName) =>
            source(name).some((text) => names(text, changedName)),
          ),
      );
    if (reached) components.push(suite.replace(/^usa-/, ""));
  }
  return {
    components,
    run: components.length > 0,
    reason: `packages changed: ${[...touched].join(", ") || "none"}`,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      suites: {
        type: "string",
        default: ".accessibility-suites/testing/components",
      },
      packages: { type: "string", default: "packages" },
    },
  });
  const changed = readFileSync(positionals[0], "utf8")
    .split("\n")
    .filter(Boolean);
  const { components, run, reason } = chooseComponents(changed, values);
  const chosen = run ? components.join(", ") || "all" : "none";
  console.error(`${reason}; components: ${chosen}`);
  console.log(`components=${components.join(",")}`);
  console.log(`run=${run}`);
}
