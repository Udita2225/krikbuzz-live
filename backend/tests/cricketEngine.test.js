import test from "node:test";
import assert from "node:assert/strict";

import {
  generateDelivery,
  calculateOvers,
  calculateRunRate,
  isInningsComplete
} from "../src/services/cricketEngine.js";

// Overs calculation

test("Zero legal balls equals 0.0 overs", () => {
  assert.equal(calculateOvers(0), "0.0");
});

test("Five legal balls equals 0.5 overs", () => {
  assert.equal(calculateOvers(5), "0.5");
});

test("Six legal balls equals 1.0 overs", () => {
  assert.equal(calculateOvers(6), "1.0");
});

test("52 legal balls equals 8.4 overs", () => {
  assert.equal(calculateOvers(52), "8.4");
});

test("120 legal balls equals 20.0 overs", () => {
  assert.equal(calculateOvers(120), "20.0");
});

// Run rate calculation

test("Run rate is zero before any legal delivery", () => {
  assert.equal(calculateRunRate(0, 0), 0);
});

test("60 runs from 36 balls gives run rate 10", () => {
  assert.equal(calculateRunRate(60, 36), 10);
});

test("Run rate is rounded to two decimal places", () => {
  assert.equal(calculateRunRate(121, 52), 13.96);
});

// Innings completion

test("Innings continues before completion", () => {
  assert.equal(
    isInningsComplete(60, 3, 20),
    false
  );
});

test("Innings ends after 20 overs", () => {
  assert.equal(
    isInningsComplete(120, 5, 20),
    true
  );
});

test("Innings ends after ten wickets", () => {
  assert.equal(
    isInningsComplete(80, 10, 20),
    true
  );
});

test("Chase ends when target is reached", () => {
  assert.equal(
    isInningsComplete(90, 4, 20, 151, 151),
    true
  );
});

test("Chase continues when target is not reached", () => {
  assert.equal(
    isInningsComplete(90, 4, 20, 150, 151),
    false
  );
});

// Delivery generation

test("Generated deliveries contain valid outcomes", () => {
  for (let i = 0; i < 1000; i++) {
    const delivery = generateDelivery();

    assert.ok(
      [0, 1, 2, 3, 4, 6].includes(delivery.runs)
    );

    assert.ok(delivery.extras >= 0);

    assert.equal(
      typeof delivery.isLegal,
      "boolean"
    );

    assert.equal(
      typeof delivery.isWicket,
      "boolean"
    );

    if (!delivery.isLegal) {
      assert.ok(
        ["wide", "no-ball"].includes(
          delivery.extraType
        )
      );

      assert.ok(delivery.extras > 0);
    }

    if (delivery.isWicket) {
      assert.equal(delivery.runs, 0);
      assert.equal(delivery.isLegal, true);
    }
  }
});