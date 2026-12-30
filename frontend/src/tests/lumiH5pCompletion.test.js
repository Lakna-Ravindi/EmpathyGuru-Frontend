import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, "../../public");
const enginePath = path.resolve(publicDir, "activities/shared/activity-engine.js");
const engineCode = fs.readFileSync(enginePath, "utf8");

function createMockElement(tagName) {
  const node = {
    tagName: String(tagName).toUpperCase(),
    className: "",
    textContent: "",
    attributes: {},
    style: {},
    children: [],
    listeners: {},
    disabled: false,
    type: "",
    src: "",
    title: "",
    allowFullscreen: false,
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    },
    getAttribute(name) {
      return this.attributes[name];
    },
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    addEventListener(event, handler) {
      this.listeners[event] = this.listeners[event] || [];
      this.listeners[event].push(handler);
    },
    set innerHTML(val) {
      if (val === "") this.children = [];
    },
    get innerHTML() {
      return "";
    },
  };
  return node;
}

function findAll(node, predicate, acc = []) {
  if (!node) return acc;
  if (predicate(node)) acc.push(node);
  for (const child of node.children || []) {
    findAll(child, predicate, acc);
  }
  return acc;
}

function runActivityEngine(config) {
  const root = createMockElement("div");
  root.attributes.id = "activity-root";
  const postedMessages = [];
  const windowListeners = {};
  const mockDocument = {
    getElementById(id) {
      return id === "activity-root" ? root : null;
    },
    createElement(tag) {
      return createMockElement(tag);
    },
    createTextNode(text) {
      return { tagName: "#text", children: [], textContent: String(text ?? "") };
    },
  };
  const mockWindow = {
    ACTIVITY_CONFIG: config,
    document: mockDocument,
    location: { origin: "http://localhost" },
    addEventListener(event, handler) {
      windowListeners[event] = windowListeners[event] || [];
      windowListeners[event].push(handler);
    },
    parent: {
      postMessage(msg, targetOrigin) {
        postedMessages.push({ msg, targetOrigin });
      },
    },
  };
  mockWindow.window = mockWindow;

  vm.runInNewContext(engineCode, {
    window: mockWindow,
    document: mockDocument,
    Math,
    Object,
    Array,
    String,
    Boolean,
  });

  return { root, postedMessages, windowListeners };
}

const TARGET_ACTIVITIES = [
  {
    name: "Skill 01 - activity_01_04_choose_regulation_tool",
    wrapperRel: "activities/skill_01/activity_01_04_choose_regulation_tool.html",
    lumiRel: "Lumi/skill_01/activity_01_04.html",
    expectedItemId: "activity_01_04_choose_regulation_tool",
    expectedLumiSrc: "/Lumi/skill_01/activity_01_04.html",
    totalQuestions: 11,
    failScore: 7,
    isComposite: false,
  },
  {
    name: "Skill 03 - activity_03_03",
    wrapperRel: "activities/skill_03/activity_03_03.html",
    lumiRel: "Lumi/skill_03/activity_03_03.html",
    expectedItemId: "activity_03_03",
    expectedLumiSrc: "/Lumi/skill_03/activity_03_03.html",
    totalQuestions: 8,
    failScore: 5,
    isComposite: false,
  },
  {
    name: "Skill 03 - Video-Based_Activity_03_01 (CoursePresentation)",
    wrapperRel: "activities/skill_03/Video-Based_Activity_03_01.html",
    lumiRel: "Lumi/skill_03/activity_03_05.html",
    expectedItemId: "Video-Based_Activity_03_01",
    expectedLumiSrc: "/Lumi/skill_03/activity_03_05.html",
    totalQuestions: 3,
    failScore: 2,
    isComposite: true,
  },
  {
    name: "Skill 04 - activity_04_01 (InteractiveVideo)",
    wrapperRel: "activities/skill_04/activity_04_01.html",
    lumiRel: "Lumi/skill_04/Skill 04 - Activity 01.html",
    expectedItemId: "activity_04_01",
    expectedLumiSrc: "/Lumi/skill_04/Skill%2004%20-%20Activity%2001.html",
    totalQuestions: 3,
    failScore: 2,
    isComposite: true,
  },
  {
    name: "Skill 04 - activity_04_03 (CoursePresentation)",
    wrapperRel: "activities/skill_04/activity_04_03.html",
    lumiRel: "Lumi/skill_04/Skill 04 - Activity 02.html",
    expectedItemId: "activity_04_03",
    expectedLumiSrc: "/Lumi/skill_04/Skill%2004%20-%20Activity%2002.html",
    totalQuestions: 18,
    failScore: 12,
    isComposite: true,
  },
];

for (const target of TARGET_ACTIVITIES) {
  test(`${target.name}: wrapper gates completion on H5P pass and avoids duplicates`, () => {
    const wrapperPath = path.resolve(publicDir, target.wrapperRel);
    const lumiPath = path.resolve(publicDir, target.lumiRel);
    assert.equal(fs.existsSync(wrapperPath), true, `Missing ${target.wrapperRel}`);
    assert.equal(fs.existsSync(lumiPath), true, `Missing ${target.lumiRel}`);

    const html = fs.readFileSync(wrapperPath, "utf8");
    const configMatch = html.match(/window\.ACTIVITY_CONFIG\s*=\s*(\{[\s\S]*?\});/);
    assert.ok(configMatch, `Missing ACTIVITY_CONFIG in ${target.wrapperRel}`);
    const config = JSON.parse(configMatch[1]);

    assert.equal(config.item_id, target.expectedItemId);
    assert.equal(config.lumi_src, target.expectedLumiSrc);
    assert.equal(config.require_h5p_completion, true);
    assert.equal(config.scoring?.enabled, true);
    assert.equal(config.scoring?.total_questions, target.totalQuestions);

    const { root, postedMessages, windowListeners } = runActivityEngine(config);
    const getProgressBar = () => findAll(root, (n) => n.attributes.role === "progressbar")[0];
    const iframe = findAll(root, (n) => n.tagName === "IFRAME")[0];
    assert.ok(iframe, "Expected Lumi iframe");
    assert.equal(iframe.src, target.expectedLumiSrc);
    assert.equal(getProgressBar().attributes["aria-valuenow"], "0");

    // Manual completion button must not exist when require_h5p_completion is true
    const manualButtons = findAll(root, (n) => n.tagName === "BUTTON");
    assert.equal(manualButtons.length, 0);

    // Unsuccessful attempt must NOT complete
    const expectedFailPct = String(Math.round((target.failScore / target.totalQuestions) * 100));
    (windowListeners.message || []).forEach((fn) =>
      fn({
        origin: "http://localhost",
        data: {
          type: "LUMI_H5P_RESULT",
          itemId: target.expectedItemId,
          score: target.failScore,
          maxScore: target.totalQuestions,
          passed: false,
        },
      }),
    );
    assert.equal(getProgressBar().attributes["aria-valuenow"], expectedFailPct);
    assert.equal(postedMessages.length, 0, "Failed attempt must not trigger notifyComplete()");

    // Successful attempt must trigger notifyComplete() once
    (windowListeners.message || []).forEach((fn) =>
      fn({
        origin: "http://localhost",
        data: {
          type: "LUMI_H5P_RESULT",
          itemId: target.expectedItemId,
          score: target.totalQuestions,
          maxScore: target.totalQuestions,
          passed: true,
        },
      }),
    );
    assert.equal(getProgressBar().attributes["aria-valuenow"], "100");
    assert.equal(postedMessages.length, 1);
    assert.equal(postedMessages[0].msg.type, "SKILL8_ACTIVITY_COMPLETE");
    assert.equal(postedMessages[0].msg.itemId, target.expectedItemId);
    assert.equal(postedMessages[0].msg.completionEvidencePayload.completed, true);
    assert.equal(postedMessages[0].msg.completionEvidencePayload.source, "lumi_embed");
    assert.equal(postedMessages[0].msg.completionEvidencePayload.score, target.totalQuestions);
    assert.equal(postedMessages[0].msg.completionEvidencePayload.total, target.totalQuestions);
    assert.equal(postedMessages[0].msg.completionEvidencePayload.percentage, 100);

    // Duplicate passing event must NOT emit a second SKILL8_ACTIVITY_COMPLETE
    (windowListeners.message || []).forEach((fn) =>
      fn({
        origin: "http://localhost",
        data: {
          type: "LUMI_H5P_RESULT",
          itemId: target.expectedItemId,
          score: target.totalQuestions,
          maxScore: target.totalQuestions,
          passed: true,
        },
      }),
    );
    assert.equal(postedMessages.length, 1, "Duplicate completion event must not be emitted");
  });

  test(`${target.name}: Lumi HTML xAPI listener posts LUMI_H5P_RESULT and gates completion`, () => {
    const lumiPath = path.resolve(publicDir, target.lumiRel);
    const lumiHtml = fs.readFileSync(lumiPath, "utf8");

    // Extract the last <script> block (our xAPI listener)
    const scripts = [...lumiHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.ok(scripts.length > 0, `Expected script tags in ${target.lumiRel}`);
    const listenerScript = scripts[scripts.length - 1][1];

    const posted = [];
    const xapiHandlers = [];
    const loadHandlers = [];
    const mockWindow = {
      location: { origin: "http://localhost" },
      addEventListener(evt, fn) {
        if (evt === "load") loadHandlers.push(fn);
      },
      H5P: {
        externalDispatcher: {
          on(evt, fn) {
            if (evt === "xAPI") xapiHandlers.push(fn);
          },
        },
      },
      parent: {
        postMessage(msg, origin) {
          posted.push({ msg, origin });
        },
      },
    };
    mockWindow.window = mockWindow;

    const mockDocument = {
      getElementById() {
        return { hidden: true };
      },
      addEventListener() {},
    };

    vm.runInNewContext(listenerScript, {
      window: mockWindow,
      H5P: mockWindow.H5P,
      document: mockDocument,
      setInterval,
      clearInterval,
      Boolean,
    });

    loadHandlers.forEach((fn) => fn());
    assert.equal(xapiHandlers.length, 1, "Expected xAPI listener to attach");

    if (target.isComposite) {
      // Child sub-content answered/completed events must be ignored
      xapiHandlers[0]({
        getVerb: () => "completed",
        data: {
          statement: {
            object: { id: "http://localhost/content?subContentId=abc-123" },
            result: { score: { raw: 1, max: 1 }, success: true },
          },
        },
      });
      assert.equal(posted.length, 0, "Sub-content xAPI event must be ignored");
    }

    // Failing root submission
    xapiHandlers[0]({
      getVerb: () => "completed",
      data: {
        statement: {
          object: { id: "http://localhost/content" },
          result: { score: { raw: target.failScore, max: target.totalQuestions }, success: false },
        },
      },
    });
    assert.equal(posted.length, 1);
    assert.equal(posted[0].msg.type, "LUMI_H5P_RESULT");
    assert.equal(posted[0].msg.itemId, target.expectedItemId);
    assert.equal(posted[0].msg.score, target.failScore);
    assert.equal(posted[0].msg.maxScore, target.totalQuestions);
    assert.equal(posted[0].msg.passed, false);

    // Passing root submission
    xapiHandlers[0]({
      getVerb: () => "completed",
      data: {
        statement: {
          object: { id: "http://localhost/content" },
          result: { score: { raw: target.totalQuestions, max: target.totalQuestions }, success: true },
        },
      },
    });
    const results = posted.filter((p) => p.msg.type === "LUMI_H5P_RESULT");
    const completes = posted.filter((p) => p.msg.type === "SKILL8_ACTIVITY_COMPLETE");
    assert.equal(results.length, 2);
    assert.equal(results[1].msg.passed, true);
    assert.equal(completes.length, 1);
    assert.equal(completes[0].msg.itemId, target.expectedItemId);

    // Duplicate passing submission must not emit a second SKILL8_ACTIVITY_COMPLETE
    xapiHandlers[0]({
      getVerb: () => "completed",
      data: {
        statement: {
          object: { id: "http://localhost/content" },
          result: { score: { raw: target.totalQuestions, max: target.totalQuestions }, success: true },
        },
      },
    });
    const completesAfter = posted.filter((p) => p.msg.type === "SKILL8_ACTIVITY_COMPLETE");
    assert.equal(completesAfter.length, 1);
  });
}

test("Dialogue activities still render Mark Dialogue Completed and complete when clicked", () => {
  const { root, postedMessages } = runActivityEngine({
    item_id: "dialogue_test",
    activity_mode: "interactive_dialogue",
    title: "Dialogue Test",
    dialogue_lines: [{ speaker: "A", text: "Hello" }],
  });
  const btns = findAll(root, (n) => n.tagName === "BUTTON");
  assert.equal(btns.length, 1);
  assert.equal(btns[0].textContent, "Mark Dialogue Completed");
  btns[0].listeners.click[0]();
  assert.equal(postedMessages.length, 1);
  assert.equal(postedMessages[0].msg.type, "SKILL8_ACTIVITY_COMPLETE");
  assert.equal(postedMessages[0].msg.itemId, "dialogue_test");
});
