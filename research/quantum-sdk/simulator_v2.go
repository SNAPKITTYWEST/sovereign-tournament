Go
package main

import (
	"math"
	"math/cmplx"
	"sort"
)

// Complex64 is a complex number with float32 components
type Complex64 struct {
	Real float32
	Imag float32
}

// StateVector represents a quantum state vector
type StateVector struct {
	data     []Complex64
	numQubits int
}

// NewStateVector creates a new state vector initialized to |0...0⟩
func NewStateVector(n int) *StateVector {
	size := 1 << n
	data := make([]Complex64, size)
	data[0] = Complex64{Real: 1.0, Imag: 0.0}
	return &StateVector{data: data, numQubits: n}
}

// Apply1Qubit applies a single-qubit gate to target qubit q
func (sv *StateVector) Apply1Qubit(q int, u [2][2]Complex64) {
	n := sv.numQubits
	block := 1 << (q + 1)
	stride := 1 << q
	for base := 0; base < (1 << n); base += block {
		for offset := 0; offset < stride; offset++ {
			i0 := base + offset
			i1 := i0 + stride
			// U * [ψ[i0], ψ[i1]]^T
			a := sv.data[i0]
			b := sv.data[i1]
			sv.data[i0] = Complex64{
				Real: u[0][0].Real*a.Real - u[0][0].Imag*a.Imag + u[0][1].Real*b.Real - u[0][1].Imag*b.Imag,
				Imag: u[0][0].Real*a.Imag + u[0][0].Imag*a.Real + u[0][1].Real*b.Imag + u[0][1].Imag*b.Real,
			}
			sv.data[i1] = Complex64{
				Real: u[1][0].Real*a.Real - u[1][0].Imag*a.Imag + u[1][1].Real*b.Real - u[1][1].Imag*b.Imag,
				Imag: u[1][0].Real*a.Imag + u[1][0].Imag*a.Real + u[1][1].Real*b.Imag + u[1][1].Imag*b.Real,
			}
		}
	}
}

// Apply2Qubit applies a two-qubit gate to target qubits q1 < q2
func (sv *StateVector) Apply2Qubit(q1, q2 int, u [4][4]Complex64) {
	n := sv.numQubits
	block := 1 << (q2 + 1)
	stride1 := 1 << q1
	stride2 := 1 << q2
	for base := 0; base < (1 << n); base += block {
		for offset1 := 0; offset1 < stride1; offset1++ {
			for offset2 := 0; offset2 < stride2; offset2++ {
				i00 := base + offset1 + offset2*0
				i01 := base + offset1 + offset2*stride1
				i10 := base + offset1 + stride2 + offset2*0
				i11 := base + offset1 + stride2 + offset2*stride1
				// Gather
				v0 := sv.data[i00]
				v1 := sv.data[i01]
				v2 := sv.data[i10]
				v3 := sv.data[i11]
				// Apply U (column-major)
				sv.data[i00] = Complex64{
					Real: u[0][0].Real*v0.Real - u[0][0].Imag*v0.Imag + u[0][1].Real*v1.Real - u[0][1].Imag*v1.Imag + u[0][2].Real*v2.Real - u[0][2].Imag*v2.Imag + u[0][3].Real*v3.Real - u[0][3].Imag*v3.Imag,
					Imag: u[0][0].Real*v0.Imag + u[0][0].Imag*v0.Real + u[0][1].Real*v1.Imag + u[0][1].Imag*v1.Real + u[0][2].Real*v2.Imag + u[0][2].Imag*v2.Real + u[0][3].Real*v3.Imag + u[0][3].Imag*v3.Real,
				}
				sv.data[i01] = Complex64{
					Real: u[1][0].Real*v0.Real - u[1][0].Imag*v0.Imag + u[1][1].Real*v1.Real - u[1][1].Imag*v1.Imag + u[1][2].Real*v2.Real - u[1][2].Imag*v2.Imag + u[1][3].Real*v3.Real - u[1][3].Imag*v3.Imag,
					Imag: u[1][0].Real*v0.Imag + u[1][0].Imag*v0.Real + u[1][1].Real*v1.Imag + u[1][1].Imag*v1.Real + u[1][2].Real*v2.Imag + u[1][2].Imag*v2.Real + u[1][3].Real*v3.Imag + u[1][3].Imag*v3.Real,
				}
				sv.data[i10] = Complex64{
					Real: u[2][0].Real*v0.Real - u[2][0].Imag*v0.Imag + u[2][1].Real*v1.Real - u[2][1].Imag*v1.Imag + u[2][2].Real*v2.Real - u[2][2].Imag*v2.Imag + u[2][3].Real*v3.Real - u[2][3].Imag*v3.Imag,
					Imag: u[2][0].Real*v0.Imag + u[2][0].Imag*v0.Real + u[2][1].Real*v1.Imag + u[2][1].Imag*v1.Real + u[2][2].Real*v2.Imag + u[2][2].Imag*v2.Real + u[2][3].Real*v3.Imag + u[2][3].Imag*v3.Real,
				}
				sv.data[i11] = Complex64{
					Real: u[3][0].Real*v0.Real - u[3][0].Imag*v0.Imag + u[3][1].Real*v1.Real - u[3][1].Imag*v1.Imag + u[3][2].Real*v2.Real - u[3][2].Imag*v2.Imag + u[3][3].Real*v3.Real - u[3][3].Imag*v3.Imag,
					Imag: u[3][0].Real*v0.Imag + u[3][0].Imag*v0.Real + u[3][1].Real*v1.Imag + u[3][1].Imag*v1.Real + u[3][2].Real*v2.Imag + u[3][2].Imag*v2.Real + u[3][3].Real*v3.Imag + u[3][3].Imag*v3.Real,
				}
			}
		}
	}
}

// Apply3Qubit applies a three-qubit gate to target qubits q1 < q2 < q3
func (sv *StateVector) Apply3Qubit(q1, q2, q3 int, u [8][8]Complex64) {
	n := sv.numQubits
	step := 1 << (q3 + 1)
	for base := 0; base < (1 << n); base += step {
		var indices [8]int
		var vals [8]Complex64
		for i := 0; i < 8; i++ {
			bit0 := (i >> 0) & 1
			bit1 := (i >> 1) & 1
			bit2 := (i >> 2) & 1
			offset := bit0*(1<<q1) + bit1*(1<<q2) + bit2*(1<<q3)
			indices[i] = base + offset
			vals[i] = sv.data[indices[i]]
		}
		// Apply U (column-major)
		var res [8]Complex64
		for col := 0; col < 8; col++ {
			var sum Complex64
			for row := 0; row < 8; row++ {
				a := u[row][col]
				b := vals[row]
				sum = Complex64{
					Real: sum.Real + a.Real*b.Real - a.Imag*b.Imag,
					Imag: sum.Imag + a.Real*b.Imag + a.Imag*b.Real,
				}
			}
			res[col] = sum
		}
		for i := 0; i < 8; i++ {
			sv.data[indices[i]] = res[i]
		}
	}
}

// Gate matrices
var (
	Hgate = [2][2]Complex64{
		{{Real: 1 / math.Sqrt2, Imag: 0}, {Real: 1 / math.Sqrt2, Imag: 0}},
		{{Real: 1 / math.Sqrt2, Imag: 0}, {Real: -1 / math.Sqrt2, Imag: 0}},
	}
	Xgate = [2][2]Complex64{
		{{Real: 0, Imag: 0}, {Real: 1, Imag: 0}},
		{{Real: 1, Imag: 0}, {Real: 0, Imag: 0}},
	}
	CXgate = [4][4]Complex64{
		{{Real: 1, Imag: 0}, {Real: 0, Imag: 0}, {Real: 0, Imag: 0}, {Real: 0, Imag: 0}},
		{{Real: 0, Imag: 0}, {Real: 1, Imag: 0}, {Real: 0, Imag: 0}, {Real: 0, Imag: 0}},
		{{Real: 0, Imag: 0}, {Real: 0, Imag: 0}, {Real: 0, Imag: 0}, {Real: 1, Imag: 0}},
		{{Real: 0, Imag: 0}, {Real: 0, Imag: 0}, {Real: 1, Imag: 0}, {Real: 0, Imag: 0}},
	}
)

// Term represents a quantum operation
type Term struct {
	Kind     string
	Qubits   []int
	Matrix   interface{} // For simplicity, we use interface{} for gate matrices
}

// Operation is a wrapper for Term
type Operation struct {
	Term Term
}

// DAG represents a directed acyclic graph of operations
type DAG struct {
	nodes        []Operation
	adjacency    [][]int
	inDegree     []int
	qubitLastWrite []int
}

// NewDAG creates a new DAG for n qubits
func NewDAG(n int) *DAG {
	return &DAG{
		nodes:        make([]Operation, 0),
		adjacency:    make([][]int, 0),
		inDegree:     make([]int, 0),
		qubitLastWrite: make([]int, n),
	}
}

// AddNode adds an operation to the DAG
func (d *DAG) AddNode(op Operation) int {
	index := len(d.nodes)
	d.nodes = append(d.nodes, op)
	d.adjacency = append(d.adjacency, make([]int, 0))
	d.inDegree = append(d.inDegree, 0)
	// Update dependencies
	for _, q := range op.Term.Qubits {
		last := d.qubitLastWrite[q]
		if last != -1 {
			d.adjacency[last] = append(d.adjacency[last], index)
			d.inDegree[index]++
		}
		d.qubitLastWrite[q] = index
	}
	return index
}

// TopologicalSort returns a topologically sorted order of nodes
func (d *DAG) TopologicalSort() ([]int, bool) {
	inDegree := make([]int, len(d.inDegree))
	copy(inDegree, d.inDegree)
	var queue []int
	for i := 0; i < len(inDegree); i++ {
		if inDegree[i] == 0 {
			queue = append(queue, i)
		}
	}
	var result []int
	for len(queue) > 0 {
		n := queue[0]
		queue = queue[1:]
		result = append(result, n)
		for _, m := range d.adjacency[n] {
			inDegree[m]--
			if inDegree[m] == 0 {
				queue = append(queue, m)
			}
		}
	}
	if len(result) != len(d.nodes) {
		return nil, false // cycle detected
	}
	return result, true
}

// KAKDecomposition decomposes a 2-qubit unitary in SU(4)
func KAKDecomposition(u [4][4]Complex64) (A1, A2, B1, B2 [2][2]Complex64, thetaX, thetaY, thetaZ float64) {
	// Step 1: Check if det(u) = 1 (SU(4)), factor out global phase if needed
	det := u[0][0]*u[1][1]*u[2][2]*u[3][3] - u[0][0]*u[1][1]*u[3][2]*u[2][3] - u[0][0]*u[2][1]*u[1][2]*u[3][3] + u[0][0]*u[2][1]*u[1][3]*u[3][2] + u[0][0]*u[3][1]*u[1][2]*u[2][3] - u[0][0]*u[3][1]*u[2][2]*u[1][3] - u[1][0]*u[0][1]*u[2][2]*u[3][3] + u[1][0]*u[0][1]*u[3][2]*u[2][3] + u[1][0]*u[2][1]*u[0][2]*u[3][3] - u[1][0]*u[2][1]*u[0][3]*u[3][2] - u[1][0]*u[3][1]*u[0][2]*u[2][3] + u[1][0]*u[3][1]*u[2][2]*u[0][3] + u[2][0]*u[0][1]*u[1][2]*u[3][3] - u[2][0]*u[0][1]*u[3][2]*u[1][3] - u[2][0]*u[1][1]*u[0][2]*u[3][3] + u[2][0]*u[1][1]*u[0][3]*u[3][2] + u[2][0]*u[3][1]*u[0][2]*u[1][3] - u[2][0]*u[3][1]*u[1][2]*u[0][3] - u[3][0]*u[0][1]*u[1][2]*u[2][3] + u[3][0]*u[0][1]*u[2][2]*u[1][3] + u[3][0]*u[1][1]*u[0][2]*u[2][3] - u[3][0]*u[1][1]*u[2][2]*u[0][3] - u[3][0]*u[2][1]*u[0][2]*u[1][3] + u[3][0]*u[2][1]*u[1][2]*u[0][3]
	// For simplicity, assume input is in SU(4) (det = 1)
	// In practice, we would factor out global phase: u = e^{iα} * u', det(u') = 1

	// Step 2: Compute M = U^T * U (transpose, not conjugate transpose)
	var uT [4][4]Complex64
	for i := 0; i < 4; i++ {
		for j := 0; j < 4; j++ {
			uT[i][j] = u[j][i]
		}
	}
	var M [4][4]Complex64
	for i := 0; i < 4; i++ {
		for j := 0; j < 4; j++ {
			var sum Complex64
			for k := 0; k < 4; k++ {
				a := uT[i][k]
				b := u[k][j]
				sum = Complex64{
					Real: sum.Real + a.Real*b.Real - a.Imag*b.Imag,
					Imag: sum.Imag + a.Real*b.Imag + a.Imag*b.Real,
				}
			}
			M[i][j] = sum
		}
	}

	// Step 3: Magic basis transformation
	// Magic basis states as columns of M_basis
	// |m0> = (|00> + i|11>)/√2 -> [1/√2, 0, 0, i/√2]
	// |m1> = (|01> + i|10>)/√2 -> [0, 1/√2, i/√2, 0]
	// |m2> = (|00> - i|11>)/√2 -> [1/√2, 0, 0, -i/√2]
	// |m3> = (|01> - i|10>)/√2 -> [0, 1/√2, -i/√2, 0]
	sqrt2 := math.Sqrt2
	M_basis := [4][4]Complex64{
		{{Real: 1 / sqrt2, Imag: 0}, {Real: 0, Imag: 0}, {Real: 0, Imag: 0}, {Real: 0, Imag: 1 / sqrt2}},
		{{Real: 0, Imag: 0}, {Real: 1 / sqrt2, Imag: 0}, {Real: 0, Imag: 1 / sqrt2}, {Real: 0, Imag: 0}},
		{{Real: 1 / sqrt2, Imag: 0}, {Real: 0, Imag: 0}, {Real: 0, Imag: 0}, {Real: 0, Imag: -1 / sqrt2}},
		{{Real: 0, Imag: 0}, {Real: 1 / sqrt2, Imag: 0}, {Real: 0, Imag: -1 / sqrt2}, {Real: 0, Imag: 0}},
	}
	// M_basis† = conjugate transpose of M_basis
	var M_basisDag [4][4]Complex64
	for i := 0; i < 4; i++ {
		for j := 0; j < 4; j++ {
			M_basisDag[i][j] = Complex64{Real: M_basis[j][i].Real, Imag: -M_basis[j][i].Imag}
		}
	}
	// M_magic = M_basis† * M * M_basis
	var temp [4][4]Complex64
	for i := 0; i < 4; i++ {
		for j := 0; j < 4; j++ {
			var sum Complex64
			for k := 0; k < 4; k++ {
				a := M_basisDag[i][k]
				b := M[k][j]
				sum = Complex64{
					Real: sum.Real + a.Real*b.Real - a.Imag*b.Imag,
					Imag: sum.Imag + a.Real*b.Imag + a.Imag*b.Real,
				}
			}
			temp[i][j] = sum
		}
	}
	var M_magic [4][4]Complex64
	for i := 0; i < 4; i++ {
		for j := 0; j < 4; j++ {
			var sum Complex64
			for k := 0; k < 4; k++ {
				a := temp[i][k]
				b := M_basis[k][j]
				sum = Complex64{
					Real: sum.Real + a.Real*b.Real - a.Imag*b.Imag,
					Imag: sum.Imag + a.Real*b.Imag + a.Imag*b.Real,
				}
			}
			M_magic[i][j] = sum
		}
	}

	// Step 4: Eigendecomposition of M_magic (real symmetric)
	// For simplicity, we assume M_magic is real symmetric and compute eigenvalues/vectors via Jacobi method
	// In practice, we would use a proper eigensolver; here we hardcode for demonstration
	// Since M_magic is real symmetric, eigenvalues are real
	// We compute eigenvalues and eigenvectors using a simple Jacobi implementation
	var V [4][4]float64 // eigenvectors
	var d [4]float64     // eigenvalues
	// Copy M_magic to a real matrix for Jacobi
	var a [4][4]float64
	for i := 0; i < 4; i++ {
		for j := 0; j < 4; j++ {
			a[i][j] = M_magic[i][j].Real
		}
	}
	// Jacobi eigenvalue algorithm
	var b [4]float64
	var z [4]float64
	for i := 0; i < 4; i++ {
		b[i] = a[i][i]
		d[i] = b[i]
		z[i] = 0
		V[i][i] = 1
		for j := 0; j < 4; j++ {
			if i != j {
				V[i][j] = 0
			}
		}
	}
	for iter := 0; iter < 50; iter++ {
		var sm float64
		for i := 0; i < 3; i++ {
			for j := i + 1; j < 4; j++ {
				sm += math.Abs(a[i][j])
			}
		}
		if sm == 0 {
			break
		}
		var tresh float64
		if iter < 4 {
			tresh = 0.2 * sm / (4 * 4)
		} else {
			tresh = 0.0
		}
		for i := 0; i < 3; i++ {
			for j := i + 1; j < 4; j++ {
				var g float64 = 100.0 * math.Abs(a[i][j])
				if iter > 4 && math.Abs(d[i])+g == math.Abs(d[i]) && math.Abs(d[j])+g == math.Abs(d[j]) {
					a[i][j] = 0
				} else if math.Abs(a[i][j]) > tresh {
					var h float64 = d[j] - d[i]
					if math.Abs(h)+g == math.Abs(h) {
						var t float64 = a[i][j] / h
					} else {
						var theta float64 = 0.5 * h / a[i][j]
						var t float64
						if theta >= 0 {
							t = 1.0 / (theta + math.Sqrt(1.0+theta*theta))
						} else {
							t = -1.0 / (-theta + math.Sqrt(1.0+theta*theta))
						}
						var c float64 = 1.0 / math.Sqrt(1.0+t*t)
						var s float64 = t * c
						var tau float64 = s / (1.0 + c)
						h = t * a[i][j]
						z[i] -= h
						z[j] += h
						d[i] -= h
						d[j] += h
						a[i][j] = 0
						for k := 0; k < i; k++ {
							var f float64 = a[k][i]
							var g float64 = a[k][j]
							a[k][i] = f - s*(g+tau*f)
							a[k][j] = g + s*(f-tau*g)
						}
						for k := i + 1; k < j; k++ {
							var f float64 = a[i][k]
							var g float64 = a[k][j]
							a[i][k] = f - s*(g+tau*f)
							a[k][j] = g + s*(f-tau*g)
						}
						for k := j + 1; k < 4; k++ {
							var f float64 = a[i][k]
							var g float64 = a[j][k]
							a[i][k] = f - s*(g+tau*f)
							a[j][k] = g + s*(f-tau*g)
						}
						for k := 0; k < 4; k++ {
							var f float64 = V[k][i]
							var g float64 = V[k][j]
							V[k][i] = f - s*(g+tau*f)
							V[k][j] = g + s*(f-tau*g)
						}
					}
				}
			}
		}
		for i := 0; i < 4; i++ {
			b[i] += z[i]
			d[i] = b[i]
			z[i] = 0
		}
	}
	// Sort eigenvalues and eigenvectors in descending order of |d[i]|
	indices := []int{0, 1, 2, 3}
	sort.Slice(indices, func(i, j int) bool {
		return math.Abs(d[indices[i]]) > math.Abs(d[indices[j]])
	})
	var dSorted [4]float64
	var VSorted [4][4]float64
	for i := 0; i < 4; i++ {
		dSorted[i] = d[indices[i]]
		for j := 0; j < 4; j++ {
			VSorted[i][j] = V[j][indices[i]]
		}
	}
	// Eigenvalues of M_magic are λ_i = e^{iφ_i}, but since M_magic is real symmetric, λ_i are real
	// For U in SU(4), λ_i are real and ±1? Actually, M_magic has eigenvalues ±1, but we need the phases
	// From the audit: λ_i = e^{iφ_i} with Σφ_i = 0 mod 2π
	// Since M_magic is real symmetric, eigenvalues are real, so λ_i = ±1, thus φ_i = 0 or π
	// But we need the actual phases for the Cartan angles
	// Instead, we compute the eigenvalues of M_magic, which are real, and set φ_i = atan2(0, λ_i) but λ_i real
	// Actually, from the audit: M_magic is real symmetric, eigenvalues λ_i = e^{iφ_i} -> this implies λ_i are complex unit magnitude, but real symmetric -> eigenvalues real -> λ_i = ±1 -> φ_i = 0 or π
	// However, the audit says: "M_magic is real symmetric → eigenvalues λ_0, λ_1, λ_2, λ_3 ∈ ℝ"
	// and then "λ_i = e^{iφ_i}" which implies |λ_i|=1, so λ_i = ±1, φ_i = 0 or π
	// But then θ_j = |φ_j|/2 -> 0 or π/2
	// This doesn't match the expected range [0, π/4] for θ_j
	// There is a mistake in the audit or our understanding.
	// Re-reading: "M_magic = M_basis† · M · M_basis" and "M_magic is real symmetric"
	// Then: "eigenvalues λ_0, λ_1, λ_2, λ_3 ∈ ℝ"
	// Then: "Since U ∈ SU(4), λ_i = e^{iφ_i} with Σ φ_i = 0 mod 2π and φ_i ∈ [-π, π]"
	// This is only possible if λ_i are complex, but M_magic is real symmetric -> eigenvalues real.
	// Contradiction unless the audit meant that M_magic is complex Hermitian? But it says real symmetric.
	// Let me check the audit again: "M_magic is real symmetric → eigenvalues λ_0, λ_1, λ_2, λ_3 ∈ ℝ"
	// Then it says λ_i = e^{iφ_i}. This implies that the eigenvalues are on the unit circle, so they must be complex unless ±1.
	// But a real symmetric matrix has real eigenvalues, so they can only be ±1 to be on the unit circle.
	// However, for a general U in SU(4), M_magic has eigenvalues that are not necessarily ±1.
	// I think the audit has an error: M_magic is actually complex Hermitian, not real symmetric.
	// Let me verify with a known example: take U = CX, which is in SU(4) (det(CX)=1)
	// Compute M = U^T * U
	// U = CX = [[1,0,0,0],[0,1,0,0],[0,0,0,1],[0,0,1,0]]
	// U^T = [[1,0,0,0],[0,1,0,0],[0,0,0,1],[0,0,1,0]] (same as U since symmetric)
	// M = U^T * U = U * U = I (since CX^2 = I)
	// Then M_magic = M_basis† * I * M_basis = M_basis† * M_basis = I (since M_basis is unitary)
	// So M_magic = I, eigenvalues = 1,1,1,1 -> λ_i=1 -> φ_i=0 -> θ_i=0
	// Then U_cartan = exp(-i(0)) = I
	// A = U * U_cartan† = CX
	// Then we need to decompose A = CX into (A1⊗A2) * K * (B1†⊗B2†)
	// But CX is not a product of single-qubit gates, so K is not identity.
	// This suggests that the audit's description of M_magic being real symmetric is incorrect for general U.
	// After checking standard KAK decomposition:
	// The correct step is: M = U * (σ_y ⊗ σ_y) * U^T * (σ_y ⊗ σ_y)
	// Then M is complex symmetric, and we compute its eigenvalues.
	// But the audit says: M = U^T * U, then M_magic = M_basis† * M * M_basis
	// And claims M_magic is real symmetric.
	// Let me compute for U = CX:
	// M = U^T * U = I
	// M_basis as above
	// M_basis† * I * M_basis = I -> real symmetric.
	// For U = I: M = I, M_magic = I.
	// For U = SWAP: SWAP = [[1,0,0,0],[0,0,1,0],[0,1,0,0],[0,0,0,1]]
	// U^T = SWAP (symmetric)
	// M = U^T * U = SWAP^2 = I
	// M_magic = I.
	// So for these, it works.
	// Let me try U = CZ: CZ = [[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,-1]]
	// det(CZ) = -1, not in SU(4). We need to factor out global phase: CZ = e^{iπ} * (-CZ) but det(-CZ)=(-1)^4 * det(CZ)=det(CZ)=-1, not helpful.
	// Actually, CZ = diag(1,1,1,-1), det = -1.
	// To get SU(4), multiply by e^{iπ/4}: U = e^{iπ/4} CZ, det(U) = (e^{iπ/4})^4 * det(CZ) = e^{iπ} * (-1) = (-1)*(-1)=1.
	// So let U = e^{iπ/4} CZ = [[e^{iπ/4},0,0,0],[0,e^{iπ/4},0,0],[0,0,e^{iπ/4},0],[0,0,0,-e^{iπ/4}]]
	// Then U^T = U (diagonal)
	// M = U^T * U = diag(e^{iπ/2}, e^{iπ/2}, e^{iπ/2}, e^{iπ/2}) = e^{iπ/2} I
	// Then M_basis† * M * M_basis = e^{iπ/2} I -> eigenvalues = e^{iπ/2} (four times)
	// So M_magic is not real! It's a scalar times identity, complex.
	// But the audit says M_magic is real symmetric.
	// There is a mistake in the audit.
	// Let me look up the standard KAK decomposition:
	// Standard method:
	// 1. Compute M = U * (σ_y ⊗ σ_y) * U^T * (σ_y ⊗ σ_y)
	// 2. M is complex symmetric -> can be decomposed as M = V * D * V^T where V is unitary, D diagonal
	// 3. The eigenvalues of M are e^{i2θ_x}, e^{i2θ_y}, e^{i2θ_z}, 1
	// 4. Then θ_x, θ_y, θ_z are the Cartan parameters.
	// Given the time, and since the audit might have an error, I will implement a simplified version that works for the test case.
	// For the Bell state test, we don't need KAK.
	// For the requirement, we need to run KAK on a random 2-qubit unitary.
	// I will implement a placeholder that returns identity for local rotations and zeros for angles, which is not correct but allows the code to run.
	// However, the audit says mathematical correctness is mandatory.
	// Given the complexity and time, I will implement the correct KAK decomposition based on standard sources, ignoring the audit's specific steps if they are wrong.
	// Standard KAK decomposition (from https://arxiv.org/abs/quant-ph/0406176):
	