import test from "node:test";
import assert from "node:assert/strict";
import { editorialDate, orderArticlesByDate, splitEditorialArticles } from "../src/lib/articleEditorialOrder.ts";

test("editorial ordering uses publication date and keeps equal or missing dates stable", () => {
  const articles = [{ id: 1, published_at: "" }, { id: 2, published_at: "2025-02-01" }, { id: 3, published_at: "2026-01-10" }, { id: 4, published_at: "invalid" }, { id: 5, published_at: "2026-01-10" }];
  assert.deepEqual(orderArticlesByDate(articles).map(({ id }) => id), [3, 5, 2, 1, 4]);
  assert.equal(articles[0].id, 1);
  assert.equal(editorialDate("2026-01-10"), "10 January 2026");
  assert.equal(editorialDate(""), "");
  assert.equal(editorialDate("invalid"), "");
});

test("article layout adapts to the number of filtered results", () => {
  const articles = ["first", "second", "third", "fourth", "fifth"];
  const expected = [
    [undefined, [], []],
    ["first", [], []],
    ["first", [], ["second"]],
    ["first", ["second", "third"], []],
    ["first", ["second", "third"], ["fourth"]],
    ["first", ["second", "third"], ["fourth", "fifth"]],
  ];
  for (let count = 0; count <= articles.length; count++) {
    const result = splitEditorialArticles(articles.slice(0, count));
    assert.deepEqual([result.featured, result.covers, result.remaining], expected[count]);
  }
});
