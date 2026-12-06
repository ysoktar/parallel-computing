// Warp-level sum reduction using __shfl_down_sync (no __shared__ memory, no __syncthreads()).
// Compile: nvcc -O2 warp_shuffle.cu -o warp_shuffle
#include <cstdio>
#include <cuda_runtime.h>

__device__ float warp_reduce_sum(float val) {
    unsigned mask = 0xffffffffu;
    for (int offset = 16; offset > 0; offset >>= 1) {
        val += __shfl_down_sync(mask, val, offset);
    }
    return val;
}

__global__ void sum_per_warp(const float *in, float *warp_sums, int n) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    float val = (i < n) ? in[i] : 0.0f;

    val = warp_reduce_sum(val);

    int lane = threadIdx.x & 31;
    int warp_id = (blockIdx.x * blockDim.x + threadIdx.x) >> 5;
    if (lane == 0) warp_sums[warp_id] = val;
}

int main() {
    const int n = 128;
    const int warps = (n + 31) / 32;
    float h_in[n], h_out[warps];
    for (int i = 0; i < n; ++i) h_in[i] = 1.0f;

    float *d_in, *d_out;
    cudaMalloc(&d_in, n * sizeof(float));
    cudaMalloc(&d_out, warps * sizeof(float));
    cudaMemcpy(d_in, h_in, n * sizeof(float), cudaMemcpyHostToDevice);

    sum_per_warp<<<1, 128>>>(d_in, d_out, n);
    cudaMemcpy(h_out, d_out, warps * sizeof(float), cudaMemcpyDeviceToHost);

    for (int w = 0; w < warps; ++w) printf("warp %d sum = %.1f\n", w, h_out[w]);

    cudaFree(d_in);
    cudaFree(d_out);
    return 0;
}
