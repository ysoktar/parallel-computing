// CPU-GPU async pipeline: pinned host memory + CUDA streams to overlap H2D, kernel, and D2H.
// Compile: nvcc -O2 stream_pipeline.cu -o stream_pipeline
#include <cstdio>
#include <cuda_runtime.h>

__global__ void scale_chunk(float *data, int count, float alpha) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i < count) data[i] *= alpha;
}

int main() {
    const int nStreams = 4;
    const int chunkSize = 1 << 14;
    const int total = nStreams * chunkSize;
    const size_t totalBytes = total * sizeof(float);
    const size_t chunkBytes = chunkSize * sizeof(float);

    float *h_buf = nullptr, *d_buf = nullptr;
    cudaMallocHost(&h_buf, totalBytes);
    cudaMalloc(&d_buf, totalBytes);
    for (int i = 0; i < total; ++i) h_buf[i] = 2.0f;

    cudaStream_t streams[nStreams];
    for (int s = 0; s < nStreams; ++s) cudaStreamCreate(&streams[s]);

    int threads = 256;
    int blocks = (chunkSize + threads - 1) / threads;
    for (int s = 0; s < nStreams; ++s) {
        int off = s * chunkSize;
        cudaMemcpyAsync(d_buf + off, h_buf + off, chunkBytes, cudaMemcpyHostToDevice, streams[s]);
        scale_chunk<<<blocks, threads, 0, streams[s]>>>(d_buf + off, chunkSize, 3.0f);
        cudaMemcpyAsync(h_buf + off, d_buf + off, chunkBytes, cudaMemcpyDeviceToHost, streams[s]);
    }

    for (int s = 0; s < nStreams; ++s) {
        cudaStreamSynchronize(streams[s]);
        cudaStreamDestroy(streams[s]);
    }

    printf("first=%.1f last=%.1f\n", h_buf[0], h_buf[total - 1]);
    cudaFree(d_buf);
    cudaFreeHost(h_buf);
    return 0;
}
