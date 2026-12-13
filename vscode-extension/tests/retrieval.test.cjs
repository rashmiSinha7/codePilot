const test = require("node:test");
const assert = require("node:assert/strict");

const {
  getSearchTerms,
  isExcludedPath,
  selectRelevantFiles,
} = require("../dist/services/retrieval.js");

test("search terms discard common question words", () => {
  assert.deepEqual(
    getSearchTerms("Where is login authentication handled?"),
    ["login", "authentication", "handled"]
  );
});

test("secret and generated paths are excluded", () => {
  assert.equal(isExcludedPath(".env.local"), true);
  assert.equal(isExcludedPath("config/local.env"), true);
  assert.equal(isExcludedPath("src/id_rsa"), true);
  assert.equal(isExcludedPath("node_modules/pkg/index.js"), true);
  assert.equal(isExcludedPath("assets/logo.png"), true);
  assert.equal(isExcludedPath("src/auth/login.ts"), false);
});

test("retrieval limits files and returns matching code snippets", () => {
  const content = [
    "export function unrelated() {}",
    "",
    "export function loginUser() {",
    "  return authenticate();",
    "}",
    ...Array.from({ length: 100 }, (_, index) => `// filler ${index}`),
  ].join("\n");
  const files = [
    {
      path: "src/auth.ts",
      content,
      score: 10,
      active: false,
    },
    {
      path: "src/login.test.ts",
      content: "test('login', () => {})",
      score: 8,
      active: false,
    },
  ];

  const result = selectRelevantFiles(files, ["login"], 1, 200, 80);

  assert.equal(result.length, 1);
  assert.match(result[0].snippet, /loginUser/);
  assert.ok(result[0].snippet.length <= 80);
  assert.doesNotMatch(result[0].snippet, /filler/);
});
