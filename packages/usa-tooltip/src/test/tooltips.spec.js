const assert = require("assert");
const fs = require("fs");
const path = require("path");
const tooltip = require("../index");

const TEMPLATE = fs.readFileSync(path.join(__dirname, "/template.html"));

const tests = [
  { name: "document.body", selector: () => document.body },
  { name: "tooltip", selector: () => document.querySelector(".usa-tooltip") },
];

const EVENTS = {
  mouseover(el) {
    const mouseoverEvent = new Event("mouseover", {
      bubbles: true,
      cancelable: true,
    });

    el.dispatchEvent(mouseoverEvent);
  },
  mouseleave(el) {
    const mouseleaveEvent = new Event("mouseleave", {
      cancelable: true,
    });

    el.dispatchEvent(mouseleaveEvent);
  },
  escape(el) {
    const escapeKeyEvent = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
    });

    el.dispatchEvent(escapeKeyEvent);
  },
};

tests.forEach(({ name, selector: containerSelector }) => {
  describe(`tooltips initialized at ${name}`, () => {
    const { body } = document;
    let tooltipBody;
    let tooltipTrigger;
    let tooltipWrapper;

    beforeEach(() => {
      body.innerHTML = TEMPLATE;
      tooltip.on(containerSelector());
      tooltipBody = body.querySelector(".usa-tooltip__body");
      tooltipTrigger = body.querySelector(".usa-tooltip__trigger");
      tooltipWrapper = body.querySelector(".usa-tooltip");
    });

    afterEach(() => {
      tooltip.off(containerSelector());
      body.textContent = "";
    });

    it("trigger is created", () => {
      assert.strictEqual(
        tooltipTrigger.getAttribute("class"),
        "usa-button usa-tooltip__trigger",
      );
    });

    it("title attribute on trigger is removed", () => {
      assert.strictEqual(tooltipTrigger.hasAttribute("title"), false);
    });

    it("tooltip body is created", () => {
      assert.strictEqual(tooltipBody.innerHTML, "This is a tooltip");
    });

    it("tooltip is visible on focus", () => {
      tooltipTrigger.focus();
      assert.strictEqual(tooltipBody.classList.contains("is-set"), true);
    });

    it("tooltip is hidden on blur", () => {
      tooltipTrigger.blur();
      assert.strictEqual(tooltipBody.classList.contains("is-set"), false);
    });

    it("tooltip is visible on mouseover", () => {
      EVENTS.mouseover(tooltipTrigger);
      assert.strictEqual(tooltipBody.classList.contains("is-set"), true);
    });

    it("tooltip is hidden on mouseleave", () => {
      EVENTS.mouseover(tooltipTrigger);
      EVENTS.mouseleave(tooltipWrapper);
      assert.strictEqual(tooltipBody.classList.contains("is-set"), false);
    });

    it("tooltip content is hoverable", () => {
      EVENTS.mouseover(tooltipTrigger);
      EVENTS.mouseover(tooltipBody);
      assert.strictEqual(tooltipBody.classList.contains("is-set"), true);
    });

    it("tooltip is hidden on escape keydown", () => {
      tooltipTrigger.focus();
      EVENTS.escape(tooltipTrigger);
      assert.strictEqual(tooltipBody.classList.contains("is-set"), false);
    });

    it("should not allow for innerHTML of child elements ", () => {
      // override the template
      body.innerHTML = `<button class="usa-button usa-tooltip" title="Apricot &lt;img src='' onerror=alert('ouch')&gt;">Button</button>`;
      tooltip.on();
      tooltipBody = body.querySelector(".usa-tooltip__body");
      tooltipTrigger = body.querySelector(".usa-tooltip__trigger");
      tooltip.on(body);

      // confirm we are not on the original template
      assert.notStrictEqual(tooltipBody.innerHTML, "This is a tooltip");

      Array.from(tooltipBody.childNodes).forEach((childNode) => {
        assert.strictEqual(childNode.nodeType, Node.TEXT_NODE);
      });
    });
  });
});

describe("tooltip trigger accessible name", () => {
  const { body } = document;
  const ICON = `<svg class="usa-icon" aria-hidden="true" focusable="false" role="img"><use href="#settings"></use></svg>`;

  const setUp = (html) => {
    body.innerHTML = html;
    tooltip.on(body);

    return {
      trigger: body.querySelector(".usa-tooltip__trigger"),
      tooltipID: body.querySelector(".usa-tooltip__body").id,
    };
  };

  afterEach(() => {
    tooltip.off(body);
    body.textContent = "";
  });

  const unnamedTriggers = {
    "an icon hidden from assistive technology": `<button type="button" class="usa-tooltip" title="Settings">${ICON}</button>`,
    "only hidden text": `<button type="button" class="usa-tooltip" title="Settings"><span aria-hidden="true">x</span><span hidden>Menu</span></button>`,
    "an image with empty alt text": `<button type="button" class="usa-tooltip" title="Settings"><img src="" alt=""></button>`,
    "a blank aria-label": `<button type="button" class="usa-tooltip" title="Settings" aria-label=" ">${ICON}</button>`,
    "an aria-labelledby that matches no element": `<button type="button" class="usa-tooltip" title="Settings" aria-labelledby="missing">${ICON}</button>`,
  };

  Object.entries(unnamedTriggers).forEach(([description, html]) => {
    it(`uses the tooltip as the name of a trigger with ${description}`, () => {
      const { trigger, tooltipID } = setUp(html);

      assert.strictEqual(trigger.getAttribute("aria-labelledby"), tooltipID);
      assert.strictEqual(trigger.hasAttribute("aria-describedby"), false);
    });
  });

  const namedTriggers = {
    "visible text": `<button type="button" class="usa-tooltip" title="More">Settings</button>`,
    "screen reader text": `<button type="button" class="usa-tooltip" title="More">${ICON}<span class="usa-sr-only">Settings</span></button>`,
    "an aria-label": `<button type="button" class="usa-tooltip" title="More" aria-label="Settings">${ICON}</button>`,
    "an image with alt text": `<button type="button" class="usa-tooltip" title="More"><img src="" alt="Settings"></button>`,
    "an SVG title": `<button type="button" class="usa-tooltip" title="More"><svg role="img"><title>Settings</title></svg></button>`,
    "a label element": `<label for="field">Settings</label><input id="field" class="usa-tooltip" title="More">`,
    "an input button value": `<input type="submit" value="Settings" class="usa-tooltip" title="More">`,
  };

  Object.entries(namedTriggers).forEach(([description, html]) => {
    it(`keeps the tooltip as a description of a trigger with ${description}`, () => {
      const { trigger, tooltipID } = setUp(html);

      assert.strictEqual(trigger.getAttribute("aria-describedby"), tooltipID);
      assert.strictEqual(trigger.hasAttribute("aria-labelledby"), false);
    });
  });

  it("keeps an existing aria-labelledby name", () => {
    const { trigger, tooltipID } = setUp(
      `<span id="name" hidden>Settings</span><button type="button" class="usa-tooltip" title="More" aria-labelledby="name">${ICON}</button>`,
    );

    assert.strictEqual(trigger.getAttribute("aria-labelledby"), "name");
    assert.strictEqual(trigger.getAttribute("aria-describedby"), tooltipID);
  });

  it("keeps an existing description on a named trigger", () => {
    const { trigger, tooltipID } = setUp(
      `<button type="button" class="usa-tooltip" title="More" aria-describedby="hint">Settings</button><span id="hint">Hint</span>`,
    );

    assert.strictEqual(
      trigger.getAttribute("aria-describedby"),
      `hint ${tooltipID}`,
    );
  });

  it("keeps an existing description on an unnamed trigger", () => {
    const { trigger, tooltipID } = setUp(
      `<button type="button" class="usa-tooltip" title="Settings" aria-describedby="hint">${ICON}</button><span id="hint">Hint</span>`,
    );

    assert.strictEqual(trigger.getAttribute("aria-labelledby"), tooltipID);
    assert.strictEqual(trigger.getAttribute("aria-describedby"), "hint");
  });

  it("uses the new tooltip as the name when the title changes", () => {
    const { trigger, tooltipID } = setUp(unnamedTriggers["a blank aria-label"]);

    trigger.setAttribute("title", "Preferences");
    tooltip.setup(trigger);

    const name = document.getElementById(
      trigger.getAttribute("aria-labelledby"),
    );
    assert.notStrictEqual(name.id, tooltipID);
    assert.strictEqual(name.textContent, "Preferences");
    assert.strictEqual(trigger.hasAttribute("aria-describedby"), false);
  });

  it("only references the new tooltip when a named trigger's title changes", () => {
    const { trigger } = setUp(namedTriggers["visible text"]);

    trigger.setAttribute("title", "New");
    tooltip.setup(trigger);

    const description = document.getElementById(
      trigger.getAttribute("aria-describedby"),
    );
    assert.strictEqual(description.textContent, "New");
  });
});
