// Final question types, warp shuffle: the 32 lanes of a warp exchange register values directly with __shfl_*_sync,
// without shared memory and without __syncthreads(). A warp sum with __shfl_down_sync next to the same sum done
// through shared memory, plus a broadcast with __shfl_sync and a butterfly sum with __shfl_xor_sync.
#include <cstdio>

#define FULL 0xffffffffu   // mask: all 32 lanes take part

// lane i starts with v = i; after the loop lane 0 holds 0 + 1 + ... + 31 = 496
__global__ void warpSumShuffle(int* out) {
    int lane = threadIdx.x % 32;
    int v = lane;
    for (int offset = 16; offset > 0; offset /= 2)
        v += __shfl_down_sync(FULL, v, offset);   // lane i adds the value of lane i + offset
    if (lane == 0) {
        out[0] = v;
    }
}

// the same sum through shared memory: needs a shared array and a barrier between the steps
__global__ void warpSumShared(int* out) {
    __shared__ int s[32];
    int lane = threadIdx.x;
    s[lane] = lane;
    __syncthreads();
    for (int offset = 16; offset > 0; offset /= 2) {
        if (lane < offset) {
            s[lane] += s[lane + offset];
        }
        __syncthreads();
    }
    if (lane == 0) {
        out[1] = s[0];
    }
}

// every lane gets lane 5's value (broadcast), and every lane gets the full sum (butterfly with xor)
__global__ void broadcastAndXor(int* out) {
    int lane = threadIdx.x % 32;
    int fromFive = __shfl_sync(FULL, lane * 10, 5);   // 50 in every lane
    int v = lane;
    for (int mask = 16; mask > 0; mask /= 2)
        v += __shfl_xor_sync(FULL, v, mask);           // lane i pairs with lane i ^ mask
    out[2 + lane] = fromFive + v;                      // 50 + 496 = 546 in every lane
}

// The slides' block reduction: a grid-stride loop gives every thread a private sum `val`; each warp reduces with
// shuffles, lane 0 of every warp writes its warp's sum to shared memory, warp 0 reduces those, thread 0 adds atomically.
__global__ void reduce_warpShuffle(float *gdata, float *out, int N) {
    __shared__ float sdata[32];                  // at most 32 warps per block
    int tid = threadIdx.x;
    int idx = threadIdx.x + blockDim.x * blockIdx.x;
    float val = 0.0f;
    unsigned mask = 0xFFFFFFFFU;                 // all lanes take part
    int lane = threadIdx.x % warpSize;
    int warpID = threadIdx.x / warpSize;
    while (idx < N) {                            // grid-stride loop
        val += gdata[idx];
        idx += gridDim.x * blockDim.x;
    }
    for (int offset = warpSize / 2; offset > 0; offset >>= 1)
        val += __shfl_down_sync(mask, val, offset);
    if (lane == 0) {  // one value per warp
        sdata[warpID] = val;
    }
    __syncthreads();                             // every warp has written its sum
    if (warpID == 0) {
        val = (tid < blockDim.x / warpSize) ? sdata[lane] : 0;
        for (int offset = warpSize / 2; offset > 0; offset >>= 1)
            val += __shfl_down_sync(mask, val, offset);
        if (tid == 0) {
            atomicAdd(out, val);
        }
    }
}

int main() {
    int* d;
    int h[34];
    cudaMalloc((void**)&d, sizeof h);
    warpSumShuffle<<<1, 32>>>(d);
    warpSumShared<<<1, 32>>>(d);
    broadcastAndXor<<<1, 32>>>(d);
    cudaMemcpy(h, d, sizeof h, cudaMemcpyDeviceToHost);
    printf("shuffle sum = %d, shared sum = %d (expected 496)\n", h[0], h[1]);
    printf("broadcast + xor sum: lane 0 = %d, lane 31 = %d (expected 546)\n", h[2], h[33]);

    // block reduction of 1 M ones with 64 blocks of 256 threads: expect 1048576
    const int N = 1 << 20;
    float* hv = new float[N];
    for (int i = 0; i < N; i++) {
        hv[i] = 1.0f;
    }
    float *dv;
    float *dout;
    float sum;
    cudaMalloc((void**)&dv, N * sizeof(float));
    cudaMalloc((void**)&dout, sizeof(float));
    cudaMemcpy(dv, hv, N * sizeof(float), cudaMemcpyHostToDevice);
    cudaMemset(dout, 0, sizeof(float));
    dim3 grid(64);                   // gridDim  = (64, 1, 1)
    dim3 block(256);                 // blockDim = (256, 1, 1): 8 warps
    reduce_warpShuffle<<<grid, block>>>(dv, dout, N);
    cudaMemcpy(&sum, dout, sizeof(float), cudaMemcpyDeviceToHost);
    printf("reduce_warpShuffle: %g (expected %d)\n", sum, N);
    printf("(%s)\n", cudaGetErrorString(cudaGetLastError()));
    cudaFree(d);
    cudaFree(dv);
    cudaFree(dout);
    delete[] hv;
}
