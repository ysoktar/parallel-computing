// Lecture 8, parallel reduction: the kernels of the slides, run on the same input and checked against the CPU.
//   SimpleSumReductionKernel      one block, stride 1, 2, 4, ... (heavy divergence, scattered memory accesses)
//   ConvergentSumReductionKernel  one block, stride blockDim.x, /2, ... (active threads stay consecutive)
//   SharedMemorySumReductionKernel one block, partial sums kept in shared memory
//   SegmentedSumReductionKernel   any length: every block reduces 2*blockDim.x elements, atomicAdd at the end
//   CoarsenedSumReductionKernel   every block first sums COARSE_FACTOR*2 tiles serially, then the tree
#include <cstdio>
#define BLOCK_DIM 512          // threads per block; one block reduces 2*BLOCK_DIM elements
#define COARSE_FACTOR 2

__global__ void SimpleSumReductionKernel(float* input, float* output) {
    unsigned int i = 2 * threadIdx.x;
    for (unsigned int stride = 1; stride <= blockDim.x; stride *= 2) {
        if (threadIdx.x % stride == 0) {
            input[i] += input[i + stride];
        }
        __syncthreads();
    }
    if (threadIdx.x == 0) {
        *output = input[0];
    }
}

__global__ void ConvergentSumReductionKernel(float* input, float* output) {
    unsigned int i = threadIdx.x;
    for (unsigned int stride = blockDim.x; stride >= 1; stride /= 2) {
        if (threadIdx.x < stride) {
            input[i] += input[i + stride];
        }
        __syncthreads();
    }
    if (threadIdx.x == 0) {
        *output = input[0];
    }
}

// The slide's version reads `output` without declaring it; here it is a parameter.
__global__ void SharedMemorySumReductionKernel(float* input, float* output) {
    __shared__ float input_s[BLOCK_DIM];
    unsigned int t = threadIdx.x;
    input_s[t] = input[t] + input[t + BLOCK_DIM];        // the first step reads global memory
    for (unsigned int stride = blockDim.x / 2; stride >= 1; stride /= 2) {
        __syncthreads();
        if (threadIdx.x < stride) {
            input_s[t] += input_s[t + stride];           // the other steps stay in shared memory
        }
    }
    if (threadIdx.x == 0) {
        *output = input_s[0];
    }
}

__global__ void SegmentedSumReductionKernel(float* input, float* output) {
    __shared__ float input_s[BLOCK_DIM];
    unsigned int segment = 2 * blockDim.x * blockIdx.x;  // first element of this block's segment
    unsigned int i = segment + threadIdx.x;
    unsigned int t = threadIdx.x;
    input_s[t] = input[i] + input[i + BLOCK_DIM];
    for (unsigned int stride = blockDim.x / 2; stride >= 1; stride /= 2) {
        __syncthreads();
        if (t < stride) {
            input_s[t] += input_s[t + stride];
        }
    }
    if (t == 0) {
        atomicAdd(output, input_s[0]);                   // blocks cannot synchronise: add the partial sums atomically
    }
}

__global__ void CoarsenedSumReductionKernel(float* input, float* output) {
    __shared__ float input_s[BLOCK_DIM];
    unsigned int segment = COARSE_FACTOR * 2 * blockDim.x * blockIdx.x;
    unsigned int i = segment + threadIdx.x;
    unsigned int t = threadIdx.x;
    float sum = input[i];
    for (unsigned int tile = 1; tile < COARSE_FACTOR * 2; ++tile) {
        sum += input[i + tile * BLOCK_DIM];              // serial part: no divergence, no barrier
    }
    input_s[t] = sum;
    for (unsigned int stride = blockDim.x / 2; stride >= 1; stride /= 2) {
        __syncthreads();
        if (t < stride) {
            input_s[t] += input_s[t + stride];
        }
    }
    if (t == 0) {
        atomicAdd(output, input_s[0]);
    }
}

// Run one kernel on a fresh copy of the input and return its result.
float run(int which, const float* h, int n, float* d_in, float* d_out) {
    cudaMemcpy(d_in, h, n * sizeof(float), cudaMemcpyHostToDevice);   // the in-place kernels overwrite the input
    cudaMemset(d_out, 0, sizeof(float));
    dim3 block(BLOCK_DIM);                                  // blockDim = (512, 1, 1)
    dim3 oneBlock(1);                                       // gridDim  = (1, 1, 1): one block, 1024 elements
    dim3 segGrid(n / (2 * BLOCK_DIM));                      // one block per 1024-element segment
    dim3 coarseGrid(n / (COARSE_FACTOR * 2 * BLOCK_DIM));   // one block per 2048 elements
    if (which == 0) {
        SimpleSumReductionKernel<<<oneBlock, block>>>(d_in, d_out);
    }
    if (which == 1) {
        ConvergentSumReductionKernel<<<oneBlock, block>>>(d_in, d_out);
    }
    if (which == 2) {
        SharedMemorySumReductionKernel<<<oneBlock, block>>>(d_in, d_out);
    }
    if (which == 3) {
        SegmentedSumReductionKernel<<<segGrid, block>>>(d_in, d_out);
    }
    if (which == 4) {
        CoarsenedSumReductionKernel<<<coarseGrid, block>>>(d_in, d_out);
    }
    float r;
    cudaMemcpy(&r, d_out, sizeof(float), cudaMemcpyDeviceToHost);
    return r;
}

int main() {
    const int big = 64 * 2 * BLOCK_DIM;                   // 65536 elements for the multi-block kernels
    float* h = new float[big];
    for (int i = 0; i < big; i++)
        h[i] = (i % 7) * 0.5f;                            // small values: float sums stay exact
    double small = 0;
    double all = 0;
    for (int i = 0; i < big; i++) {
        if (i < 2 * BLOCK_DIM) {
            small += h[i];
        }
        all += h[i];
    }

    float *d_in;
    float *d_out;
    cudaMalloc((void**)&d_in, big * sizeof(float));
    cudaMalloc((void**)&d_out, sizeof(float));
    const char* names[] = {"Simple (one block)", "Convergent (one block)", "Shared memory (one block)",
                           "Segmented + atomicAdd", "Coarsened (factor 2)"};
    for (int k = 0; k < 5; k++) {
        float r = run(k, h, k < 3 ? 2 * BLOCK_DIM : big, d_in, d_out);
        double want = k < 3 ? small : all;
        printf("%-28s %10.1f (expected %.1f) %s\n", names[k], r, want, r == want ? "correct" : "WRONG");
    }
    printf("(%s)\n", cudaGetErrorString(cudaGetLastError()));
    cudaFree(d_in);
    cudaFree(d_out);
    delete[] h;
}
