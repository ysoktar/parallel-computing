// Final question types, rewriting a kernel with shared memory: a 1D stencil of radius R (out[i] = in[i-R] + ... + in[i+R]).
// The naive kernel reads 2R+1 values from global memory per output; the shared version loads each block's
// BLOCK + 2R inputs (with the halo) once and reads the rest from shared memory.
#include <cstdio>
#define R 3
#define BLOCK 256

__global__ void stencilNaive(const float* in, float* out, int n) {
    int g = blockIdx.x * blockDim.x + threadIdx.x;
    if (g >= n) {  // no barrier in this kernel, so an early return is fine
        return;
    }
    float sum = 0;
    for (int k = -R; k <= R; k++)
        if (g + k >= 0 && g + k < n) {  // 2R+1 global reads per output
            sum += in[g + k];
        }
    out[g] = sum;
}

__global__ void stencilShared(const float* in, float* out, int n) {
    __shared__ float s[BLOCK + 2 * R];
    int g = blockIdx.x * blockDim.x + threadIdx.x;   // global index
    int l = threadIdx.x + R;                         // index in the shared array (R slots of left halo)
    s[l] = (g < n) ? in[g] : 0;                      // every thread loads its own element
    if (threadIdx.x < R) {                           // the first R threads also load both halos
        s[l - R]     = (g - R >= 0) ? in[g - R] : 0;
        s[l + BLOCK] = (g + BLOCK < n) ? in[g + BLOCK] : 0;
    }
    __syncthreads();                                 // the tile and its halo are complete
    if (g < n) {
        float sum = 0;
        for (int k = -R; k <= R; k++)
            sum += s[l + k];                         // all 2R+1 reads from shared memory
        out[g] = sum;
    }
}

int main() {
    const int n = 1000;
    float h[n];
    float a[n];
    float b[n];
    for (int i = 0; i < n; i++)
        h[i] = 1.0f;
    float *in;
    float *out1;
    float *out2;
    cudaMalloc((void**)&in, sizeof h);
    cudaMalloc((void**)&out1, sizeof h);
    cudaMalloc((void**)&out2, sizeof h);
    cudaMemcpy(in, h, sizeof h, cudaMemcpyHostToDevice);
    dim3 block(BLOCK);                      // blockDim = (256, 1, 1)
    dim3 grid((n + BLOCK - 1) / BLOCK);     // gridDim  = (4, 1, 1) for n = 1000
    stencilNaive<<<grid, block>>>(in, out1, n);
    stencilShared<<<grid, block>>>(in, out2, n);
    cudaMemcpy(a, out1, sizeof a, cudaMemcpyDeviceToHost);
    cudaMemcpy(b, out2, sizeof b, cudaMemcpyDeviceToHost);
    int bad = 0;
    for (int i = 0; i < n; i++)
        if (a[i] != b[i]) {
            bad++;
        }
    printf("out[0] = %g, out[500] = %g, out[999] = %g (expected 4, 7, 4); naive vs shared: %s\n",
           b[0], b[500], b[999], bad ? "DIFFERENT" : "same");
    printf("(%s)\n", cudaGetErrorString(cudaGetLastError()));
    cudaFree(in);
    cudaFree(out1);
    cudaFree(out2);
}
