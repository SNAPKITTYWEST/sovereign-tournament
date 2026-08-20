# QUANTUM SDK AUDIT DOCUMENT

## 1. MATHEMATICAL INVARIANTS

### 1.1 State Vector Simulation
**State normalization invariant:**
```
∀|ψ⟩ ∈ ℂ^(2^n): ⟨ψ|ψ⟩ = ∑_{i=0}^{2^n-1} |ψ_i|^2 = 1
```

**Unitary evolution invariant:**
```
∀U ∈ U(2^k), k ≤ n: U†U = I_{2^k}
After applying U to qubits q₁...qₖ: |ψ'⟩ = (I ⊗ ... ⊗ U ⊗ ... ⊗ I)|ψ⟩
Must preserve: ⟨ψ'|ψ'⟩ = ⟨ψ|U†U|ψ⟩ = ⟨ψ|ψ⟩ = 1
```

**Gate expansion formula:**
For gate G ∈ ℂ^(2^k×2^k) acting on target qubits T = {t₁,...,tₖ} (sorted ascending):
```
Let: 
  n = total qubits
  mask = ∑_{j=0}^{k-1} 2^{t_j}
  stride_j = 2^{t_j} for j = 0..k-1
  
For each basis state i ∈ [0, 2^n):
  Let idx = extract bits at positions t₁...tₖ from i
  For each j ∈ [0, 2^k):
    Let out_idx = i with bits at positions t₁...tₖ replaced by binary(j)
    ψ'_out_idx += G[j][idx] * ψ_i
```

**Morton-order indexing:**
For qubits q₀...qₙ₋₁ (little-endian):
```
index = ∑_{i=0}^{n-1} (q_i << (2*i))  // Z-order curve
Block size for qubit q: 2^{q+1}
Stride for qubit q: 2^q
```

### 1.2 KAK Decomposition
**Canonical decomposition theorem:**
```
∀U ∈ SU(4), ∃A₁,A₂,B₁,B₂ ∈ SU(2), θ_x,θ_y,θ_z ∈ [0, π/4] such that:
U = (A₁ ⊗ A₂) · K(θ_x,θ_y,θ_z) · (B₁ ⊗ B₂)

Where K(θ_x,θ_y,θ_z) = exp(i·(θ_x·X⊗X + θ_y·Y⊗Y + θ_z·Z⊗Z))
                     = diag(e^{iα}, e^{iβ}, e^{iγ}, e^{iδ})
With:
  α = θ_x - θ_y + θ_z
  β = θ_x + θ_y - θ_z
  γ = -θ_x + θ_y + θ_z
  δ = -θ_x - θ_y - θ_z
```

**Magic basis transformation:**
```
M = Q · U · Q† where Q = 1/√2 [[1, 0, 0, i],
                               [0, i, 1, 0],
                               [0, i, -1, 0],
                               [1, 0, 0, -i]]
```

**Eigenvalue extraction:**
```
Compute M^T·M, find eigenvalues λ₁,λ₂,λ₃,λ₄
θ_j = 1/2·arg(λ_j) for j ∈ {x,y,z} with ordering constraints:
  0 ≤ θ_x ≤ π/4
  0 ≤ θ_y ≤ π/4
  0 ≤ θ_z ≤ π/4
  θ_x ≥ θ_y ≥ θ_z
```

### 1.3 Ross-Selinger Algorithm
**Z-rotation decomposition:**
```
Rz(θ) = [[e^{-iθ/2}, 0], [0, e^{iθ/2}]] = e^{-iθ/2}·[[1,0],[0,e^{iθ}]]

Any single-qubit U ∈ SU(2) decomposes as:
U = Rz(α)·Ry(β)·Rz(γ) (ZYZ Euler angles)
Where:
  α = atan2(-Im(U[1,0]), -Im(U[1,1]))
  β = 2·atan2(|U[1,0]|, |U[1,1]|)
  γ = atan2(-Im(U[0,1]), Im(U[0,0]))
```

**T-count optimization:**
For target angle θ, find integers a,b,k such that:
```
|θ - π·a/(4·2^k)| ≤ ε
Then Rz(θ) ≈ T^{a}·H·T^{b}·H·T^{c}...
Where T = [[1,0],[0,e^{iπ/4}]]
```

**Approximation error bound:**
```
Given ε > 0, ∃ circuit C with T-count ≤ 4·log₂(1/ε) + O(1)
such that ‖U - C‖ ≤ ε
```

### 1.4 Pauli-Liouville Representation
**Pauli basis:**
For n qubits, basis operators P_i ∈ {I,X,Y,Z}^{⊗n}
Indexing: i = ∑_{k=0}^{n-1} p_k·4^k where p_k ∈ {0,1,2,3} ↔ {I,X,Y,Z}

**Superoperator representation:**
```
R_{ij} = Tr(P_i·E(P_j))/d where d = 2^n
For unitary channel U: R_{ij} = Tr(P_i·U·P_j·U†)/d
```

**Channel composition:**
```
E = E₂∘E₁ ⇔ R = R₂·R₁ (matrix multiplication)
```

**Common noise models:**

1. **Depolarizing channel:**
```
E(ρ) = (1-p)·ρ + p·I/d
R = diag(1, 1-p, 1-p, 1-p) for 1-qubit
For n-qubit: R = diag(1, (1-p), ..., (1-p)) with 4^n-1 entries of (1-p)
```

2. **Amplitude damping:**
```
K₀ = [[1,0],[0,√(1-γ)]]
K₁ = [[0,√γ],[0,0]]
R = [[1,0,0,γ],
     [0,√(1-γ),0,0],
     [0,0,√(1-γ),0],
     [γ,0,0,1-γ]]
```

### 1.5 Zero Noise Extrapolation
**Richardson extrapolation:**
Given measurements E(λ_i) at noise scales λ_i = 1 + s·(i-1) for i=1..m:
```
E₀ = ∑_{i=1}^m c_i·E(λ_i)
Where c_i = ∏_{j≠i} λ_j/(λ_j - λ_i)
```

**Polynomial extrapolation:**
Fit E(λ) = ∑_{k=0}^{m-1} a_k·λ^k, then E₀ = a₀

**Exponential extrapolation:**
Fit E(λ) = a·exp(-b·λ) + c, then E₀ = a + c

### 1.6 Tensor Network Contraction
**Tensor representation:**
Gate G acting on qubits q₁...qₖ represented as tensor T with:
- k input indices (incoming wires)
- k output indices (outgoing wires)
- Dimension per index: 2

**Contraction cost:**
Contracting tensors A (dimensions d₁×...×dₐ) and B (dimensions e₁×...×e_b):
```
Cost = ∏_{all indices} dim_size
Intermediate size = ∏_{unique indices} dim_size
```

**Einstein summation:**
```
C_{out_indices} = ∑_{shared_indices} A_{indices_A}·B_{indices_B}
```

### 1.7 Gate Matrices (Exact Formulas)

**Single-qubit gates:**
```
I = [[1,0],[0,1]]
X = [[0,1],[1,0]]
Y = [[0,-i],[i,0]]
Z = [[1,0],[0,-1]]
H = 1/√2·[[1,1],[1,-1]]
S = [[1,0],[0,i]]
Sdg = [[1,0],[0,-i]] = S†
T = [[1,0],[0,e^{iπ/4}]]
Tdg = [[1,0],[0,e^{-iπ/4}]] = T†
```

**Parametric gates:**
```
RX(θ) = [[cos(θ/2), -i·sin(θ/2)],
         [-i·sin(θ/2), cos(θ/2)]]
RY(θ) = [[cos(θ/2), -sin(θ/2)],
         [sin(θ/2), cos(θ/2)]]
RZ(θ) = [[e^{-iθ/2}, 0],
         [0, e^{iθ/2}]]
U(θ,φ,λ) = [[cos(θ/2), -e^{iλ}·sin(θ/2)],
            [e^{iφ}·sin(θ/2), e^{i(φ+λ)}·cos(θ/2)]]
```

**Two-qubit gates:**
```
CX = [[1,0,0,0],
      [0,1,0,0],
      [0,0,0,1],
      [0,0,1,0]]
CZ = diag(1,1,1,-1)
SWAP = [[1,0,0,0],
        [0,0,1,0],
        [0,1,0,0],
        [0,0,0,1]]
```

**Three-qubit gates:**
```
CCX (Toffoli) = [[1,0,0,0,0,0,0,0],
                 [0,1,0,0,0,0,0,0],
                 [0,0,1,0,0,0,0,0],
                 [0,0,0,1,0,0,0,0],
                 [0,0,0,0,1,0,0,0],
                 [0,0,0,0,0,1,0,0],
                 [0,0,0,0,0,0,0,1],
                 [0,0,0,0,0,0,1,0]]
```

## 2. DATA STRUCTURES

### 2.1 Core Types (`qir` crate)

**CircuitIR:**
```rust
struct Circuit {
    qubits: usize,                    // Number of qubits
    bits: usize,                      // Number of classical bits
    operations: Vec<Operation>,       // Sequential operations
    dag: Option<DAG>,                 // Optional DAG representation
    metadata: HashMap<String, Value>, // Custom metadata
}

enum Operation {
    Gate {
        name: String,
        params: Vec<Expr>,           // Parameter expressions
        qubits: Vec<QubitRef>,       // Target qubits
        inverse: bool,               // Whether gate is inverted
    },
    Measure {
        qubit: QubitRef,
        bit: BitRef,
        basis: MeasurementBasis,     // Default: Z-basis
    },
    Reset(QubitRef),
    Barrier(Vec<QubitRef>),
    Conditional {
        condition: Condition,
        operation: Box<Operation>,
    },
    Custom {
        name: String,
        data: Vec<u8>,              // Custom binary data
    },
}

struct DAG {
    nodes: Vec<DAGNode>,
    edges: Vec<DAGEdge>,
    qubit_last_write: Vec<Option<NodeId>>, // Last operation writing to qubit
    bit_last_write: Vec<Option<NodeId>>,   // Last operation writing to bit
}

struct DAGNode {
    id: NodeId,
    operation: Operation,
    inputs: Vec<Wire>,              // Input dependencies
    outputs: Vec<Wire>,             // Output productions
    in_degree: usize,               // For topological sort
}

struct DAGEdge {
    from: NodeId,
    to: NodeId,
    wire: Wire,                     // Which qubit/bit connects them
}

enum Wire {
    Qubit(QubitRef),
    Bit(BitRef),
}

type QubitRef = usize;
type BitRef = usize;
type NodeId = usize;
```

**Expression Tree:**
```rust
enum Expr {
    Atom(Atom),
    Unary(UnaryOp, Box<Expr>),
    Binary(BinaryOp, Box<Expr>, Box<Expr>),
}

enum Atom {
    Float(f64),
    Symbol(String),
    Pi,
    E,
}

enum UnaryOp {
    Neg,    // -x
    Sin, Cos, Tan,
    Exp, Log,
    Sqrt,
    Conjugate,
}

enum BinaryOp {
    Add, Sub, Mul, Div,
    Pow,     // x^y
}
```

### 2.2 State Vector (`qsim` crate)

**State Representation:**
```rust
struct StateVector {
    data: DVector<Complex64>,        // nalgebra DVector
    n_qubits: usize,
    layout: Layout,                  // Morton-order or linear
}

enum Layout {
    Linear,                          // Standard |0⟩,|1⟩,|2⟩,... ordering
    Morton(ZOrderConfig),            // Z-order curve
}

struct ZOrderConfig {
    bits_per_dim: usize,            // Typically 1 for qubits
    dimensions: usize,              // Number of spatial dimensions
}

struct GateCache {
    matrices: HashMap<GateKey, Matrix>,
    expanded_gates: HashMap<ExpansionKey, SparseMatrix>,
}

struct GateKey {
    name: String,
    params: Vec<f64>,               // Evaluated parameters
    qubits: usize,                  // Number of qubits acted on
}
```

### 2.3 Noise Models (`qnoise` crate)

**Pauli-Liouville:**
```rust
struct Superoperator {
    data: DMatrix<f64>,             // (4^n × 4^n) matrix
    n_qubits: usize,
    basis: PauliBasis,              // Ordering of Pauli operators
}

enum PauliBasis {
    Lexicographic,                  // I,X,Y,Z order
    WeightSorted,                   // Group by Pauli weight
}

struct NoiseModel {
    channels: Vec<NoiseChannel>,
    correlations: Option<CorrelationMap>,
}

struct NoiseChannel {
    operator: Superoperator,
    qubits: Vec<QubitRef>,
    probability: f64,               // Probability of applying this channel
    placement: Placement,           // When to apply
}

enum Placement {
    BeforeGate, AfterGate,          // Relative to ideal gate
    Memory,                         // During idle time
    Measurement,                    // During measurement
}
```

### 2.4 Device Topology (`qdevice` crate)

**Coupling Map:**
```rust
struct CouplingMap {
    graph: UnGraph<QubitId, ()>,    // petgraph undirected graph
    distances: Vec<Vec<usize>>,     // Precomputed distance matrix
    fidelity_matrix: Option<DMatrix<f64>>, // Gate fidelities
    t1_times: Vec<f64>,             // T1 per qubit
    t2_times: Vec<f64>,             // T2 per qubit
}

enum Topology {
    Linear(usize),                  // Chain of length n
    Grid { rows: usize, cols: usize },
    HeavyHex { rows: usize, cols: usize },
    AllToAll(usize),                // Complete graph
    Custom(Graph),                  // User-defined
}

struct DeviceProperties {
    name: String,
    n_qubits: usize,
    coupling_map: CouplingMap,
    gate_set: HashSet<GateInfo>,
    max_shots: usize,
    max_depth: Option<usize>,
    supported_instructions: HashSet<Instruction>,
}

struct GateInfo {
    name: String,
    qubits: usize,                  // 1, 2, or 3
    duration: f64,                  // Gate time in ns
    error_rate: f64,
    parameters: Vec<ParamRange>,    // Valid parameter ranges
}
```

### 2.5 Transpiler State (`qtranspile` crate)

**Pass Manager:**
```rust
struct TranspilerPass {
    name: String,
    function: fn(Circuit) -> Circuit,
    requirements: Vec<String>,      // Required previous passes
    invalidates: Vec<String>,       // Invalidates these analyses
}

struct OptimizationContext {
    circuit: Circuit,
    device: Option<DeviceProperties>,
    cost_model: CostModel,
    analyses: HashMap<String, AnalysisResult>,
}

struct CostModel {
    gate_costs: HashMap<String, f64>,
    depth_weight: f64,
    swap_weight: f64,
    measurement_weight: f64,
}

enum AnalysisResult {
    CommutationGraph(CommutationGraph),
    CriticalPath(Vec<NodeId>),
    ResourceEstimate(ResourceUsage),
    // ... other analysis results
}
```

### 2.6 Synthesis Results (`qsynth` crate)

**Decomposition Results:**
```rust
struct KAKDecomposition {
    pre_rotations: (Matrix2x2, Matrix2x2),  // A₁, A₂
    interaction: (f64, f64, f64),          // θ_x, θ_y, θ_z
    post_rotations: (Matrix2x2, Matrix2x2), // B₁, B₂
    error: f64,                            // Approximation error
}

struct RossSelingerResult {
    sequence: Vec<Gate>,
    t_count: usize,
    h_count: usize,
    error: f64,
    angles: (f64, f64, f64),        // α, β, γ Euler angles
}

type Matrix2x2 = [[Complex64; 2]; 2];
```

## 3. ALGORITHMS

### 3.1 State Vector Simulation (Exact Steps)

**Algorithm 3.1.1: Apply 1-qubit gate**
```
Input: state: &mut [Complex64], gate: [[Complex64; 2]; 2], target: usize, n_qubits: usize
Output: state updated in-place

1. Let stride = 1 << target
2. Let block = stride << 1
3. For i from 0 to (1 << n_qubits) - 1 step block:
4.   For j from 0 to stride - 1:
5.     idx0 = i + j
6.     idx1 = idx0 + stride
7.     a = state[idx0]
8.     b = state[idx1]
9.     state[idx0] = gate[0][0]*a + gate[0][1]*b
10.    state[idx1] = gate[1][0]*a + gate[1][1]*b
11. End for
12. End for
```

**Algorithm 3.1.2: Apply 2-qubit gate**
```
Input: state, gate: [[Complex64; 4]; 4], targets: (usize, usize), n_qubits
Precondition: targets.0 < targets.1 (sorted)

1. Let (q0, q1) = targets
2. Let stride0 = 1 << q0
3. Let stride1 = 1 << q1
4. Let block0 = stride0 << 1
5. Let block1 = stride1 << 1
6. For i from 0 to (1 << n_qubits) - 1 step block1:
7.   For j from 0 to stride1 - 1 step block0:
8.     For k from 0 to stride0 - 1:
9.       base = i + j + k
10.      idx00 = base
11.      idx01 = base + stride0
12.      idx10 = base + stride1
13.      idx11 = base + stride1 + stride0
14.      
15.      // Gather amplitudes
16.      v0 = state[idx00]
17.      v1 = state[idx01]
18.      v2 = state[idx10]
19.      v3 = state[idx11]
20.      
21.      // Matrix multiplication
22.      w0 = gate[0][0]*v0 + gate[0][1]*v1 + gate[0][2]*v2 + gate[0][3]*v3
23.      w1 = gate[1][0]*v0 + gate[1][1]*v1 + gate[1][2]*v2 + gate[1][3]*v3
24.      w2 = gate[2][0]*v0 + gate[2][1]*v1 + gate[2][2]*v2 + gate[2][3]*v3
25.      w3 = gate[3][0]*v0 + gate[3][1]*v1 + gate[3][2]*v2 + gate[3][3]*v3
26.      
27.      // Scatter results
28.      state[idx00] = w0
29.      state[idx01] = w1
30.      state[idx10] = w2
31.      state[idx11] = w3
32.    End for
33.  End for
34. End for
```

**Algorithm 3.1.3: Apply n-qubit gate (general)**
```
Input: state, gate: Matrix of size 2^k×2^k, targets: Vec<usize>, n_qubits

1. Let k = targets.len()
2. Sort targets ascending
3. Precompute masks and strides:
4.   For i in 0..k:
5.     stride[i] = 1 << targets[i]
6.     mask[i] = stride[i] * 2 - 1
7.   
8.   total_patterns = 1 << k
9.   
10. For outer_idx from 0 to (1 << n_qubits) - 1 step (1 << targets[k-1] + 1):
11.   For inner_idx in all combinations of strides[0..k-1]:
12.     base = outer_idx + inner_idx
13.     
14.     // Gather amplitudes
15.     amplitudes = Vec::with_capacity(total_patterns)
16.     For pattern in 0..total_patterns:
17.       idx = base
18.       For bit in 0..k:
19.         if (pattern >> bit) & 1 == 1:
20.           idx += stride[bit]
21.       amplitudes.push(state[idx])
22.     
23.     // Matrix multiplication
24.     results = Vec::with_capacity(total_patterns)
25.     For i in 0..total_patterns:
26.       sum = Complex64::zero()
27.       For j in 0..total_patterns:
28.         sum += gate[i][j] * amplitudes[j]
29.       results.push(sum)
30.     
31.     // Scatter results
32.     For pattern in 0..total_patterns:
33.       idx = base
34.       For bit in 0..k:
35.         if (pattern >> bit) & 1 == 1:
36.           idx += stride[bit]
37.       state[idx] = results[pattern]
```

**Algorithm 3.1.4: Build DAG from circuit**
```
Input: circuit: Circuit with operations list
Output: DAG structure

1. Initialize:
   - nodes = empty vector
   - edges = empty vector
   - qubit_last_write = vec![None; circuit.qubits]
   - bit_last_write = vec![None; circuit.bits]
   
2. For each operation op in circuit.operations:
3.   Create node = DAGNode with:
       - id = nodes.len()
       - operation = op
       - inputs = empty
       - outputs = empty
       - in_degree = 0
   
4.   // Add input dependencies
5.   For each qubit q read by op (all qubits in gate/measure/reset):
6.     if let Some(last_write) = qubit_last_write[q]:
7.       Add edge from last_write to node.id with wire = Qubit(q)
8.       nodes[last_write].outputs.push(Qubit(q))
9.       node.in_degree += 1
   
10.  // Update last writes
11.  For each qubit q written by op:
12.    qubit_last_write[q] = Some(node.id)
   
13.  // Handle classical bits for measurement
14.  If op is Measure(qubit, bit):
15.    if let Some(last_bit_write) = bit_last_write[bit]:
16.      Add edge from last_bit_write to node.id with wire = Bit(bit)
17.      nodes[last_bit_write].outputs.push(Bit(bit))
18.      node.in_degree += 1
19.    bit_last_write[bit] = Some(node.id)
   
20.  Add node to nodes
   
21. Return DAG(nodes, edges, qubit_last_write, bit_last_write)
```

**Algorithm 3.1.5: Topological sort (Kahn's algorithm)**
```
Input: dag: DAG
Output: List of node ids in topological order

1. Let result = empty list
2. Let queue = empty queue
3. Let in_degree = copy of node.in_degree for all nodes
   
4. For each node in dag.nodes:
5.   If in_degree[node.id] == 0:
6.     queue.push(node.id)
   
7. While queue is not empty:
8.   node_id = queue.pop_front()
9.   result.push(node_id)
   
10.  For each edge from node_id to neighbor:
11.    in_degree[neighbor] -= 1
12.    If in_degree[neighbor] == 0:
13.      queue.push(neighbor)
   
14. If result.len() != dag.nodes.len():
15.   Error: "Cycle detected in DAG"
   
16. Return result
```

### 3.2 KAK Decomposition Algorithm

**Algorithm 3.2.1: Full KAK decomposition**
```
Input: U: [[Complex64; 4]; 4] (SU(4) matrix)
Output: KAKDecomposition

// Step 1: Convert to magic basis
1. Let Q = 1/√2 * [[1,0,0,i], [0,i,1,0], [0,i,-1,0], [1,0,0,-i]]
2. M = Q · U · Q†

// Step 2: Compute M^T·M and diagonalize
3. MTM = transpose(M) · M
4. Compute eigenvalues λ₁,λ₂,λ₃,λ₄ of MTM
   // Should come in complex conjugate pairs

// Step 3: Extract interaction angles
5. Sort eigenvalues by phase: λ_j = exp(2i·φ_j)
6. Let angles = [φ₁, φ₂, φ₃, φ₄]
7. Sort angles ascending
8. θ_x = (angles[3] - angles[0])/2
9. θ_y = (angles[2] - angles[1])/2
10. θ_z = (angles[1] + angles[2] - angles[0] - angles[3])/4

// Step 4: Ensure canonical form
11. If θ_x < 0: θ_x = -θ_x, apply corrective phase
12. If θ_y < 0: θ_y = -θ_y, apply corrective phase  
13. If θ_z < 0: θ_z = -θ_z, apply corrective phase
14. Sort such that θ_x ≥ θ_y ≥ θ_z ≥ 0

// Step 5: Construct K(θ_x,θ_y,θ_z)
15. α = θ_x - θ_y + θ_z
16. β = θ_x + θ_y - θ_z
17. γ = -θ_x + θ_y + θ_z
18. δ = -θ_x - θ_y - θ_z
19. K = diag(exp(iα), exp(iβ), exp(iγ), exp(iδ))

// Step 6: Recover local rotations
20. Compute A = U · (B₁⊗B₂)† · K†
21. Perform SVD: A = (A₁⊗A₂) · Σ · (V₁⊗V₂)†
22. // Actually use Cartan decomposition formulas:
23. Let U' = U · K(θ_x,θ_y,θ_z)†
24. Reshape U' to 4×4 matrix
25. Compute M1 = U'[0:2,0:2] + U'[2:4,2:4]
26. Compute M2 = U'[0:2,2:4] + U'[2:4,0:2]
27. A₁ = M1/sqrt(det(M1)), A₂ = M2/sqrt(det(M2))
28. Similarly extract B₁,B₂ from left side

// Step 7: Convert to circuit
29. Decompose A₁,A₂,B₁,B₂ using Euler angles
30. Implement K(θ_x,θ_y,θ_z) using CX gates:
    // Known decomposition:
    // K = exp(iθ_x XX) exp(iθ_y YY) exp(iθ_z ZZ)
    // = (I⊗I) cos θ_x cos θ_y cos θ_z + ...
31. Return decomposition with error = ‖U - (A₁⊗A₂)·K·(B₁⊗B₂)‖
```

### 3.3 Ross-Selinger Algorithm

**Algorithm 3.3.1: Single-qubit unitary approximation**
```
Input: U: [[Complex64; 2]; 2] (SU(2) matrix), ε: f64 (tolerance)
Output: sequence of gates from {H, T, T†}

// Step 1: Extract Euler angles
1. Let α = atan2(-imag(U[1,0]), -imag(U[1,1]))
2. Let β = 2 * atan2(abs(U[1,0]), abs(U[1,1]))
3. Let γ = atan2(-imag(U[0,1]), imag(U[0,0]))
4. // U = Rz(α) Ry(β) Rz(γ)

// Step 2: Approximate each rotation
5. seq_α = approximate_rz(α, ε/3)
6. seq_β = approximate_ry(β, ε/3)  // Ry(θ) = H Rz(θ) H
7. seq_γ = approximate_rz(γ, ε/3)

// Step 3: Combine sequences
8. sequence = seq_α + seq_β + seq_γ
9. Return sequence with T-count = count_T_gates(sequence)
```

**Algorithm 3.3.2: Approximate Rz(θ)**
```
Input: θ: f64 (angle), ε: f64
Output: sequence of {H, T, T†} gates

1. // Find rational approximation θ ≈ π·a/(4·2^k)
2. Let k = ceil(log2(π/(4ε)))  // Initial guess
3. While true:
4.   Let denominator = 4 * (1 << k)  // = 4·2^k
5.   Let numerator = round(θ * denominator / π)
6.   Let approx_angle = π * numerator / denominator
7.   If |θ - approx_angle| ≤ ε:
8.     break
9.   k += 1
10. End while

11. // Convert to sequence using number theory
12. // Use continued fraction of (θ/π)
13. Let fraction = θ/π
14. Let convergents = continued_fraction(fraction, max_denom=2^k)
15. Choose convergent p/q with q ≤ 2^k and |fraction - p/q| ≤ ε/π

16. // Build circuit using GCD algorithm
17. a = 4*p  // Since we need π·a/(4·2^k) = π·p/q
18. Return rz_sequence_from_integer(a, k)
```

**Algorithm 3.3.3: Rz sequence from integer (GCD method)**
```
Input: a: i32 (numerator), k: usize (2^k denominator)
Output: sequence of {H, T, T†}

1. // Use identity: Rz(π·a/(4·2^k)) = T^a H T^b H T^c ...
2. sequence = empty list
3. x = a
4. y = 1 << k  // = 2^k
5. While y > 0:
6.   If x ≥ y/2:
7.     sequence.push(T)
8.     x = y - x
9.   Else:
10.    sequence.push(H)
11.    swap(x, y)
12.    x = y - x
13.  End if
14. End while

15. // Clean up: remove trailing H if present
16. If sequence.last() == H:
17.   sequence.pop()
18. Return sequence
```

### 3.4 SABRE Routing Algorithm

**Algorithm 3.4.1: Main routing loop**
```
Input: circuit: Circuit, coupling_map: CouplingMap
Output: routed_circuit with SWAPs inserted

1. Initialize:
   - physical_qubits: Vec<QubitRef> = initial mapping (identity or heuristic)
   - front_layer: Set<NodeId> = gates with all predecessors executed
   - executed_gates: Set<NodeId> = empty
   - routed_circuit: Circuit = empty
   
2. While executed_gates.size() < circuit.operations.len():
3.   Update front_layer:
4.     For each gate not in executed_gates:
5.       If all input qubits have last_write = executed:
6.         Add to front_layer
   
7.   // Check if any gate in front_layer can be executed
8.   executable_gates = empty list
9.   For each gate in front_layer:
10.    Let (q1, q2) = gate.qubits (for 2-qubit gate)
11.    Let (p1, p2) = (physical_qubits[q1], physical_qubits[q2])
12.    If coupling_map.has_edge(p1, p2):
13.      Add gate to executable_gates
   
14.  If executable_gates not empty:
15.    // Execute all possible gates
16.    For each gate in executable_gates:
17.      Add gate to routed_circuit
18.      Add gate to executed_gates
19.      Remove from front_layer
20.  Else:
21.    // Need to insert SWAPs
22.    candidate_swaps = generate_candidate_swaps(front_layer, coupling_map)
23.    best_swap = select_best_swap(candidate_swaps, lookahead_depth=3)
24.    Insert SWAP(best_swap.0, best_swap.1) into routed_circuit
25.    Update physical_qubits by swapping mapping
   
26. Return routed_circuit
```

**Algorithm 3.4.2: Generate candidate SWAPs**
```
Input: front_layer: Set<Gate>, coupling_map, physical_qubits
Output: List of candidate SWAPs (qubit pairs)

1. candidates = empty list
2. For each gate in front_layer:
3.   Let (q1, q2) = gate.qubits
4.   Let (p1, p2) = (physical_qubits[q1], physical_qubits[q2])
5.   
6.   // Consider SWAPs on neighbors of p1 and p2
7.   For each neighbor n1 of p1 in coupling_map:
8.     If n1 != p2:  // Don't swap if already connected
9.       candidates.append((p1, n1))
10.  For each neighbor n2 of p2 in coupling_map:
11.    If n2 != p1:
12.      candidates.append((p2, n2))
   
13. // Remove duplicates
14. Return unique(candidates)
```

**Algorithm 3.4.3: Score SWAP (with lookahead)**
```
Input: swap: (QubitRef, QubitRef), front_layer, circuit, lookahead_depth
Output: score (lower is better)

1. // Apply swap temporarily
2. temp_mapping = copy(physical_qubits)
3. swap(temp_mapping[swap.0], temp_mapping[swap.1])
   
4. score = 0
5. // Score immediate front layer
6. For each gate in front_layer:
7.   Let (q1, q2) = gate.