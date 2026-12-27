import test from "node:test";
import assert from "node:assert/strict";

import {
  getRunRange,
  calculatePoints
} from "../src/services/predictionEngine.js";

// Run range classification

test("Zero runs belongs to 0-5 range", () => {
  assert.equal(getRunRange(0), "0-5");
});

test("Five runs belongs to 0-5 range", () => {
  assert.equal(getRunRange(5), "0-5");
});

test("Six runs belongs to 6-10 range", () => {
  assert.equal(getRunRange(6), "6-10");
});

test("Ten runs belongs to 6-10 range", () => {
  assert.equal(getRunRange(10), "6-10");
});

test("Eleven runs belongs to 11+ range", () => {
  assert.equal(getRunRange(11), "11+");
});

test("Twenty-four runs belongs to 11+ range", () => {
  assert.equal(getRunRange(24), "11+");
});

// Exact predictions

test("Exact low-range prediction earns 10 points", () => {
  assert.equal(calculatePoints("0-5", 4), 10);
});

test("Exact medium-range prediction earns 10 points", () => {
  assert.equal(calculatePoints("6-10", 8), 10);
});

test("Exact high-range prediction earns 10 points", () => {
  assert.equal(calculatePoints("11+", 15), 10);
});

// Adjacent predictions

test("Low prediction and medium result earns 3 points", () => {
  assert.equal(calculatePoints("0-5", 8), 3);
});

test("Medium prediction and low result earns 3 points", () => {
  assert.equal(calculatePoints("6-10", 4), 3);
});

test("Medium prediction and high result earns 3 points", () => {
  assert.equal(calculatePoints("6-10", 15), 3);
});

test("High prediction and medium result earns 3 points", () => {
  assert.equal(calculatePoints("11+", 8), 3);
});

// Incorrect predictions

test("Low prediction and high result earns 0 points", () => {
  assert.equal(calculatePoints("0-5", 15), 0);
});

test("High prediction and low result earns 0 points", () => {
  assert.equal(calculatePoints("11+", 4), 0);
});

// Invalid prediction

test("Invalid prediction earns zero points", () => {
  assert.equal(calculatePoints("invalid", 8), 0);
});