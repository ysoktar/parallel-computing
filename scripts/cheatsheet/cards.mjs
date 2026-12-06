// Content of the final cheat sheet (site/final-cheatsheet.html and its English twin).
// One entry per card, numbered by position: FRONT is printed side 1, BACK side 2.
// Each side must fit one A4 page: check with the verify-site skill's cheatsheet-fit
// (scrollHeight <= 1121 at 794 px) in both languages after any edit.
// Rebuild with: npm run cheatsheet
const same = (s) => ({ tr: s, en: s });

export const FRONT = [
  {
    title: {
      tr: `İndeks, grid, warp`,
      en: `Index, grid, warp` },
    code: {
      tr: `col = blockIdx.x*blockDim.x + threadIdx.x
row = blockIdx.y*blockDim.y + threadIdx.y
if (row < H && col < W) {
    A[row*W + col] = ...;
}
grid = ((W+bx-1)/bx, (H+by-1)/by)
her eksen ceil(veri/blok); 3D: +(D+bz-1)/bz
id = tx + ty*bdx + tz*bdx*bdy   (blok içi)
warp = id/32     lane = id%32
16x16 blokta warp = 2 satır (x en hızlı)`,
      en: `col = blockIdx.x*blockDim.x + threadIdx.x
row = blockIdx.y*blockDim.y + threadIdx.y
if (row < H && col < W) {
    A[row*W + col] = ...;
}
grid = ((W+bx-1)/bx, (H+by-1)/by)
per axis ceil(data/block); 3D: +(D+bz-1)/bz
id = tx + ty*bdx + tz*bdx*bdy   (in block)
warp = id/32     lane = id%32
16x16 block: warp = 2 rows (x fastest)` },
    note: {
      tr: `Blok = CTA = thread block; ≤ 1024 thread, warp hep tek blokta. Bloğun warp'ları aynı anda çalışmak zorunda değil. Kısmi warp tam yer kaplar (48 thr = 2 warp).`,
      en: `Block = CTA = thread block; ≤ 1024 threads, a warp never spans blocks. A block's warps need not run at the same time. A partial warp takes a full slot (48 thr = 2 warps).` } },
  {
    title: {
      tr: `Host iskeleti, launch`,
      en: `Host skeleton, launch` },
    code: {
      tr: `cudaMalloc((void**)&d, bytes);   // BAYT
cudaMemcpy(d, h, bytes, H2D);
dim3 block(16, 16);
dim3 grid((W+15)/16, (H+15)/16);
cudaGetLastError();           // önce temizle
k<<<grid, block, shmB, stream>>>(...);
e1 = cudaGetLastError();      // launch
e2 = cudaDeviceSynchronize(); // çalışma
cudaMemcpy(h, d, bytes, D2H);
cudaFree(d);`,
      en: `cudaMalloc((void**)&d, bytes);   // BYTES
cudaMemcpy(d, h, bytes, H2D);
dim3 block(16, 16);
dim3 grid((W+15)/16, (H+15)/16);
cudaGetLastError();           // clear first
k<<<grid, block, shmB, stream>>>(...);
e1 = cudaGetLastError();      // launch
e2 = cudaDeviceSynchronize(); // run time
cudaMemcpy(h, d, bytes, D2H);
cudaFree(d);` },
    note: {
      tr: `H2D = cudaMemcpyHostToDevice. e1: konfigürasyon hatası, e2: kernel çalışırken oluşan hata. __global__: host çağırır, GPU'da çalışır, void döner. Launch asenkron: süre ölçmeden önce senkronize et.`,
      en: `H2D = cudaMemcpyHostToDevice. e1: configuration error, e2: error while the kernel ran. __global__: called by the host, runs on the GPU, returns void. Launches are asynchronous: synchronize before timing.` } },
  {
    wide: true,
    title: {
      tr: `Kaynak hesabı: GRID toplamı ≠ SM'ye sığan`,
      en: `Resources: GRID total ≠ what fits on an SM` },
    code: {
      tr: `thr/blok = bx*by*bz   warp/blok = ceil(thr/32)   blok = gx*gy*gz   toplam warp = blok*warp/blok
blok/SM = min( thr/SM ÷ thr/blok,  warp/SM ÷ warp/blok,  maxBlok/SM,
               reg/SM ÷ (reg/thr * thr/blok),  shm/SM ÷ shm/blok )
occupancy = blok/SM * warp/blok / warp/SM      dalga = ceil(toplam blok / (blok/SM * SM sayısı))
warp/SM = thr/SM/32: 768->24  1024->32  1536->48  2048->64    fazla reg -> spill (DRAM)`,
      en: `thr/blk = bx*by*bz   warps/blk = ceil(thr/32)   blocks = gx*gy*gz   total warps = blocks*warps/blk
blocks/SM = min( thr/SM ÷ thr/blk,  warps/SM ÷ warps/blk,  maxBlocks/SM,
                 reg/SM ÷ (reg/thr * thr/blk),  shm/SM ÷ shm/blk )
occupancy = blocks/SM * warps/blk / warps/SM      waves = ceil(blocks / (blocks/SM * SMs))
warps/SM = thr/SM/32: 768->24  1024->32  1536->48  2048->64    extra regs -> spill (DRAM)` },
    note: {
      tr: `Donanım sınırları soruda verilir (ezber yok). Her bölmede taban al, en küçüğü kazanır. Örnek: 256 thr, 40 reg, 8 KB; SM 2048/64/32/64K/64KB → reg 6 blok → %75.`,
      en: `Hardware limits are given in the question (no memorizing). Floor every division; the smallest wins. Example: 256 thr, 40 regs, 8 KB; SM 2048/64/32/64K/64KB → regs 6 blocks → 75%.` } },
  {
    title: {
      tr: `Değişken nerede, kim erişir?`,
      en: `Where a variable lives, who can reach it` },
    code: {
      tr: `bildirim      bellek   kapsam
int x;        reg      thread (~1 çevrim)
float a[N];   local    thread (DRAM)
__shared__    shared   blok (on-chip)
__device__    global   grid + host
cudaMalloc    global   grid + host
__constant__  constant grid, salt oku`,
      en: `declaration   memory   scope
int x;        reg      thread (~1 cycle)
float a[N];   local    thread (DRAM)
__shared__    shared   block (on-chip)
__device__    global   grid + host
cudaMalloc    global   grid + host
__constant__  constant grid, read-only` },
    note: {
      tr: `Kaç değer: threadIdx blokta farklı; blockIdx blokta aynı; blockDim, gridDim tek. Kaç kopya: yerel thread başına, shared blok başına. <<<(4,2),(16,8)>>>: local 1024, shared 8 kopya.`,
      en: `How many values: threadIdx differs in a block; blockIdx same in a block; blockDim, gridDim one value. Copies: local per thread, shared per block. <<<(4,2),(16,8)>>>: 1024 local, 8 shared copies.` } },
  {
    title: same(`Tiled matmul (T×T)`),
    code: same(`__shared__ float Ms[T][T];
__shared__ float Ns[T][T];
int Row = by*T + ty;
int Col = bx*T + tx;
float sum = 0;
for (int m = 0; m < W/T; m++) {
    Ms[ty][tx] = M[Row*W + m*T + tx];
    Ns[ty][tx] = N[(m*T + ty)*W + Col];
    __syncthreads();
    for (int k = 0; k < T; k++) {
        sum += Ms[ty][k] * Ns[k][tx];
    }
    __syncthreads();
}
P[Row*W + Col] = sum;`),
    note: {
      tr: `1. sync: karo dolsun. 2. sync: herkes bitirmeden karo ezilmesin.`,
      en: `1st sync: the tile is full. 2nd sync: nobody overwrites the tile while others still read it.` } },
  {
    title: {
      tr: `Bariyer, tiling sayıları`,
      en: `Barriers, tiling numbers` },
    code: {
      tr: `__syncthreads(): sadece blok içi;
bloktaki HERKES ulaşmalı
if içinde / erken return = TANIMSIZ
bloklar arası: kernel sınırı / atomic

CGMA = FLOP / global erişim
naive 1  ->  tiled T
FLOP/B = CGMA/4 ; roofline:
GFLOPS = min(tepe, FLOP/B * BW)
kırılma = tepe / BW (G80 4,25)
okuma: naive 2W^3, tiled 2W^3/T
faz = W/T; shared = 2*T*T*4 B
BXxBY: azalma 2*BX*BY/(BX+BY)
stencil R: (B+2R) okuma / B çıktı`,
      en: `__syncthreads(): block only;
EVERY thread of the block must reach it
inside if / early return = UNDEFINED
across blocks: kernel boundary / atomic

CGMA = FLOP / global access
naive 1  ->  tiled T
FLOP/B = CGMA/4 ; roofline:
GFLOPS = min(peak, FLOP/B * BW)
ridge = peak / BW (G80 4.25)
reads: naive 2W^3, tiled 2W^3/T
phases = W/T; shared = 2*T*T*4 B
BXxBY: reduction 2*BX*BY/(BX+BY)
stencil R: (B+2R) reads / B outputs` },
    note: {
      tr: `G80: 86,4 GB/s / 4 = 21,6 G float/s → naive 21,6 GFLOPS (%6), T = 16 → 345,6.`,
      en: `G80: 86.4 GB/s / 4 = 21.6 G floats/s → naive 21.6 GFLOPS (6%), T = 16 → 345.6.` } },
  {
    title: same(`Warp divergence`),
    code: {
      tr: `warp w = id 32w .. 32w+31
warp içinde hem T hem F -> iki dal
SIRAYLA, her geçişte o dal aktif
verim = aktif / (geçiş * 32)

128 thr (4 warp):
t%2      -> 4 warp (16/16)
t<40     -> 1 warp (8/24)
t/32==k  -> 0
t%32<20  -> 4 warp (20/12)
16x16 blok: tx<8 -> 8, ty<8 -> 0
N=100000, blok 256: son blok
99840.., 160 = 5*32 -> 0 warp`,
      en: `warp w = id 32w .. 32w+31
T and F inside one warp -> both paths
IN TURN, only that path active
efficiency = active / (passes * 32)

128 thr (4 warps):
t%2      -> 4 warps (16/16)
t<40     -> 1 warp (8/24)
t/32==k  -> 0
t%32<20  -> 4 warps (20/12)
16x16 block: tx<8 -> 8, ty<8 -> 0
N=100000, block 256: last block
99840.., 160 = 5*32 -> 0 warps` },
    note: {
      tr: `Farklı warp'ların farklı dala gitmesi divergence değil. Kısa dallar predication ile maskelenir.`,
      en: `Different warps taking different paths is not divergence. Short branches are masked with predication.` } },
  {
    wide: true,
    title: {
      tr: `Sık tuzaklar`,
      en: `Common traps` },
    code: {
      tr: `x'i satır yapmak -> coalescing biter            grid-stride: ceil(N/(gx*bx)) tur
cudaMalloc'a eleman sayısı (BAYT!)              bariyer yarışı önlemez -> atomicAdd
ikinci __syncthreads()'i unutmak                atomicAdd çıktısı önce 0
if içinde bariyer                               cudaMemcpy kernel'i bekler
pitch bayt: float* + r*pitch yanlış             hata: launch + sync ikisini kontrol
shfl_down dışı = kendi değeri, 0 değil          stream: pageable bellek -> örtüşme yok`,
      en: `making x the row -> no coalescing               grid-stride: ceil(N/(gx*bx)) passes
element count to cudaMalloc (BYTES!)            barriers do not stop races -> atomicAdd
forgetting the 2nd __syncthreads()              set the atomicAdd output to 0 first
a barrier inside if                             cudaMemcpy waits for the kernel
pitch is bytes: float* + r*pitch wrong          errors: check launch AND sync
shfl_down outside = own value, not 0            streams: pageable memory -> no overlap` },
    note: same(``) },
];

export const BACK = [
  {
    title: same(`Coalescing (global)`),
    code: {
      tr: `32 B hizalı segment; adres a(t)
segment = farklı floor(a(t)/32) sayısı
verim = istenen / (32 * segment)
float a[s*i]: s=1 -> 4  s=2 -> 8
  s=4 -> 16   s>=8 -> 32 (%12,5)
a[i+1] -> 5   a[0] -> 1 (yayın)
AoS {x,y,z}.x -> 12 seg (%33); SoA %100
threadIdx.x çarpansız ve EN SAĞDA
pitch = ceil(satırB/256)*256  (BAYT)
(float*)((char*)p + r*pitch) + c`,
      en: `32 B aligned segments; address a(t)
segments = count of distinct floor(a(t)/32)
efficiency = wanted / (32 * segments)
float a[s*i]: s=1 -> 4  s=2 -> 8
  s=4 -> 16   s>=8 -> 32 (12.5%)
a[i+1] -> 5   a[0] -> 1 (broadcast)
AoS {x,y,z}.x -> 12 segs (33%); SoA 100%
threadIdx.x with no factor, RIGHTMOST
pitch = ceil(rowB/256)*256  (BYTES)
(float*)((char*)p + r*pitch) + c` },
    note: {
      tr: `Zaman grafiği: süre ∝ taşınan segment. offsetCopy: offset 8'in katı → 4 seg (1×), diğerleri 5 seg (1,25×); dipler arası periyot × eleman boyu = segment boyu (8 × 4 B = 32 B). strideCopy: süre ∝ min(32, 4s)/4 → s=2: 2×, s=4: 4×, s ≥ 8: 8× (düzleşir).`,
      en: `Timing graph: time ∝ segments moved. offsetCopy: offset a multiple of 8 → 4 seg (1×), others 5 seg (1.25×); period between dips × element size = segment size (8 × 4 B = 32 B). strideCopy: time ∝ min(32, 4s)/4 → s=2: 2×, s=4: 4×, s ≥ 8: 8× (flattens).` } },
  {
    title: {
      tr: `Bank conflict, shared transpose`,
      en: `Bank conflicts, shared transpose` },
    code: {
      tr: `bank = (bayt/4) % 32 = indeks % 32
aynı bank: farklı adres conflict, aynı yayın
s[k*t]: derece = EBOB(k, 32); k tek -> yok
tile[32][32] sütun -> 32-yollu; [32][33] -> yok
__shared__ float tile[32][33];
int x = bx*32 + tx;
int y = by*32 + ty;
#pragma unroll
for (int j = 0; j < 32; j += 8)
    tile[ty+j][tx] = in[(y+j)*N + x];
__syncthreads();
x = by*32 + tx;      // bx ile by yer değişir
y = bx*32 + ty;
#pragma unroll
for (int j = 0; j < 32; j += 8)
    out[(y+j)*N + x] = tile[tx][ty+j];`,
      en: `bank = (byte/4) % 32 = index % 32
same bank: other word conflict, same broadcast
s[k*t]: degree = gcd(k, 32); odd k -> none
tile[32][32] column -> 32-way; [32][33] -> none
__shared__ float tile[32][33];
int x = bx*32 + tx;
int y = by*32 + ty;
#pragma unroll
for (int j = 0; j < 32; j += 8)
    tile[ty+j][tx] = in[(y+j)*N + x];
__syncthreads();
x = by*32 + tx;      // bx and by swap
y = bx*32 + ty;
#pragma unroll
for (int j = 0; j < 32; j += 8)
    out[(y+j)*N + x] = tile[tx][ty+j];` },
    note: {
      tr: `tx en sağda → iki global erişim de coalesced; sütun erişimi shared'da. Blok (32,8): her thread 4 satır (j = 0, 8, 16, 24).`,
      en: `tx rightmost → both global accesses coalesced; column read in shared. Block (32,8): 4 rows per thread (j = 0, 8, 16, 24).` } },
  {
    wide: true,
    title: same(`Reduction (Lecture 8)`),
    code: {
      tr: `Tanım: dizi->tek değer; birleşmeli, değişmeli, birimli (+:0 *:1 max:-inf); log2N adım, N-1 işlem
Simple: i=2t, stride 1,2,4..; if (t % stride == 0)  -> W = N/64 warp: 6W-1 warp-adımı (N=256: 23)
Convergent: i=t, stride B..1; if (t < stride) -> aktifler ardışık, coalesced; son 5 adım 1 warp
Segment: N/(2B) blok, seg = 2*B*blockIdx.x;  coarsening C: N/(C*2B) blok, önce seri for`,
      en: `array -> one value; associative, commutative, identity (+:0, *:1, max:-inf); log2N steps, N-1 ops
Simple: i=2t, stride 1,2,4..; if (t % stride == 0)  -> W = N/64 warps: 6W-1 warp-steps (N=256: 23)
Convergent: i=t, stride B..1; if (t < stride) -> contiguous, coalesced; last 5 steps 1 warp
Segmented: N/(2B) blocks, seg = 2*B*blockIdx.x;  coarsening C: N/(C*2B) blocks, serial for first` },
    note: {
      tr: `Ağaç: üstte N değer; her seviyede çiftleri topla, sonuç soldakine. Simple: x[i] += x[i+s], i 2s'nin katı (0+1, 2+3 … → 0+2, 4+6 … → 0+4). Convergent: x[t] += x[t+s], t < s, s = N/2 … 1 (0+4, 1+5 … → 0+2, 1+3 → 0+1). Sonuç x[0]. Shuffle: aynı convergent ağaç warp içinde, o = 16, 8, 4, 2, 1 (5 seviye), sonuç lane 0.`,
      en: `Tree: N values on top; at each level add the pairs, result to the left one. Simple: x[i] += x[i+s], i a multiple of 2s (0+1, 2+3 … → 0+2, 4+6 … → 0+4). Convergent: x[t] += x[t+s], t < s, s = N/2 … 1 (0+4, 1+5 … → 0+2, 1+3 → 0+1). Result x[0]. Shuffle: the same convergent tree inside a warp, o = 16, 8, 4, 2, 1 (5 levels), result in lane 0.` } },
  {
    title: same(`Shared reduction kernel`),
    code: same(`__shared__ float input_s[B];
int seg = 2*B*blockIdx.x;
int i = seg + threadIdx.x;
int t = threadIdx.x;
input_s[t] = in[i] + in[i + B];
for (int s = B/2; s >= 1; s /= 2) {
    __syncthreads();
    if (t < s) {
        input_s[t] += input_s[t + s];
    }
}
if (t == 0) {
    atomicAdd(out, input_s[0]);
}`),
    note: {
      tr: `Döngü başında tek sync yeter (vizede 2). out önce 0. atomicAdd: int, unsigned, float, double (CC 6.0+).`,
      en: `One sync at the loop top (midterm had 2). Zero out first. atomicAdd: int, unsigned, float, double (CC 6.0+).` } },
  {
    title: same(`Warp shuffle`),
    code: {
      tr: `mask: 32 bit, katılan lane'ler
  0xffffffff = hepsi
__shfl_sync(m,v,src)    src lane'den
__shfl_up_sync(m,v,d)   lane i-d
__shfl_down_sync(m,v,d) lane i+d
__shfl_xor_sync(m,v,x)  lane i^x
__ballot_sync(m,p): p doğru lane maskesi
for (int o = 16; o > 0; o /= 2) {
    v += __shfl_down_sync(m, v, o);
}
-> 5 adım, sonuç lane 0; xor -> herkes`,
      en: `mask: 32 bits, participating lanes
  0xffffffff = all
__shfl_sync(m,v,src)    from lane src
__shfl_up_sync(m,v,d)   lane i-d
__shfl_down_sync(m,v,d) lane i+d
__shfl_xor_sync(m,v,x)  lane i^x
__ballot_sync(m,p): mask of lanes with p
for (int o = 16; o > 0; o /= 2) {
    v += __shfl_down_sync(m, v, o);
}
-> 5 steps, result in lane 0; xor -> all` },
    note: {
      tr: `Shared/__syncthreads gerekmez; Kepler öncesi yok. Warp'lar arası: her warp'ın lane 0'ı → sdata[warpID] → __syncthreads() → warp 0 bu değerleri yine shuffle ile toplar → thread 0 atomicAdd.`,
      en: `No shared/__syncthreads needed; not before Kepler. Across warps: each warp's lane 0 → sdata[warpID] → __syncthreads() → warp 0 shuffles those values again → thread 0 atomicAdd.` } },
  {
    title: {
      tr: `Stream'ler (streams.cu)`,
      en: `Streams (streams.cu)` },
    code: {
      tr: `cudaMallocHost(&h, N*4);   // pinned
cudaStream_t st[4];
for (int i = 0; i < 4; i++)
    cudaStreamCreate(&st[i]);
for (int c = 0; c < N/CH; c++) {
    int s = c % 4;         // parça -> stream
    int o = c * CH;
    cudaMemcpyAsync(dI[s], h+o, B, H2D, st[s]);
    k<<<g, 256, 0, st[s]>>>(dI[s], dO[s]);
    cudaMemcpyAsync(r+o, dO[s], B, D2H, st[s]);
}
cudaDeviceSynchronize();   // 4 stream de biter`,
      en: `cudaMallocHost(&h, N*4);   // pinned
cudaStream_t st[4];
for (int i = 0; i < 4; i++)
    cudaStreamCreate(&st[i]);
for (int c = 0; c < N/CH; c++) {
    int s = c % 4;         // chunk -> stream
    int o = c * CH;
    cudaMemcpyAsync(dI[s], h+o, B, H2D, st[s]);
    k<<<g, 256, 0, st[s]>>>(dI[s], dO[s]);
    cudaMemcpyAsync(r+o, dO[s], B, D2H, st[s]);
}
cudaDeviceSynchronize();   // all 4 streams` },
    note: {
      tr: `Parça c → stream c % 4; stream başına tampon, aynı stream sıralı olduğu için tekrar kullanım güvenli.`,
      en: `Chunk c → stream c % 4; a buffer per stream, safe to reuse because one stream runs in order.` } },
  {
    title: {
      tr: `Stream zamanı, callback, managed`,
      en: `Stream timing, callback, managed` },
    code: {
      tr: `T_seri = H+K+D, alt sınır max(H,K,D)
k parça: h=H/k, c=K/k, d=D/k
T = h+c+d + (k-1)*max(h,c,d)
ör. 12/6/12 ms, k=3: 4+2+4+2*4 = 18
// CPU tüketici, D2H'den sonra sırada:
cudaLaunchHostFunc(s, fn, &data);
// ... GPU'dan bağımsız CPU işi ...
cudaStreamSynchronize(s); // callback da biter
// managed: CPU ve GPU'da tek pointer
cudaMallocManaged(&p, bytes);
k<<<g, b>>>(p);
cudaDeviceSynchronize();  // CPU okumadan önce`,
      en: `T_serial = H+K+D, lower bound max(H,K,D)
k chunks: h=H/k, c=K/k, d=D/k
T = h+c+d + (k-1)*max(h,c,d)
e.g. 12/6/12 ms, k=3: 4+2+4+2*4 = 18
// CPU consumer, queued after D2H:
cudaLaunchHostFunc(s, fn, &data);
// ... CPU work independent of the GPU ...
cudaStreamSynchronize(s); // waits for it too
// managed: one pointer on CPU and GPU
cudaMallocManaged(&p, bytes);
k<<<g, b>>>(p);
cudaDeviceSynchronize();  // before CPU reads` },
    note: {
      tr: `Aynı stream sıralı, farklılar örtüşür. Callback'te CUDA çağrısı yok; data callback bitene kadar yaşamalı.`,
      en: `Same stream: in order; different streams overlap. No CUDA calls in a callback; data must live until it ends.` } },
];
