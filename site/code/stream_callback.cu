// Lecture 8 sample code, condensed (overlappedExec.cu / cudalaunchhostfunc.cu / managed.cu from class):
// (1) cudaLaunchHostFunc puts a CPU function into a stream: it runs after the copy back has finished, while the main
//     thread does unrelated work; (2) unified (managed) memory: one pointer valid on both the CPU and the GPU.
#include <cstdio>
#include <cstdint>

__global__ void producerKernel(const float* input, float* output, int N) {
    int idx = blockIdx.x * blockDim.x + threadIdx.x;
    if (idx < N)
        output[idx] = input[idx] * input[idx];
}

struct CallbackData {           // must stay valid until the callback has run
    const float* output;
    int N;
    double checksum;
};

// Runs on a CPU thread of the CUDA runtime once everything before it in the stream is done.
// Do not call CUDA API functions from here.
void CUDART_CB consumerCallback(void* userData) {
    CallbackData* data = static_cast<CallbackData*>(userData);
    double sum = 0.0;
    for (int i = 0; i < data->N; i++)
        sum += data->output[i];
    data->checksum = sum;
}

__global__ void vectorAddKernel(const float* A, const float* B, float* C, int N) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i < N) {
        C[i] = A[i] + B[i];
    }
}

int main() {
    // (1) H2D → kernel → D2H → CPU callback, all in one stream
    const int N = 1 << 22;
    const size_t bytes = N * sizeof(float);
    float *h_input;
    float *h_output;
    cudaHostAlloc((void**)&h_input, bytes, cudaHostAllocDefault);    // pinned memory, same as cudaMallocHost
    cudaHostAlloc((void**)&h_output, bytes, cudaHostAllocDefault);
    for (int i = 0; i < N; i++)
        h_input[i] = (float)(i % 10);
    float *d_input;
    float *d_output;
    cudaMalloc((void**)&d_input, bytes);
    cudaMalloc((void**)&d_output, bytes);
    cudaStream_t stream;
    cudaStreamCreate(&stream);
    CallbackData cb = {h_output, N, 0.0};

    cudaMemcpyAsync(d_input, h_input, bytes, cudaMemcpyHostToDevice, stream);
    producerKernel<<<(N + 255) / 256, 256, 0, stream>>>(d_input, d_output, N);
    cudaMemcpyAsync(h_output, d_output, bytes, cudaMemcpyDeviceToHost, stream);
    cudaLaunchHostFunc(stream, consumerCallback, &cb);              // the CPU consumer, queued after the copy

    uint64_t cpuWork = 0;                                            // unrelated CPU work meanwhile
    for (uint64_t i = 0; i < 20000000ULL; i++)
        cpuWork = cpuWork * 1664525ULL + i + 1013904223ULL;

    cudaStreamSynchronize(stream);                                   // wait only when the result is needed
    // squares of 0..9 sum to 285: N/10 = 419430 full groups, plus a tail of N%10 = 4 elements (0+1+4+9 = 14)
    printf("callback checksum = %.0f (expected 119537564; CPU work %llu)\n", cb.checksum, (unsigned long long)(cpuWork & 0xff));

    // (2) unified memory: no explicit copies; the CPU writes, the GPU computes, the CPU reads
    const int M = 1 << 20;
    float *A;
    float *B;
    float *C;
    cudaMallocManaged((void**)&A, M * sizeof(float));
    cudaMallocManaged((void**)&B, M * sizeof(float));
    cudaMallocManaged((void**)&C, M * sizeof(float));
    for (int i = 0; i < M; i++) {
        A[i] = 1.0f;
        B[i] = 2.0f;
    }
    vectorAddKernel<<<(M + 255) / 256, 256>>>(A, B, C, M);
    cudaDeviceSynchronize();                                         // required before the CPU reads C
    printf("managed: C[0] = %g, C[M-1] = %g (expected 3)\n", C[0], C[M - 1]);
    printf("(%s)\n", cudaGetErrorString(cudaGetLastError()));

    cudaStreamDestroy(stream);
    cudaFree(d_input);
    cudaFree(d_output);
    cudaFreeHost(h_input);
    cudaFreeHost(h_output);
    cudaFree(A);
    cudaFree(B);
    cudaFree(C);
}
