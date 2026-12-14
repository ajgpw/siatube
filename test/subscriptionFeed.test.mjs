import test from "node:test";
import assert from "node:assert/strict";
import { subscriptionFeed, perChannelLimit } from "../src/services/api/subscriptionFeed.js";

const ids = Array.from({ length: 33 }, (_, i) => "UC" + i).join("====");
test("33 subscriptions load in small groups and merge newest first without duplicates", async () => {
  let calls = 0;
  const result = await subscriptionFeed(ids, async batch => {
    calls++;
    const group = batch.split("====");
    assert.ok(group.length <= 5);
    return { items: [...group.map(videoId => ({ videoId, published: videoId === "UC32" ? "1 時間前" : "2 か月前" })), { videoId: "shared", published: "1 年前" }] };
  }, new AbortController().signal, () => {});
  assert.equal(calls, 7);
  assert.equal(result.totalItems, 34);
  assert.equal(result.items[0].videoId, "UC32");
  assert.equal(result.items.at(-1).videoId, "shared");
});
test("a failed batch leaves other videos visible", async () => {
  const result = await subscriptionFeed(ids, async batch => {
    if (batch.includes("UC0")) throw Error();
    return { items: [{ videoId: "ok" }] };
  }, new AbortController().signal, () => {});
  assert.equal(result.failed, 5);
  assert.equal(result.totalItems, 1);
});

test("every batch including a single remainder uses the whole feed size", async () => {
  for (const [count, limit] of [[1,30],[10,30],[11,10],[30,10],[31,5],[60,5],[61,3],[100,3]]) {
    const list = Array.from({ length: count }, (_, i) => "UC" + i).join("====");
    const limits = [];
    await subscriptionFeed(list, async (_batch, size) => {
      limits.push(size);
      return {items: []};
    }, new AbortController().signal, () => {}, perChannelLimit(count));
    assert.deepEqual(limits, Array(Math.ceil(count / 5)).fill(limit));
  }
});
