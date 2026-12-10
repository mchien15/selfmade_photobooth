import { expect, test } from 'vitest'
import { createRunGate } from './run-gate'

function setup() {
  const clock = { now: 0, hidden: false }
  const gate = createRunGate({ minIntervalMs: 1000 / 15, now: () => clock.now, isHidden: () => clock.hidden })
  return { clock, gate }
}

test('allows at most 15 runs per second', () => {
  const { clock, gate } = setup()
  let started = 0
  for (clock.now = 0; clock.now < 1000; clock.now += 5) if (gate.tryStart()) started++ // a frame every 5 ms
  expect(started).toBeGreaterThanOrEqual(14)
  expect(started).toBeLessThanOrEqual(15)
})

test('a slow run is not followed by a burst', () => {
  const { clock, gate } = setup()
  expect(gate.tryStart()).toBe(true)
  clock.now = 500 // the run took long
  expect(gate.tryStart()).toBe(true)
  expect(gate.tryStart()).toBe(false) // same instant: the interval counts from the last start
})

test('pause blocks starts until every pause is lifted', () => {
  const { clock, gate } = setup()
  const resumeA = gate.pause()
  const resumeB = gate.pause()
  clock.now = 1000
  expect(gate.tryStart()).toBe(false)
  resumeA()
  expect(gate.tryStart()).toBe(false)
  resumeB()
  resumeB() // lifting twice must not go below zero
  expect(gate.tryStart()).toBe(true)
})

test('a hidden tab starts nothing', () => {
  const { clock, gate } = setup()
  clock.hidden = true
  expect(gate.tryStart()).toBe(false)
  clock.hidden = false
  expect(gate.tryStart()).toBe(true)
})
