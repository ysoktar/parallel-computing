// Coalescing test code (CUDA C++ Best Practices Guide, "Effects of misaligned accesses" and "strided accesses"):
// copy an array with a shifted start (offset) and with a stride, time each run, and plot time or bandwidth.
// The shape of the plot shows the GPU's memory transaction (segment) size and its alignment rule.
#include <cstdio>
#include <cuda_runtime.h>

__global__ void offsetCopy(float* odata, const float* idata, int offset) {
    int xid = blockIdx.x * blockDim.x + threadIdx.x + offset;   // the whole warp starts 'offset' floats later
    odata[xid] = idata[xid];
}

__global__ void strideCopy(float* odata, const float* idata, int stride) {
    int xid = (blockIdx.x * blockDim.x + threadIdx.x) * stride;  // neighbouring threads are 'stride' floats apart
    odata[xid] = idata[xid];
}

int main() {
    const int n = 1 << 22;                  // elements copied per run
    const int maxShift = 32;
    size_t bytes = (size_t)n * maxShift * sizeof(float) + 64 * sizeof(float);
    float* idata;
    float* odata;
    cudaMalloc((void**)&idata, bytes);
    cudaMalloc((void**)&odata, bytes);
    cudaMemset(idata, 0, bytes);

    dim3 block(256);                        // blockDim = (256, 1, 1)
    dim3 grid(n / 256);                     // gridDim  = (16384, 1, 1): one thread per copied element
    cudaEvent_t t0;
    cudaEvent_t t1;
    cudaEventCreate(&t0);
    cudaEventCreate(&t1);

    printf("offset  time_ms  GB/s\n");
    for (int offset = 0; offset <= maxShift; offset++) {
        offsetCopy<<<grid, block>>>(odata, idata, offset);      // warm-up
        cudaEventRecord(t0);
        offsetCopy<<<grid, block>>>(odata, idata, offset);
        cudaEventRecord(t1);
        cudaEventSynchronize(t1);
        float ms = 0;
        cudaEventElapsedTime(&ms, t0, t1);
        printf("%6d  %7.4f  %6.1f\n", offset, ms, 2.0 * n * sizeof(float) / ms / 1e6);
    }

    printf("stride  time_ms  GB/s (useful bytes only)\n");
    for (int stride = 1; stride <= maxShift; stride++) {
        strideCopy<<<grid, block>>>(odata, idata, stride);      // warm-up
        cudaEventRecord(t0);
        strideCopy<<<grid, block>>>(odata, idata, stride);
        cudaEventRecord(t1);
        cudaEventSynchronize(t1);
        float ms = 0;
        cudaEventElapsedTime(&ms, t0, t1);
        printf("%6d  %7.4f  %6.1f\n", stride, ms, 2.0 * n * sizeof(float) / ms / 1e6);
    }

    cudaFree(idata);
    cudaFree(odata);
    return 0;
}
