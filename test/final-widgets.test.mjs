import { test } from "node:test";
import assert from "node:assert/strict";
import { GPU_PROFILES, computeOccupancy, computeDivergence } from "../site/js/final-widgets-model.js";

test("occupancy distinguishes total grid blocks from resident blocks per SM", () => {
  // Matches H4(a): Volta-like SM (2048T, 64W, 32B, 65536 regs, 64 KB shm), block 192, 40 regs/T, 9 KB shm
  const res = computeOccupancy({
    profile: GPU_PROFILES.volta,
    gx: 10, gy: 5, gz: 1,
    bx: 192, by: 1, bz: 1,
    regsPerThread: 40,
    shmKBPerBlock: 9,
    useGranularity: false,
  });
  assert.equal(res.threadsPerBlock, 192);
  assert.equal(res.warpsPerBlock, 6);
  assert.equal(res.totalBlocks, 50);
  assert.equal(res.totalWarps, 300);
  assert.equal(res.blocksPerSM, 7);
  assert.deepEqual(res.bottlenecks, ["shared"]);
  assert.equal(res.residentWarps, 42);
});

test("occupancy partial warp rounds warpsPerBlock up and counts full warp slot", () => {
  const res = computeOccupancy({
    profile: GPU_PROFILES.volta,
    gx: 4, gy: 1, gz: 1,
    bx: 48, by: 1, bz: 1,
    regsPerThread: 16,
    shmKBPerBlock: 0,
    useGranularity: false,
  });
  assert.equal(res.warpsPerBlock, 2);
  assert.equal(res.partialWarp, true);
  assert.equal(res.blocksPerSM, 32);
  assert.equal(res.warpOccupancy, 100);
  assert.equal(res.threadOccupancy, 75);
});

test("occupancy hardware granularity rounds registers per warp up", () => {
  const simple = computeOccupancy({
    profile: GPU_PROFILES.volta,
    bx: 256, by: 1, bz: 1,
    regsPerThread: 34,
    shmKBPerBlock: 0,
    useGranularity: false,
  });
  const hw = computeOccupancy({
    profile: GPU_PROFILES.volta,
    bx: 256, by: 1, bz: 1,
    regsPerThread: 34,
    shmKBPerBlock: 0,
    useGranularity: true,
  });
  // 34 * 32 = 1088 -> rounded to multiple of 256 = 1280 regs/warp -> 10240 regs/block -> floor(65536/10240) = 6
  assert.equal(simple.limits.register, 7);
  assert.equal(hw.limits.register, 6);
  assert.equal(hw.blocksPerSM, 6);
});

test("divergence on 16x16 block matches H7 exact warp counts", () => {
  const dTx = computeDivergence({ bx: 16, by: 16, conditionId: "tx_lt_8" });
  const dTy = computeDivergence({ bx: 16, by: 16, conditionId: "ty_lt_8" });
  const dTyEven = computeDivergence({ bx: 16, by: 16, conditionId: "ty_even" });
  const dWarpEven = computeDivergence({ bx: 16, by: 16, conditionId: "warp_even" });
  assert.equal(dTx.warpCount, 8);
  assert.equal(dTx.divergingWarps, 8);
  assert.equal(dTy.divergingWarps, 0);
  assert.equal(dTyEven.divergingWarps, 8);
  assert.equal(dWarpEven.divergingWarps, 0);
});

test("divergence on 1D 128-thread block with tid < 70 diverges only warp 2", () => {
  const d = computeDivergence({ bx: 128, by: 1, conditionId: "tid_lt_70" });
  assert.equal(d.warpCount, 4);
  assert.equal(d.divergingWarps, 1);
  assert.equal(d.warps[2].ifCount, 6);
  assert.equal(d.warps[2].elseCount, 26);
  assert.equal(d.totalBranchPasses, 5);
});
