// Lab page: print what one chosen thread sees (its row, column, warp and the element of P it writes).
// Change the condition in the kernel or the launch in main() to check any index question.
#include <cstdio>

__global__ void who(int width) {
    int col = blockIdx.x * blockDim.x + threadIdx.x;   // x gives the column
    int row = blockIdx.y * blockDim.y + threadIdx.y;   // y gives the row
    int id  = threadIdx.y * blockDim.x + threadIdx.x;  // linear id inside the block → warp = id / 32
    if (blockIdx.x == 2 && blockIdx.y == 1 && threadIdx.x == 5 && threadIdx.y == 10)
        printf("row=%d col=%d warp=%d P[%d]\n", row, col, id / 32, row * width + col);
}

int main() {
    dim3 grid(3, 3);                 // gridDim  = (3, 3, 1): 3 × 3 blocks
    dim3 block(8, 32);               // blockDim = (8, 32, 1): 256 threads, P is 96 rows × 24 columns
    who<<<grid, block>>>(24);
    cudaDeviceSynchronize();   // kernels are asynchronous: wait to see the output
}
