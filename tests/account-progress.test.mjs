import test from "node:test";
import assert from "node:assert/strict";
import { setProgressOwner, progressKey, importLegacyProgress, legacyProgressNeedsImport } from "../src/utils/progressScope.js";
const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
test("progress keys are isolated across accounts and guests", () => {
  setProgressOwner("account-A"); const a=progressKey("cybertrace_xp");
  setProgressOwner("account-B"); const b=progressKey("cybertrace_xp");
  setProgressOwner(null); const guest=progressKey("cybertrace_xp");
  assert.equal(new Set([a,b,guest]).size,3);
});
test("legacy data is never imported without explicit invocation and existing account data is not overwritten", () => {
  const data=new Map([["cybertrace_xp","310"]]);
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
  try {
    setProgressOwner("A"); const key=progressKey("cybertrace_xp");
    assert.equal(data.get(key),undefined);
    assert.equal(legacyProgressNeedsImport(),true, "unclaimed legacy progress must prompt for explicit import");
    assert.equal(importLegacyProgress(),true);
    assert.equal(legacyProgressNeedsImport(),false, "imported progress must not show the banner again");
    assert.equal(data.get(key),"310");
    data.set("cybertrace_xp","999");
    assert.equal(importLegacyProgress(),false);
    assert.equal(data.get(key),"310");
    setProgressOwner("B");
    assert.equal(data.get(progressKey("cybertrace_xp")),undefined);
    assert.equal(legacyProgressNeedsImport(),true, "another account is not assumed to own the old data");
  } finally { if(original) Object.defineProperty(globalThis,"localStorage",original); else delete globalThis.localStorage; }
});

test("quota-failed XP remains with its owner across accounts, guest and later recovery", async () => {
  const xp = await import("../src/utils/xp.js?account-quota-regression");
  const data = new Map([["cybertrace_xp", "999"]]);
  let quota = false;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => { if (quota) throw new Error("Quota"); data.set(key, String(value)); },
  } });
  try {
    for (const [uid, value] of [["A", 140], ["B", 10], [null, 5]]) {
      setProgressOwner(uid);
      localStorage.setItem(progressKey("cybertrace_xp"), value);
    }
    setProgressOwner("A"); quota = true;
    assert.equal(xp.addXP(70).newXP, 210);
    assert.equal(data.get(progressKey("cybertrace_xp")), "140");
    setProgressOwner("B");
    assert.equal(xp.getXP(), 10);
    assert.equal(xp.addXP(20).newXP, 30);
    setProgressOwner(null);
    assert.equal(xp.getXP(), 5);
    setProgressOwner("A");
    assert.equal(xp.getXP(), 210, "returning to A retains its unsaved award");
    quota = false;
    assert.equal(xp.addXP(10).newXP, 220);
    assert.equal(xp.getXP(), 220);
    assert.equal(data.get(progressKey("cybertrace_xp")), "220");
    setProgressOwner("B");
    assert.equal(xp.getXP(), 30, "saving A cannot discard B's unsaved award");
    assert.equal(xp.addXP(0).newXP, 30);
    assert.equal(data.get(progressKey("cybertrace_xp")), "30");
    setProgressOwner(null);
    assert.equal(xp.getXP(), 5);
    assert.equal(data.get("cybertrace_xp"), "999", "legacy XP stays intact");
  } finally {
    setProgressOwner(null);
    if (original) Object.defineProperty(globalThis, "localStorage", original); else delete globalThis.localStorage;
  }
});

test("XP read failures use only that owner's remembered balance", async () => {
  const xp = await import("../src/utils/xp.js?account-read-regression");
  const data = new Map();
  let unreadable = false;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: key => { if (unreadable) throw new Error("Storage unavailable"); return data.get(key) ?? null; },
    setItem: (key, value) => data.set(key, String(value)),
  } });
  try {
    for (const [uid, value] of [["A", 140], ["B", 10], [null, 5]]) {
      setProgressOwner(uid);
      localStorage.setItem(progressKey("cybertrace_xp"), value);
      assert.equal(xp.getXP(), value);
    }
    unreadable = true;
    for (const [uid, value] of [["A", 140], ["B", 10], [null, 5], ["new-account", 0], ["A", 140]]) {
      setProgressOwner(uid);
      assert.equal(xp.getXP(), value);
    }
  } finally {
    setProgressOwner(null);
    if (original) Object.defineProperty(globalThis, "localStorage", original); else delete globalThis.localStorage;
  }
});
