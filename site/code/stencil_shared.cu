// 1D stencil (radius R = 3): naive global memory vs __shared__ tile + halo.
// Compile: nvcc -O2 stencil_shared.cu -o stencil_shared
#include <cstdio>
#include <cmath>
#include <cuda_runtime.h>

constexpr int R = 3;
constexpr int BLOCK_SIZE = 256;

__global__ void stencil_naive(const float *in, float *out, int n) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i >= n) return;
    float sum = 0.0f;
    for (int d = -R; d <= R; ++d) {
        int j = i + d;
        if (j >= 0 && j < n) sum += in[j];
    }
    out[i] = sum;
}

__global__ void stencil_shared(const float *in, float *out, int n) {
    __shared__ float s[BLOCK_SIZE + 2 * R];
    int g = blockIdx.x * blockDim.x + threadIdx.x;
    int l = threadIdx.x + R;

    s[l] = (g < n) ? in[g] : 0.0f;
    if (threadIdx.x < R) {
        s[l - R] = (g >= R && g - R < n) ? in[g - R] : 0.0f;
        s[l + blockDim.x] = (g + blockDim.x < n) ? in[g + blockDim.x] : 0.0f;
    }
    __syncthreads();

    if (g < n) {
        float sum = 0.0f;
        for (int d = -R; d <= R; ++d) sum += s[l + d];
        out[g] = sum;
    }
}

int main() {
    const int n = 1024;
    const size_t bytes = n * sizeof(float);
    float h_in[n], h_naive[n], h_shared[n];
    for (int i = 0; i < n; ++i) h_in[i] = 1.0f;

    float *d_in, *d_out;
    cudaMalloc(&d_in, bytes);
    cudaMalloc(&d_out, bytes);
    cudaMemcpy(d_in, h_in, bytes, cudaMemcpyHostToDevice);

    int grid = (n + BLOCK_SIZE - 1) / BLOCK_SIZE;
    stencil_naive<<<grid, BLOCK_SIZE>>>(d_in, d_out, n);
    cudaMemcpy(h_naive, d_out, bytes, cudaMemcpyDeviceToHost);

    stencil_shared<<<grid, BLOCK_SIZE>>>(d_in, d_out, n);
    cudaMemcpy(h_shared, d_out, bytes, cudaMemcpyDeviceToHost);

    float max_err = 0.0f;
    for (int i = 0; i < n; ++i) max_err = fmaxf(max_err, fabsf(h_naive[i] - h_shared[i]));
    printf("n=%d, R=%d, max_err=%.6f, center=%.1f\n", n, R, max_err, h_shared[n / 2]);

    cudaFree(d_in);
    cudaFree(d_out);
    return 0;
}
