# STRUCTURED AUDIT DOCUMENT FOR QUANTUM SDK

This document captures the complete mathematical, structural, and algorithmic specification of the Quantum SDK as provided in the reference. It is exhaustive, non-summarized, and intended to be the sole source for implementation verification.

---

## 1. MATHEMATICAL INVARIANTS

### 1.1 State Vector Simulation
- **State Space**: |ψ⟩ ∈ ℂ^(2^n), represented as a dense vector of Complex64 values (f32 real + f32 imaginary).
- **Normalization Invariant**: ⟨ψ|ψ⟩ = 1 ⇔ Σ_i |ψ[i]|² = 1.0 (must hold after every gate application).
- **1-Qubit Gate Application**:
  - Let `q` be target qubit (0-indexed, LSB = qubit 0).
  - `block = 2^(q+1)`, `stride = 2^q`.
  - For `base` in `0..2^n` step `block`:
    - For `offset` in `0..stride`:
      - `i0 = base + offset`
      - `i1 = i0 + stride`
      - `[ψ[i0], ψ[i1]]^T ← U · [ψ[i0], ψ[i1]]^T`
- **2-Qubit Gate Application** (targets `q1 < q2`):
  - `block = 2^(q2+1)`, `stride1 = 2^q1`, `stride2 = 2^q2`
  - For `base` in `0..2^n` step `block`:
    - For `offset1` in `0..stride1`:
      - For `offset2` in `0..stride2`:
        - `i00 = base + offset1 + offset2*0`
        - `i01 = base + offset1 + offset2*stride1`
        - `i10 = base + offset1 + stride2 + offset2*0`
        - `i11 = base + offset1 + stride2 + offset2*stride1`
        - Gather: `[ψ[i00], ψ[i01], ψ[i10], ψ[i11]]`
        - Apply 4x4 matrix `U` (column-major)
        - Scatter result back
- **3-Qubit Gate Application** (targets `q1 < q2 < q3`):
  - Gather 8 amplitudes using bitmask: for each `base` in `0..2^n` step `2^(q3+1)`:
    - For `i` in `0..7`:
      - `bit0 = (i >> 0) & 1`, `bit1 = (i >> 1) & 1`, `bit2 = (i >> 2) & 1`
      - `offset = bit0*2^q1 + bit1*2^q2 + bit2*2^q3`
      - `index = base + offset`
  - Apply 8x8 matrix, scatter similarly.
- **Morton-Order Layout**: Index `i` is stored at bit-interleaved position: `morton(i) = spread_bits(i)`, where `spread_bits` inserts zeros between bits of `i` (e.g., `i = b2 b1 b0 → b2 0 b1 0 b0`). Access uses `morton^{-1}(index)` for logical-to-physical mapping.

### 1.2 Gate Expansion (n-qubit space)
Given gate matrix `G ∈ ℂ^(2^k × 2^k)`, target qubits `T = [t0, t1, ..., t_{k-1}]` (sorted ascending), total qubits `n`:
```
expand_gate(G, T, n):
  U = zero matrix ℂ^(2^n × 2^n)
  for input_index in 0..2^n - 1:
    idx = 0
    for j in 0..k-1:
      bit = (input_index >> T[j]) & 1
      idx |= (bit << j)   // k-bit index into G
    for j in 0..2^k - 1:
      amp = G[j][idx]     // column-major: G[row][col]
      output_index = input_index
      for l in 0..k-1:
        bit = (j >> l) & 1
        output_index = (output_index & ~(1 << T[l])) | (bit << T[l])
      U[output_index][input_index] += amp
```
**Invariant**: `U` must be unitary if `G` is unitary.  
**Note**: Implementation uses sparse accumulation; only non-zero `G[j][idx]` contribute.

### 1.3 Circuit DAG
- **Nodes**: Each operation (gate, measure, barrier, etc.) is a node.
- **Edges**: Directed edge from node `A` to node `B` iff `B` reads a qubit written by `A` (true data dependency).
- **qubit_last_write[q]**: Index of last node that wrote qubit `q` (initialized to -1).
- **Invariant**: The DAG must be acyclic. A cycle implies a logical contradiction (e.g., gate depending on its own future output).
- **Topological Sort (Kahn’s)**:
  - Compute in-degree for each node (number of incoming edges).
  - Queue all nodes with in-degree 0.
  - While queue not empty:
    - Pop node `n`, add to order.
    - For each neighbor `m` of `n`:
      - Decrement in-degree[m]; if 0, enqueue `m`.
  - If output order size < total nodes → cycle detected (invalid circuit).

### 1.4 Rewrite System (Term Rewriting)
Rules applied until fixpoint (no more matches):
- **Fusion**: `U(q) · V(q) → (U·V)(q)` for adjacent single-qubit gates on same wire `q`.
  - Precondition: Gates are adjacent in time on wire `q`, no intervening operations on `q`.
  - Action: Replace with single gate whose matrix is matrix product `U·V` (note: order matters; left-to-right in time → right-multiplication in matrix).
- **Commutation**: `U(q) · V(r) → V(r) · U(q)` if `{q} ∩ {r} = ∅`.
  - Precondition: Gates act on disjoint qubit sets.
  - Action: Swap order in DAG (requires updating dependencies).
- **Cancellation**: `U · U† → I` for inverse pairs:
  - `X·X`, `Y·Y`, `Z·Z`, `H·H`, `S·S†`, `T·T†`, `CX·CX`, `CZ·CZ`, `SWAP·SWAP`
  - Precondition: Two adjacent gates are exact inverses (matrix equality up to global phase).
  - Action: Remove both nodes; reconnect predecessors to successors.
- **Identity**: `H·Z·H → X` (and similar Clifford identities: `H·X·H = Z`, `S·Z·S† = Z`, etc.)
  - Precondition: Exact sequence match.
  - Action: Replace triple with single gate `X`.

**Invariant**: Rewrite preserves unitary semantics (up to global phase).  
**Note**: Global phase is ignored in all rewrite rules (SDK is projective).

### 1.5 KAK Decomposition (Two-Qubit Synthesis)
For `U ∈ SU(4)` (det(U) = 1), decompose as:
```
U = (A₁ ⊗ A₂) · exp(i(θ_x·XX + θ_y·YY + θ_z·ZZ)) · (B₁ ⊗ B₂)
```
where `A₁, A₂, B₁, B₂ ∈ SU(2)`, `θ_x, θ_y, θ_z ∈ [0, π/4]`, and:
- `XX = σ_x ⊗ σ_x`, `YY = σ_y ⊗ σ_y`, `ZZ = σ_z ⊗ σ_z`
- Pauli matrices: `σ_x = [[0,1],[1,0]]`, `σ_y = [[0,-i],[i,0]]`, `σ_z = [[1,0],[0,-1]]`

**Algorithm**:
1. **Magic Basis Transformation**:
   - Define magic basis states:
     ```
     |m0⟩ = (|00⟩ + i|11⟩)/√2
     |m1⟩ = (|01⟩ + i|10⟩)/√2
     |m2⟩ = (|00⟩ - i|11⟩)/√2
     |m3⟩ = (|01⟩ - i|10⟩)/√2
     ```
   - Transformation matrix `M_basis` (4x4, unitary) whose columns are `|m0⟩, |m1⟩, |m2⟩, |m3⟩`.
   - Compute `M = U^T · U` (note: transpose, not conjugate transpose).
   - Transform: `M_magic = M_basis† · M · M_basis`
2. **Eigendecomposition**:
   - `M_magic` is real symmetric → eigenvalues `λ_0, λ_1, λ_2, λ_3 ∈ ℝ`.
   - Since `U ∈ SU(4)`, `λ_i = e^{iφ_i}` with `Σ φ_i = 0 mod 2π` and `φ_i ∈ [-π, π]`.
   - Set `θ_j = |φ_j| / 2` (sorted descending: `θ_x ≥ θ_y ≥ θ_z ≥ 0`).
   - **Invariant**: `θ_x + θ_y + θ_z ≤ π/2` and each `θ_j ∈ [0, π/4]`.
3. **Recover Local Rotations**:
   - Compute `U_cartan = exp(-i(θ_x·XX + θ_y·YY + θ_z·ZZ))`
   - Compute `A = U · U_cartan†`
   - Perform SVD: `A = (A₁ ⊗ A₂) · Σ · (B₁† ⊗ B₂†)` (but since `A ∈ SU(4)` and we factored out Cartan, `Σ = I`)
   - Actually: `A = (A₁ ⊗ A₂) · K · (B₁† ⊗ B₂†)` where `K` is diagonal; but in magic basis, it simplifies to:
     - `A₁ ⊗ A₂ = U · (B₁ ⊗ B₂)† · U_cartan†`
   - Standard method: Compute `U_u = U · (σ_y ⊗ σ_y)`, then `U_u = (A₁ ⊗ A₂) · D · (B₁ ⊗ B₂)` where `D` is diagonal from eigenvalues.
   - **Exact Step**: After eigendecomp of `M_magic`, get eigenvectors `v_0, v_1, v_2, v_3`. Form matrix `V = [v_0 v_1 v_2 v_3]`. Then:
     - `B₁ ⊗ B₂ = M_basis · V · diag(1, e^{i(θ_x+θ_y-θ_z)}, e^{i(θ_x-θ_y+θ_z)}, e^{i(-θ_x+θ_y+θ_z)}) · M_basis†`
     - `A₁ ⊗ A₂ = U · (B₁ ⊗ B₂)† · exp(-i(θ_x·XX + θ_y·YY + θ_z·ZZ))`
   - Extract `A₁, A₂, B₁, B₂` via partial trace or direct decomposition (see below).
- **Extracting Single-Qubit Gates**:
  - For matrix `M ∈ SU(4)` representing `A₁ ⊗ A₂`:
    - `A₁ = partial_trace_over_second(M)` → 2x2 matrix, then project to SU(2) (divide by sqrt(det)).
    - Similarly `A₂ = partial_trace_over_first(M)`.
    - Or: `A₁[i][j] = Σ_k M[2i+k][2j+k]` for `i,j,k∈{0,1}`, then normalize.

**Invariants**:
- `det(U) = 1` (input must be in SU(4); if not, factor out global phase: `U = e^{iα} U'`, `U' ∈ SU(4)`).
- `θ_x, θ_y, θ_z ∈ [0, π/4]` and `θ_x ≥ θ_y ≥ θ_z`.
- `A₁, A₂, B₁, B₂ ∈ SU(2)` (det = 1, unitary).
- Reconstructed `U_rec = (A₁⊗A₂)·exp(i(...))·(B₁⊗B₂)` must satisfy `‖U - U_rec‖_F < ε` (Frobenius norm).

### 1.6 Ross-Selinger Algorithm (Single-Qubit Synthesis)
Goal: Approximate `U ∈ SU(2)` to precision `ε` using gates from `{H, T}` (where `T = diag(1, e^{iπ/4})`, `H = (1/√2)[[1,1],[1,-1]]`).

**Mathematical Foundation**:
- Any `U ∈ SU(2)` can be written as `U = e^{iα} R_z(β) R_y(γ) R_z(δ)` (ZYZ Euler angles).
- Ignore global phase `e^{iα}` (projective equivalence).
- The group generated by `H` and `T` is dense in `SU(2)`.
- **Invariant**: Approximation error `‖U - V‖ < ε` where `V` is the synthesized circuit.

**Algorithm Steps**:
1. **Euler Decomposition**:
   - Given `U = [[a, b], [-b*, a*]]` with `|a|² + |b|² = 1`.
   - `γ = 2·arccos(|a|)` (if `|a| ≤ 1`, else clamp).
   - `β = arg(a) + arg(b*)` (adjust to `[0, 2π)`).
   - `δ = arg(a) - arg(b*)` (adjust to `[0, 2π)`).
   - Then `U = R_z(β) R_y(γ) R_z(δ)` up to global phase.
2. **Synthesize Each Z-Rotation**:
   - For target angle `θ` (e.g., `β`, `δ`), find integer `n` such that `T^n ≈ R_z(θ)`.
   - `T^n = diag(1, e^{i n π/4})`, `R_z(θ) = diag(e^{-iθ/2}, e^{iθ/2})`.
   - Equivalent to: `e^{i n π/4} ≈ e^{iθ}` → `n π/4 ≡ θ mod 2π` → `n ≡ (4θ/π) mod 8`.
   - So we need `n` such that `|n π/4 - θ| < ε'` (adjusted for Z-rotation half-angle).
   - Actually: `R_z(θ) = T^n` requires `e^{iθ/2} = e^{i n π/8}` → `θ/2 = n π/8 mod 2π` → `θ = n π/4 mod 4π`.
   - **Correction**: The Ross-Selinger algorithm solves for `n` in `T^n ≈ R_z(θ)` by working in the ring `ℤ[1/√2, i]`.
   - **Exact Step**: Represent `R_z(θ)` as `(a + b i) / √{2^k}` where `a,b ∈ ℤ`, then find optimal `k` and `(a,b)` such that `‖R_z(θ) - (a + b i)/√{2^k}‖ < ε`.
   - Use continued fractions on `θ/(π/4)` to find best rational approximation `p/q` with `q` power of 2.
   - **Algorithm**:
     - Let `x = θ / (π/4)`.
     - Find integers `p, q` such that `|x - p/q| < ε'` and `q` is a power of 2, minimizing `q` (to minimize T-count).
     - Use binary continued fraction expansion or Stern-Brocot tree restricted to dyadic rationals.
     - Then `n = p mod 8` (since `T^8 = I`), and the number of T gates is `|p|` (with `T†` for negative).
   - **Invariant**: The synthesized sequence uses `O(log(1/ε))` T gates.
   - **Note**: The algorithm also handles `H` insertion via the fact that `H T H = T†` up to phase, enabling basis changes.

### 1.7 Pauli-Liouville Representation (Noise)
- **Pauli Basis**: For `n` qubits, `{P_i} = {σ_{i1} ⊗ σ_{i2} ⊗ ... ⊗ σ_{in}}` where each `σ_{ij} ∈ {I, X, Y, Z}`.
  - Ordered lexicographically: `I⊗I⊗...⊗I`, `I⊗...⊗I⊗X`, ..., `Z⊗Z⊗...⊗Z`.
  - Total `d = 4^n` basis elements.
- **Superoperator Matrix** `R ∈ ℝ^{d × d}`:
  ```
  R_{ij} = (1/d) · Tr(P_i · ℰ(P_j))
  ```
  where `ℰ` is the quantum channel (CPTP map), `Tr` is trace.
- **Invariants**:
  - `R` is real symmetric if `ℰ` is Hermitian-preserving (which it is for physical channels).
  - `R_{00} = 1` (since `P_0 = I⊗...⊗I`, `ℰ(I) = I` for trace-preserving channels → `Tr(I·I)/d = d/d = 1`).
  - `R` must satisfy complete positivity: the Choi matrix derived from `R` must be PSD.
  - For unital channels (`ℰ(I) = I`), the first row/column of `R` is `[1, 0, ..., 0]`.
- **Depolarizing Channel**: `ℰ(ρ) = (1-p)ρ + p (I/d)`.
  - Then `R = diag(1, 1-p, 1-p, ..., 1-p)` (all non-identity Paulis decay by `1-p`).
- **Amplitude Damping** (single qubit, `γ` = decay probability):
  - `ℰ(|0⟩⟨0|) = |0⟩⟨0|`, `ℰ(|1⟩⟨1|) = (1-γ)|1⟩⟨1| + γ|0⟩⟨0|`, `ℰ(|0⟩⟨1|) = √(1-γ)|0⟩⟨1|`.
  - Pauli transfer matrix:
    ```
    R = [[1, 0, 0, 0],
         [0, √(1-γ), 0, 0],
         [0, 0, √(1-γ), 0],
         [γ, 0, 0, 1-γ]]
    ```
    (in order `I, X, Y, Z`).
- **Composition**: If `ℰ = ℰ₂ ∘ ℰ₁`, then `R = R₂ · R₁` (matrix multiplication, note order: first apply `ℰ₁`, then `ℰ₂` → `R` acts on vectorized `ρ` as `vec(ℰ(ρ)) = R vec(ρ)`).

### 1.8 Zero Noise Extrapolation (ZNE)
- **Noise Scaling**: Execute circuit at effective noise strength `λ` by replacing each gate `G` with `G^λ` (via gate stretching: insert `G G†` pairs).
  - For `λ = 1`: original circuit.
  - For `λ = 2`: replace each gate `G` with `G G† G` (equivalent to `G` but doubled noise).
  - In practice: insert identity pairs (`G G†`) to increase circuit depth while preserving unitary.
- **Measurement**: For observable `O`, compute `⟨O⟩_λ = Tr(O ℰ_λ(ρ))`.
- **Extrapolation Model**: Assume `⟨O⟩_λ = f(λ)` where `f` is smooth and `f(0)` is noise-free value.
- **Richardson Extrapolation**:
  - Choose `k+1` noise levels `λ_0, λ_1, ..., λ_k` (distinct, e.g., `1,2,3,...,k+1`).
  - Solve for coefficients `c_0, ..., c_k` in:
    ```
    Σ_{i=0}^k c_i λ_i^j = δ_{j0}   for j = 0,1,...,k
    ```
    (Vandermonde system: `V c = e_0` where `V_{ij} = λ_i^j`, `e_0 = [1,0,...,0]^T`).
  - Then `⟨O⟩_0 ≈ Σ_{i=0}^k c_i ⟨O⟩_{λ_i}`.
- **Invariant**: The Vandermonde matrix `V` must be invertible (requires distinct `λ_i`).
- **Alternative**: Fit polynomial `p(λ) = Σ a_j λ^j` to `(λ_i, ⟨O⟩_{λ_i})`, then `⟨O⟩_0 = p(0)`.

### 1.9 Qubit Routing (SABRE-like)
- **Input**: 
  - Logical circuit: DAG of gates.
  - Device coupling graph `G = (V, E)`: undirected, `V = {0,1,...,N-1}` (physical qubits), `E` = edges where CX is native.
- **Output**: Routed circuit with inserted SWAPs such that every 2-qubit gate in the logical circuit maps to a nearest-neighbor edge in `G` at execution time.
- **Invariants**:
  - The mapping from logical to physical qubits must be a bijection at all times.
  - A SWAP gate exchanges the logical qubit labels on two physical qubits.
  - The cost of a SWAP is 3 CX gates (decomposition: `SWAP = CX_{a,b} CX_{b,a} CX_{a,b}`).
- **Algorithm** (SABRE-inspired):
  1. **Initialization**:
     - `current_mapping`: bijection `L → P` (logical → physical), initialized via heuristic (e.g., random or based on initial front layer).
     - `reverse_mapping`: `P → L`.
     - `front_layer`: set of logical gates whose all predecessors have been scheduled (in-degree 0 in DAG).
     - `lookahead`: next `L` layers of gates (e.g., `L=10`).
  2. **Scoring Candidate SWAPs**:
     - For each edge `(u,v)` in `G` (physical qubits):
       - `score = 0`
       - For each gate `g` in `front_layer`:
         - Let `(q1,q2)` be logical qubits of `g`.
         - Let `p1 = current_mapping[q1]`, `p2 = current_mapping[q2]`.
         - `current_dist = shortest_path_length(G, p1, p2)` (precomputed via BFS).
         - After SWAP(u,v): new mapping `q1'`: if `p1==u` then `v`, else if `p1==v` then `u`, else `p1`; similarly for `q2'`.
         - `new_dist = shortest_path_length(G, p1', p2')`
         - `score += (current_dist - new_dist)`  // positive if distance reduced
       - For each gate `g` in `lookahead`:
         - Same as above, but weight by `1/(depth+1)` (to prioritize near-term).
  3. **Apply Best SWAP**:
     - Choose edge `(u,v)` with highest `score`.
     - Apply SWAP(u,v) to the circuit (insert at current position).
     - Update `current_mapping` and `reverse_mapping` for `u` and `v`.
     - Advance `front_layer`: remove scheduled gates, add new gates whose dependencies are now satisfied.
  4. **Repeat** until all logical gates are scheduled.
- **Termination**: Guaranteed to terminate since each step reduces a potential function (e.g., sum of distances of front layer gates).
- **Invariant**: At all times, the mapping is a bijection; no two logical qubits map to same physical qubit.

### 1.10 Optimization Passes
Applied in fixed sequence to the circuit DAG:
1. **Commutation Analysis**:
   - Build undirected commutation graph: nodes = gates, edge between `g_i` and `g_j` if they commute (disjoint qubits OR same gate type on same qubits with known commutation, e.g., two Rz).
   - **Invariant**: Two gates can be reordered iff there is no path between them in the dependency DAG *and* they commute.
   - Output: partition into commutation classes (connected components in commutation graph within dependency constraints).
2. **Gate Cancellation**:
   - Scan for adjacent gates `g_i, g_{i+1}` on same wire(s) where `g_{i+1} = g_i†` (exact inverse, up to global phase).
   - **Invariant**: Only cancel if `g_i · g_{i+1} = I` (matrix equality in `U(2^k)` for `k`-qubit gate).
   - Remove both nodes; rewire DAG: predecessors of `g_i` → successors of `g_{i+1}`, and predecessors of `g_{i+1}` → successors of `g_i` (but since adjacent, it’s direct reconnection).
3. **Rotation Merging**:
   - For consecutive `Rz(α)` and `Rz(β)` on same qubit: replace with `Rz(α+β)`.
   - Similarly for `Rx`, `Ry` (but note: `Rx(α)Rx(β) = Rx(α+β)` only if no intermediate gates; same for `Ry`).
   - **Invariant**: Angles added modulo `2π`; but since `Rz(2π) = I`, we can reduce `α+β mod 2π` and cancel if near 0.
4. **Template Matching**:
   - Replace known sequences with cheaper equivalents:
     - `H Z H → X`
     - `H X H → Z`
     - `S Z S† → Z`
     - `CNOT_{a,b} H_b CNOT_{a,b} H_b → SWAP_{a,b}` (up to Hadamards on a,b)
     - `CX CX → I` (already covered by cancellation)
     - `Rz(π/4) = T`, `Rz(-π/4) = T†`
   - **Invariant**: Replacement must be semantically equivalent (same unitary up to global phase).
5. **Depth Optimization**:
   - Within each commutation class (from step 1), topologically sort to minimize critical path length.
   - **Algorithm**: List scheduling with priority = number of unscheduled successors (or highest depth first).
   - **Invariant**: Output schedule must respect dependencies and commutation constraints; depth ≤ input depth.

### 1.11 Tensor Network Contraction
- **Representation**:
  - Each qubit: initial tensor `|0⟩⟨0|` → but for state vector simulation, we use pure state: each qubit is a rank-1 tensor `[1, 0]` (for `|0⟩`).
  - Each gate: tensor with `2k` indices (k input, k output), shape `(2,2,...,2)` (2 per index).
  - Example: CX gate → tensor `T[i0,i1,i2,i3] = 1` if `(i0,i1) = (i2,i3)` or `(i0,i1)=(1-i2,1-i3)`? Wait:
    - Standard: `|i0,i1⟩ → |i0, i0⊕i1⟩`.
    - So tensor: `T[in0,in1,out0,out1] = δ_{out0,in0} · δ_{out1,in0⊕in1}`.
- **Contraction**:
  - Initial network: `n` tensors for `|0⟩` state (each `[1,0]`), plus `m` gate tensors.
  - Contraction: sum over all internal indices (those shared between two tensors).
  - **Einstein Summation**: For tensors `A` and `B` with shared index set `S`, `C_{ij} = Σ_{k∈S} A_{i,k} B_{k,j}`.
- **Greedy Contraction Order**:
  - While >1 tensor remains:
    - For every pair of tensors `(T_i, T_j)`, compute size of intermediate tensor if contracted: `prod_{dim in (indices(T_i) ∪ indices(T_j)) \ (indices(T_i) ∩ indices(T_j))} dim_size`.
    - Choose pair with smallest intermediate size.
    - Contract them: sum over shared indices.
    - Replace `T_i, T_j` with new tensor.
  - **Invariant**: The final tensor after contracting all gates and initial state is the state vector (rank-n tensor, reshaped to vector of size `2^n`).
  - **Note**: For state vector simulation, we contract to get a vector; for amplitude, we may contract further.

### 1.12 Primitive Gate Set Matrices
All matrices are in computational basis (`|0⟩, |1⟩` for single qubit; `|00⟩,|01⟩,|10⟩,|11⟩` for two qubits, etc.).
- **H** = (1/√2) * [[1, 1], [1, -1]]
- **X** = [[0, 1], [1, 0]]
- **Y** = [[0, -i], [i, 0]]
- **Z** = [[1, 0], [0, -1]]
- **S** = [[1, 0], [0, i]]
- **S†** = [[1, 0], [0, -i]]
- **T** = [[1, 0], [0, e^{iπ/4}]]
- **T†** = [[1, 0], [0, e^{-iπ/4}]]
- **RX(θ)** = [[cos(θ/2), -i sin(θ/2)], [-i sin(θ/2), cos(θ/2)]]
- **RY(θ)** = [[cos(θ/2), -sin(θ/2)], [sin(θ/2), cos(θ/2)]]
- **RZ(θ)** = [[e^{-iθ/2}, 0], [0, e^{iθ/2}]]
- **U(θ,φ,λ)** = [[cos(θ/2), -e^{iλ} sin(θ/2)], [e^{iφ} sin(θ/2), e^{i(φ+λ)} cos(θ/2)]]
- **CX** = [[1,0,0,0], [0,1,0,0], [0,0,0,1], [0,0,1,0]]  // |00⟩→|00⟩, |01⟩→|01⟩, |10⟩→|11⟩, |11⟩→|10⟩
- **CZ** = [[1,0,0,0], [0,1,0,0], [0,0,1,0], [0,0,0,-1]]
- **SWAP** = [[1,0,0,0], [0,0,1,0], [0,1,0,0], [0,0,0,1]]
- **CCX** (Toffoli): 8x8 matrix; `|i,j,k⟩ → |i,j, k⊕(i∧j)⟩`.

### 1.13 Param Expression Tree
- **Atoms**:
  - `Float(f64)`: literal floating-point value.
  - `Symbol(String)`: variable name (e.g., "theta").
  - `Pi`: constant π.
- **Operations**:
  - `Add(l, r)`: l + r
  - `Mul(l, r)`: l * r
  - `Div(l, r)`: l / r (error if r=0)
  - `Neg(e)`: -e
  - `Sin(e)`: sin(e)
  - `Cos(e)`: cos(e)
  - `Sqrt(e)`: √e (error if e < 0)
- **eval() → Option<f64>**:
  - Recursively evaluate atoms and operations.
  - Returns `Some(v)` if all subexpressions evaluate to concrete floats and no domain errors (e.g., sqrt(negative), div by zero).
  - Returns `None` if any subexpression is symbolic (contains `Symbol`) or if a domain error occurs.
- **Invariant**: The expression tree is immutable; `eval()` is pure.

### 1.14 Device Topology
- **Coupling Map**: Undirected graph `G = (V, E)`.
  - `V = {0, 1, ..., N-1}` (physical qubit indices).
  - `E ⊆ V × V`, symmetric (if `(u,v)∈E` then `(v,u)∈E`).
- **Supported Topologies**:
  - **Linear**: `E = {(i, i+1) | i=0..N-2}`
  - **Grid (rows × cols)**: 
    - `V = {(r,c) | 0≤r<rows, 0≤c<cols}` mapped to linear index `r*cols + c`.
    - `E = {((r,c),(r,c+1)) | c<cols-1} ∪ {((r,c),(r+1,c)) | r<rows-1}`
  - **Heavy-Hex** (IBM Falcon/rheometry):
    - Specific pattern: qubits arranged in hexagonal tiles with alternating degree 2 and 3.
    - Predefined for specific sizes (e.g., 7, 12, 17, 27, 65 qubits).
    - **Invariant**: Each qubit has degree 2 or 3; no qubit has degree >3.
  - **All-to-All**: `E = {(u,v) | u≠v}` (complete graph).
- **Distance Matrix**:
  - Precomputed via BFS for each pair `(u,v)`: `dist[u][v] = shortest path length in G`.
  - **Invariant**: `dist[u][u] = 0`, `dist[u][v] = dist[v][u]`, `dist[u][v] ≤ dist[u][w] + dist[w][v]` (triangle inequality).
  - If `u` and `v` disconnected, `dist[u][v] = ∞` (but SDK assumes connected device).

---

## 2. DATA STRUCTURES

### 2.1 State Vector (`qsim`)
- **Type**: `StateVector`
  - `data: DVector<Complex64>` (dense vector, length = `2^n` for `n` qubits).
  - `num_qubits: usize`
  - `layout: Layout` (enum: `Dense` or `Morton`)
