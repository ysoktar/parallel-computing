// Lecture 8 sample codes managed.cu and managed_2.cu (as given in class, condensed, one statement per line):
// (1) the same vector addition with explicit memory management and with unified (managed) memory;
// (2) oversubscription: on Pascal (CC 6.0) or newer a managed allocation may be larger than the GPU's DRAM.
#include <cuda_runtime.h>
#include <iostream>
#include <vector>
#include <cmath>
#include <cstdlib>

#define CUDA_CHECK(call)                                                       \
do {                                                                           \
    cudaError_t err = call;                                                    \
    if (err != cudaSuccess) {                                                  \
        std::cerr << "CUDA Error: " << cudaGetErrorString(err) << std::endl;   \
        std::exit(EXIT_FAILURE);                                               \
    }                                                                          \
} while (0)

void initializeInputs(float* A, float* B, size_t N)
{
    for (size_t i = 0; i < N; i++) {
        A[i] = static_cast<float>(i);
        B[i] = static_cast<float>(2 * i);
    }
}

bool verifyResult(const float* C, size_t N)
{
    for (size_t i = 0; i < N; i++) {
        float expected = 3.0f * static_cast<float>(i);
        if (std::fabs(C[i] - expected) > 1e-5f) {
            std::cout << "Verification failed at index " << i << std::endl;
            return false;
        }
    }
    std::cout << "Verification successful!" << std::endl;
    return true;
}

__global__ void vectorAddKernel(const float* A, const float* B, float* C, size_t N)
{
    size_t idx = blockIdx.x * blockDim.x + threadIdx.x;
    if (idx < N) {
        C[idx] = A[idx] + B[idx];
    }
}

__global__ void initializeKernel(float* data, size_t N)
{
    size_t idx = blockIdx.x * (size_t)blockDim.x + threadIdx.x;
    if (idx < N) {
        data[idx] = static_cast<float>(idx % 1000);
    }
}

// managed.cu, version 2: explicit memory management
void runGPUExplicit(size_t N)
{
    size_t bytes = N * sizeof(float);
    std::vector<float> h_A(N);
    std::vector<float> h_B(N);
    std::vector<float> h_C(N);
    initializeInputs(h_A.data(), h_B.data(), N);
    float *d_A;
    float *d_B;
    float *d_C;
    CUDA_CHECK(cudaMalloc((void**)&d_A, bytes));
    CUDA_CHECK(cudaMalloc((void**)&d_B, bytes));
    CUDA_CHECK(cudaMalloc((void**)&d_C, bytes));
    CUDA_CHECK(cudaMemcpy(d_A, h_A.data(), bytes, cudaMemcpyHostToDevice));
    CUDA_CHECK(cudaMemcpy(d_B, h_B.data(), bytes, cudaMemcpyHostToDevice));
    int threads = 256;
    int blocks = (N + threads - 1) / threads;
    vectorAddKernel<<<blocks, threads>>>(d_A, d_B, d_C, N);
    CUDA_CHECK(cudaGetLastError());
    CUDA_CHECK(cudaDeviceSynchronize());
    CUDA_CHECK(cudaMemcpy(h_C.data(), d_C, bytes, cudaMemcpyDeviceToHost));
    verifyResult(h_C.data(), N);
    CUDA_CHECK(cudaFree(d_A));
    CUDA_CHECK(cudaFree(d_B));
    CUDA_CHECK(cudaFree(d_C));
}

// managed.cu, version 3: unified (managed) memory
void runGPUManaged(size_t N)
{
    size_t bytes = N * sizeof(float);
    float *A;
    float *B;
    float *C;
    CUDA_CHECK(cudaMallocManaged((void**)&A, bytes));
    CUDA_CHECK(cudaMallocManaged((void**)&B, bytes));
    CUDA_CHECK(cudaMallocManaged((void**)&C, bytes));
    initializeInputs(A, B, N);                       // the CPU writes managed memory directly
    int threads = 256;
    int blocks = (N + threads - 1) / threads;
    vectorAddKernel<<<blocks, threads>>>(A, B, C, N);
    CUDA_CHECK(cudaGetLastError());
    CUDA_CHECK(cudaDeviceSynchronize());             // wait for the GPU before the CPU reads C
    verifyResult(C, N);                              // the CPU reads managed memory directly
    CUDA_CHECK(cudaFree(A));
    CUDA_CHECK(cudaFree(B));
    CUDA_CHECK(cudaFree(C));
}

// managed_2.cu: allocate twice the GPU's physical DRAM as managed memory and fill all of it on the GPU
void runManagedOversubscription()
{
    int device;
    CUDA_CHECK(cudaGetDevice(&device));
    cudaDeviceProp prop;
    CUDA_CHECK(cudaGetDeviceProperties(&prop, device));
    if (prop.major < 6) {
        std::cerr << "Pascal or newer GPU required.\n";
        return;
    }
    size_t gpuMemory = prop.totalGlobalMem;
    size_t allocationSize = 2 * gpuMemory;
    size_t N = allocationSize / sizeof(float);
    float* data = nullptr;
    CUDA_CHECK(cudaMallocManaged((void**)&data, allocationSize));
    int threads = 256;
    int blocks = (int)((N + threads - 1) / threads);
    initializeKernel<<<blocks, threads>>>(data, N);
    CUDA_CHECK(cudaGetLastError());
    CUDA_CHECK(cudaDeviceSynchronize());
    std::cout << "data[0]     = " << data[0] << std::endl;
    std::cout << "data[N/2]   = " << data[N/2] << std::endl;
    std::cout << "data[N-1]   = " << data[N-1] << std::endl;
    CUDA_CHECK(cudaFree(data));
}

int main()
{
    const size_t N = 1 << 20;    // 1M elements
    runGPUExplicit(N);
    runGPUManaged(N);
    runManagedOversubscription();
    return 0;
}
