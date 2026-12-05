// Final question types, CUDA streams: overlap the copy to the GPU, the kernel and the copy back by splitting the
// data into chunks and giving every chunk its own stream. Pinned host memory (cudaMallocHost) is required for
// cudaMemcpyAsync to be truly asynchronous. The same work is timed without streams and with nStreams streams.
#include <cstdio>
#include <cstdlib>

__global__ void work(const float* in, float* out, int n) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i < n) {
        float v = in[i];
        for (int k = 0; k < 64; k++)        // some arithmetic, so the kernel takes a measurable time
            v = v * 0.999f + 0.001f;
        out[i] = v;
    }
}

// usage: prog [nStreams]   (default 4)
int main(int argc, char** argv) {
    const int nStreams = argc > 1 ? atoi(argv[1]) : 4;
    const int n = 1 << 24;                          // 16 M floats = 64 MB
    const int chunk = n / nStreams;                 // elements per stream (n is a multiple of nStreams here)
    const size_t bytes = n * sizeof(float);
    const size_t chunkBytes = chunk * sizeof(float);

    float *h_in;
    float *h_out;
    cudaMallocHost((void**)&h_in, bytes);           // pinned (page-locked) host memory
    cudaMallocHost((void**)&h_out, bytes);
    for (int i = 0; i < n; i++)
        h_in[i] = 1.0f;
    float *d_in;
    float *d_out;
    cudaMalloc((void**)&d_in, bytes);
    cudaMalloc((void**)&d_out, bytes);

    cudaEvent_t t0, t1;
    cudaEventCreate(&t0);
    cudaEventCreate(&t1);
    float ms;

    // 1) without streams: copy everything, compute, copy everything back (one after the other)
    cudaEventRecord(t0);
    cudaMemcpy(d_in, h_in, bytes, cudaMemcpyHostToDevice);
    work<<<(n + 255) / 256, 256>>>(d_in, d_out, n);
    cudaMemcpy(h_out, d_out, bytes, cudaMemcpyDeviceToHost);
    cudaEventRecord(t1);
    cudaEventSynchronize(t1);
    cudaEventElapsedTime(&ms, t0, t1);
    printf("no streams:   %.2f ms\n", ms);

    // 2) nStreams streams: chunk i is copied in, processed and copied out in stream s[i]
    cudaStream_t* s = new cudaStream_t[nStreams];
    for (int i = 0; i < nStreams; i++)
        cudaStreamCreate(&s[i]);
    cudaEventRecord(t0);
    for (int i = 0; i < nStreams; i++) {
        int off = i * chunk;
        cudaMemcpyAsync(d_in + off, h_in + off, chunkBytes, cudaMemcpyHostToDevice, s[i]);
        work<<<(chunk + 255) / 256, 256, 0, s[i]>>>(d_in + off, d_out + off, chunk);
        cudaMemcpyAsync(h_out + off, d_out + off, chunkBytes, cudaMemcpyDeviceToHost, s[i]);
    }
    cudaDeviceSynchronize();                        // wait for all streams
    cudaEventRecord(t1);
    cudaEventSynchronize(t1);
    cudaEventElapsedTime(&ms, t0, t1);
    printf("%d streams:    %.2f ms (copies of one chunk overlap the kernels of others)\n", nStreams, ms);

    printf("h_out[0] = %g, h_out[n-1] = %g; %s\n", h_out[0], h_out[n - 1], cudaGetErrorString(cudaGetLastError()));
    for (int i = 0; i < nStreams; i++)
        cudaStreamDestroy(s[i]);
    delete[] s;
    cudaFreeHost(h_in);
    cudaFreeHost(h_out);
    cudaFree(d_in);
    cudaFree(d_out);
}
