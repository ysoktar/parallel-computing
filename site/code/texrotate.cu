// Page 6.4, texture memory: the texRotate.cu example from class, without OpenCV. A synthetic 32×32 image (a white
// vertical bar) is put in a CUDA array, read through a texture object with normalised coordinates, wrap addressing and
// bilinear filtering, and rotated by 0.5 rad. The result is printed as ASCII art.
#include <cstdio>

__global__ void transformKernel(float* output, cudaTextureObject_t texObj, int width, int height, float theta) {
    unsigned int x = blockIdx.x * blockDim.x + threadIdx.x;
    unsigned int y = blockIdx.y * blockDim.y + threadIdx.y;
    if (x < width && y < height) {
        float u = x / (float)width - 0.5f;          // coordinates centred on the middle of the image
        float v = y / (float)height - 0.5f;
        float tu = u * cosf(theta) - v * sinf(theta) + 0.5f;   // rotate, then move back to [0, 1)
        float tv = v * cosf(theta) + u * sinf(theta) + 0.5f;
        output[y * width + x] = tex2D<float>(texObj, tu, tv);   // fractional coordinates: the hardware interpolates
    }
}

int main() {
    const int width = 32;
    const int height = 32;
    float img[width * height];
    for (int y = 0; y < height; y++)
        for (int x = 0; x < width; x++)
            img[y * width + x] = (x >= 14 && x <= 17) ? 1.0f : 0.0f;   // columns 14–17 white

    // Host: 1) allocate CUDA array  2) copy data  3) resDesc  4) texDesc  5) create texture object
    cudaChannelFormatDesc ch = cudaCreateChannelDesc(32, 0, 0, 0, cudaChannelFormatKindFloat);   // one 32-bit float per texel
    cudaArray_t cuArray;
    cudaMallocArray(&cuArray, &ch, width, height);
    cudaMemcpy2DToArray(cuArray, 0, 0, img, width * sizeof(float), width * sizeof(float), height, cudaMemcpyHostToDevice);

    cudaResourceDesc resDesc = {};
    resDesc.resType = cudaResourceTypeArray;
    resDesc.res.array.array = cuArray;
    cudaTextureDesc texDesc = {};
    texDesc.addressMode[0] = cudaAddressModeWrap;   // outside [0, 1) wraps around, in x ...
    texDesc.addressMode[1] = cudaAddressModeWrap;   // ... and in y
    texDesc.filterMode = cudaFilterModeLinear;      // bilinear interpolation for free
    texDesc.readMode = cudaReadModeElementType;
    texDesc.normalizedCoords = 1;                   // coordinates in [0, 1)
    cudaTextureObject_t texObj = 0;
    cudaCreateTextureObject(&texObj, &resDesc, &texDesc, NULL);

    float* output;
    cudaMalloc((void**)&output, sizeof img);
    dim3 block(16, 16);
    dim3 grid((width + 15) / 16, (height + 15) / 16);
    transformKernel<<<grid, block>>>(output, texObj, width, height, 0.5f);
    float out[width * height];
    cudaMemcpy(out, output, sizeof out, cudaMemcpyDeviceToHost);

    const char* shades = " .:-=+*#%@";              // 0 → ' ', 1 → '@'
    for (int y = 0; y < height; y += 2) {           // every other row, so the picture is not too tall
        for (int x = 0; x < width; x++) {
            int s = (int)(out[y * width + x] * 9.99f);
            putchar(shades[s < 0 ? 0 : s > 9 ? 9 : s]);
        }
        putchar('\n');
    }
    printf("(%s)\n", cudaGetErrorString(cudaGetLastError()));
    cudaDestroyTextureObject(texObj);
    cudaFreeArray(cuArray);
    cudaFree(output);
}
