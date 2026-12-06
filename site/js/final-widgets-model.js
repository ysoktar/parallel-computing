// Pure mathematical models for GPU resource / launch configuration calculation and warp divergence tracing.

export const GPU_PROFILES = {
  gt200: {
    id: "gt200",
    label: "GT200 (CC 1.3)",
    maxThreadsPerSM: 1024,
    maxWarpsPerSM: 32,
    maxBlocksPerSM: 8,
    maxThreadsPerBlock: 512,
    regsPerSM: 16384,
    shmKBPerSM: 16,
    regGranularity: 512, // regs allocated per block/warp rounding unit
    shmGranularityB: 512,
  },
  kepler: {
    id: "kepler",
    label: "Kepler (CC 3.5)",
    maxThreadsPerSM: 2048,
    maxWarpsPerSM: 64,
    maxBlocksPerSM: 16,
    maxThreadsPerBlock: 1024,
    regsPerSM: 65536,
    shmKBPerSM: 48,
    regGranularity: 256,
    shmGranularityB: 256,
  },
  volta: {
    id: "volta",
    label: "Volta / Turing (CC 7.x)",
    maxThreadsPerSM: 2048,
    maxWarpsPerSM: 64,
    maxBlocksPerSM: 32,
    maxThreadsPerBlock: 1024,
    regsPerSM: 65536,
    shmKBPerSM: 64,
    regGranularity: 256,
    shmGranularityB: 256,
  },
  ampere: {
    id: "ampere",
    label: "Ampere GA100 (CC 8.0)",
    maxThreadsPerSM: 2048,
    maxWarpsPerSM: 64,
    maxBlocksPerSM: 32,
    maxThreadsPerBlock: 1024,
    regsPerSM: 65536,
    shmKBPerSM: 164,
    regGranularity: 256,
    shmGranularityB: 128,
  },
};

const roundUp = (val, unit) => (unit > 1 ? Math.ceil(val / unit) * unit : val);

export function computeOccupancy({
  profile = GPU_PROFILES.volta,
  gx = 4, gy = 4, gz = 1,
  bx = 16, by = 16, bz = 1,
  regsPerThread = 40,
  shmKBPerBlock = 9,
  useGranularity = false,
} = {}) {
  const threadsPerBlock = Math.max(1, bx * by * bz);
  const warpsPerBlock = Math.ceil(threadsPerBlock / 32);
  const totalBlocks = Math.max(1, gx * gy * gz);
  const totalThreads = totalBlocks * threadsPerBlock;
  const totalWarps = totalBlocks * warpsPerBlock;
  const partialWarp = threadsPerBlock % 32 !== 0;
  const invalidBlock = threadsPerBlock > profile.maxThreadsPerBlock;

  const rawRegsPerBlock = regsPerThread * threadsPerBlock;
  const regsPerWarp = useGranularity
    ? roundUp(regsPerThread * 32, profile.regGranularity)
    : regsPerThread * 32;
  const allocRegsPerBlock = useGranularity
    ? regsPerWarp * warpsPerBlock
    : rawRegsPerBlock;

  const shmBytesRequested = Math.round(shmKBPerBlock * 1024);
  const shmBytesAlloc = useGranularity && shmBytesRequested > 0
    ? roundUp(shmBytesRequested, profile.shmGranularityB)
    : shmBytesRequested;
  const shmBytesSM = Math.round(profile.shmKBPerSM * 1024);

  const byThread = Math.floor(profile.maxThreadsPerSM / threadsPerBlock);
  const byWarp = Math.floor(profile.maxWarpsPerSM / warpsPerBlock);
  const byBlock = profile.maxBlocksPerSM;
  const byReg = allocRegsPerBlock > 0 ? Math.floor(profile.regsPerSM / allocRegsPerBlock) : byBlock;
  const byShm = shmBytesAlloc > 0 ? Math.floor(shmBytesSM / shmBytesAlloc) : byBlock;

  const limits = [
    { key: "thread", val: byThread },
    { key: "warp", val: byWarp },
    { key: "block", val: byBlock },
    { key: "register", val: byReg },
    { key: "shared", val: byShm },
  ];

  const blocksPerSM = invalidBlock ? 0 : Math.min(...limits.map((l) => l.val));
  const bottlenecks = invalidBlock
    ? ["invalid_block"]
    : limits.filter((l) => l.val === blocksPerSM).map((l) => l.key);

  const residentWarps = blocksPerSM * warpsPerBlock;
  const residentThreads = blocksPerSM * threadsPerBlock;
  const warpOccupancy = profile.maxWarpsPerSM > 0 ? (residentWarps / profile.maxWarpsPerSM) * 100 : 0;
  const threadOccupancy = profile.maxThreadsPerSM > 0 ? (residentThreads / profile.maxThreadsPerSM) * 100 : 0;

  return {
    threadsPerBlock,
    warpsPerBlock,
    totalBlocks,
    totalThreads,
    totalWarps,
    partialWarp,
    invalidBlock,
    rawRegsPerBlock,
    allocRegsPerBlock,
    shmBytesRequested,
    shmBytesAlloc,
    limits: { thread: byThread, warp: byWarp, block: byBlock, register: byReg, shared: byShm },
    blocksPerSM,
    bottlenecks,
    residentWarps,
    residentThreads,
    warpOccupancy,
    threadOccupancy,
  };
}

export const DIVERGENCE_CONDITIONS = [
  { id: "tid_even", label: "tid % 2 == 0", test: ({ tid }) => tid % 2 === 0 },
  { id: "tid_lt_16", label: "tid < 16", test: ({ tid }) => tid < 16 },
  { id: "tid_lt_70", label: "tid < 70", test: ({ tid }) => tid < 70 },
  { id: "warp_even", label: "(tid / 32) % 2 == 0", test: ({ tid }) => Math.floor(tid / 32) % 2 === 0 },
  { id: "tx_lt_8", label: "threadIdx.x < 8", test: ({ tx }) => tx < 8 },
  { id: "ty_lt_8", label: "threadIdx.y < 8", test: ({ ty }) => ty < 8 },
  { id: "ty_even", label: "threadIdx.y % 2 == 0", test: ({ ty }) => ty % 2 === 0 },
  { id: "lane_lt_20", label: "tid % 32 < 20", test: ({ lane }) => lane < 20 },
];

export function computeDivergence({ bx = 16, by = 16, conditionId = "ty_even" } = {}) {
  const cond = DIVERGENCE_CONDITIONS.find((c) => c.id === conditionId) || DIVERGENCE_CONDITIONS[0];
  const threadsPerBlock = Math.max(1, bx * by);
  const warpCount = Math.ceil(threadsPerBlock / 32);
  const warps = [];

  let divergingWarps = 0;
  let totalIfThreads = 0;
  let totalElseThreads = 0;
  let totalBranchPasses = 0;

  for (let w = 0; w < warpCount; w++) {
    const lanes = [];
    let ifCount = 0;
    let elseCount = 0;
    let inactiveCount = 0;
    for (let lane = 0; lane < 32; lane++) {
      const tid = w * 32 + lane;
      if (tid >= threadsPerBlock) {
        lanes.push({ lane, tid, tx: -1, ty: -1, state: "inactive" });
        inactiveCount++;
      } else {
        const tx = tid % bx;
        const ty = Math.floor(tid / bx);
        const takeIf = cond.test({ tid, tx, ty, lane, warp: w, bx, by });
        lanes.push({ lane, tid, tx, ty, state: takeIf ? "if" : "else" });
        if (takeIf) ifCount++;
        else elseCount++;
      }
    }
    const diverges = ifCount > 0 && elseCount > 0;
    const passes = diverges ? 2 : 1;
    if (diverges) divergingWarps++;
    totalIfThreads += ifCount;
    totalElseThreads += elseCount;
    totalBranchPasses += passes;
    warps.push({ warp: w, lanes, ifCount, elseCount, inactiveCount, diverges, passes });
  }

  const efficiency = totalBranchPasses > 0
    ? (threadsPerBlock / (totalBranchPasses * 32)) * 100
    : 0;

  return {
    condition: cond,
    bx,
    by,
    threadsPerBlock,
    warpCount,
    divergingWarps,
    uniformWarps: warpCount - divergingWarps,
    totalIfThreads,
    totalElseThreads,
    totalBranchPasses,
    efficiency,
    warps,
  };
}
