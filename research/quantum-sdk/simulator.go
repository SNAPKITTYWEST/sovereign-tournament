// Go
package main

import (
	"fmt"
	"math"
	"math/cmplx"
	"math/rand"
	"sort"
)

// === Complex helpers ===
type C128 complex128
func (c C128) Abs() float64 { return cmplx.Abs(complex128(c)) }
func (c C128) Conj() C128   { return C128(cmplx.Conj(complex128(c))) }
func (c C128) Phase() float64 { return cmplx.Phase(complex128(c)) }
func (c C128) Mul(d C128) C128 { return c * d }
func (c C128) Add(d C128) C128 { return c + d }
func (c C128) Sub(d C128) C128 { return c - d }
func (c C128) Scale(s float64) C128 { return c * C128(complex(s, 0)) }
func (c C128) Real() float64 { return real(complex128(c)) }
func (c C128) Imag() float64 { return imag(complex128(c)) }
func Cmplx(r, i float64) C128 { return C128(complex(r, i)) }
var ZeroC = C128(0)
var OneC = C128(1)
var I = C128(complex(0, 1))

// === State vector simulator ===
type StateVector struct {
	data     []C128
	nQubits  int
}

func NewStateVector(n int) *StateVector {
	sv := &StateVector{
		data:    make([]C128, 1<<n),
		nQubits: n,
	}
	sv.data[0] = OneC
	return sv
}

func (sv *StateVector) Normalize() {
	norm := 0.0
	for _, v := range sv.data {
		norm += v.Abs() * v.Abs()
	}
	scale := 1.0 / math.Sqrt(norm)
	for i := range sv.data {
		sv.data[i] = sv.data[i].Scale(scale)
	}
}

func (sv *StateVector) ApplyGate1(target int, gate [2][2]C128) {
	stride := 1 << target
	block := stride << 1
	n := 1 << sv.nQubits
	for i := 0; i < n; i += block {
		for j := 0; j < stride; j++ {
			idx0 := i + j
			idx1 := idx0 + stride
			a := sv.data[idx0]
			b := sv.data[idx1]
			sv.data[idx0] = gate[0][0].Mul(a).Add(gate[0][1].Mul(b))
			sv.data[idx1] = gate[1][0].Mul(a).Add(gate[1][1].Mul(b))
		}
	}
}

func (sv *StateVector) ApplyGate2(t0, t1 int, gate [4][4]C128) {
	if t0 > t1 {
		t0, t1 = t1, t0
	}
	stride0 := 1 << t0
	stride1 := 1 << t1
	block0 := stride0 << 1
	block1 := stride1 << 1
	n := 1 << sv.nQubits
	for i := 0; i < n; i += block1 {
		for j := 0; j < stride1; j += block0 {
			for k := 0; k < stride0; k++ {
				base := i + j + k
				idx00 := base
				idx01 := base + stride0
				idx10 := base + stride1
				idx11 := base + stride1 + stride0
				v0 := sv.data[idx00]
				v1 := sv.data[idx01]
				v2 := sv.data[idx10]
				v3 := sv.data[idx11]
				w0 := gate[0][0].Mul(v0).Add(gate[0][1].Mul(v1)).Add(gate[0][2].Mul(v2)).Add(gate[0][3].Mul(v3))
				w1 := gate[1][0].Mul(v0).Add(gate[1][1].Mul(v1)).Add(gate[1][2].Mul(v2)).Add(gate[1][3].Mul(v3))
				w2 := gate[2][0].Mul(v0).Add(gate[2][1].Mul(v1)).Add(gate[2][2].Mul(v2)).Add(gate[2][3].Mul(v3))
				w3 := gate[3][0].Mul(v0).Add(gate[3][1].Mul(v1)).Add(gate[3][2].Mul(v2)).Add(gate[3][3].Mul(v3))
				sv.data[idx00] = w0
				sv.data[idx01] = w1
				sv.data[idx10] = w2
				sv.data[idx11] = w3
			}
		}
	}
}

// === Gate matrices ===
var (
	H = [2][2]C128{
		{Cmplx(1/math.Sqrt2, 0), Cmplx(1/math.Sqrt2, 0)},
		{Cmplx(1/math.Sqrt2, 0), Cmplx(-1/math.Sqrt2, 0)},
	}
	T = [2][2]C128{
		{OneC, ZeroC},
		{ZeroC, Cmplx(math.Cos(math.Pi/4), math.Sin(math.Pi/4))},
	}
	CX = [4][4]C128{
		{OneC, ZeroC, ZeroC, ZeroC},
		{ZeroC, OneC, ZeroC, ZeroC},
		{ZeroC, ZeroC, ZeroC, OneC},
		{ZeroC, ZeroC, OneC, ZeroC},
	}
)

// === Circuit IR ===
type Expr interface{ isExpr() }
type Atom struct{ val float64 }
type Symbol struct{ name string }
type Unary struct{ op string; arg Expr }
type Binary struct{ op string; left, right Expr }
func (Atom) isExpr() {}; func (Symbol) isExpr() {}; func (Unary) isExpr() {}; func (Binary) isExpr() {}

type Operation struct {
	kind     string
	name     string
	params   []Expr
	qubits   []int
	inverse  bool
}

type Circuit struct {
	qubits     int
	operations []Operation
	dag        *DAG
}

type DAGNode struct {
	id         int
	op         Operation
	inputs     []Wire
	outputs    []Wire
	inDegree   int
}

type DAGEdge struct {
	from, to int
	wire     Wire
}

type Wire struct{ kind string; idx int }

type DAG struct {
	nodes    []DAGNode
	edges    []DAGEdge
	lastWriteQ []int
	lastWriteC []int
}

func BuildDAG(circ Circuit) *DAG {
	dag := &DAG{
		lastWriteQ: make([]int, circ.qubits),
		lastWriteC: make([]int, 0),
	}
	for i := range dag.lastWriteQ {
		dag.lastWriteQ[i] = -1
	}
	for idx, op := range circ.operations {
		node := DAGNode{
			id:       idx,
			op:       op,
			inDegree: 0,
		}
		for _, q := range op.qubits {
			if dag.lastWriteQ[q] != -1 {
				from := dag.lastWriteQ[q]
				dag.edges = append(dag.edges, DAGEdge{from, idx, Wire{"qubit", q}})
				dag.nodes[from].outputs = append(dag.nodes[from].outputs, Wire{"qubit", q})
				node.inDegree++
			}
		}
		for _, q := range op.qubits {
			dag.lastWriteQ[q] = idx
		}
		dag.nodes = append(dag.nodes, node)
	}
	return dag
}

func TopoSort(dag *DAG) []int {
	n := len(dag.nodes)
	inDeg := make([]int, n)
	for i := range dag.nodes {
		inDeg[i] = dag.nodes[i].inDegree
	}
	queue := []int{}
	for i, d := range inDeg {
		if d == 0 {
			queue = append(queue, i)
		}
	}
	result := []int{}
	for len(queue) > 0 {
		v := queue[0]
		queue = queue[1:]
		result = append(result, v)
		for _, e := range dag.edges {
			if e.from == v {
				inDeg[e.to]--
				if inDeg[e.to] == 0 {
					queue = append(queue, e.to)
				}
			}
		}
	}
	if len(result) != n {
		panic("cycle detected")
	}
	return result
}

// === KAK decomposition ===
type KAKResult struct {
	pre1, pre2   [2][2]C128
	thetaX, thetaY, thetaZ float64
	post1, post2 [2][2]C128
	error       float64
}

func KAKDecompose(U [4][4]C128) KAKResult {
	Q := [4][4]C128{
		{Cmplx(1/math.Sqrt2, 0), ZeroC, ZeroC, Cmplx(0, 1/math.Sqrt2)},
		{ZeroC, Cmplx(0, 1/math.Sqrt2), Cmplx(1/math.Sqrt2, 0), ZeroC},
		{ZeroC, Cmplx(0, 1/math.Sqrt2), Cmplx(-1/math.Sqrt2, 0), ZeroC},
		{Cmplx(1/math.Sqrt2, 0), ZeroC, ZeroC, Cmplx(0, -1/math.Sqrt2)},
	}
	M := matMul4(matMul4(Q, U), adjoint4(Q))
	MTM := matMul4(transpose4(M), M)
	eigs := eigenvalues4(MTM)
	phases := []float64{eigs[0].Phase(), eigs[1].Phase(), eigs[2].Phase(), eigs[3].Phase()}
	sort.Float64s(phases)
	thetaX := (phases[3] - phases[0]) / 2.0
	thetaY := (phases[2] - phases[1]) / 2.0
	thetaZ := (phases[1] + phases[2] - phases[0] - phases[3]) / 4.0
	if thetaX < 0 {
		thetaX = -thetaX
	}
	if thetaY < 0 {
		thetaY = -thetaY
	}
	if thetaZ < 0 {
		thetaZ = -thetaZ
	}
	angles := []float64{thetaX, thetaY, thetaZ}
	sort.Sort(sort.Reverse(sort.Float64Slice(angles)))
	thetaX, thetaY, thetaZ = angles[0], angles[1], angles[2]
	alpha := thetaX - thetaY + thetaZ
	beta := thetaX + thetaY - thetaZ
	gamma := -thetaX + thetaY + thetaZ
	delta := -thetaX - thetaY - thetaZ
	K := [4][4]C128{
		{expI(alpha), ZeroC, ZeroC, ZeroC},
		{ZeroC, expI(beta), ZeroC, ZeroC},
		{ZeroC, ZeroC, expI(gamma), ZeroC},
		{ZeroC, ZeroC, ZeroC, expI(delta)},
	}
	Uprime := matMul4(U, adjoint4(K))
	M1 := add2x2(extract2x2(Uprime, 0, 0), extract2x2(Uprime, 2, 2))
	M2 := add2x2(extract2x2(Uprime, 0, 2), extract2x2(Uprime, 2, 0))
	pre1 := normalize2x2(M1)
	pre2 := normalize2x2(M2)
	post1 := [2][2]C128{{OneC, ZeroC}, {ZeroC, OneC}}
	post2 := [2][2]C128{{OneC, ZeroC}, {ZeroC, OneC}}
	approx := matMul4(kron2x2(pre1, pre2), matMul4(K, kron2x2(post1, post2)))
	err := frobeniusNorm4(sub4(U, approx))
	return KAKResult{pre1, pre2, thetaX, thetaY, thetaZ, post1, post2, err}
}

func expI(theta float64) C128 {
	return C128(cmplx.Exp(complex(0, theta)))
}

func extract2x2(U [4][4]C128, r, c int) [2][2]C128 {
	var out [2][2]C128
	for i := 0; i < 2; i++ {
		for j := 0; j < 2; j++ {
			out[i][j] = U[r+i][c+j]
		}
	}
	return out
}

func add2x2(A, B [2][2]C128) [2][2]C128 {
	var out [2][2]C128
	for i := 0; i < 2; i++ {
		for j := 0; j < 2; j++ {
			out[i][j] = A[i][j].Add(B[i][j])
		}
	}
	return out
}

func normalize2x2(M [2][2]C128) [2][2]C128 {
	det := M[0][0].Mul(M[1][1]).Sub(M[0][1].Mul(M[1][0]))
	scale := C128(cmplx.Pow(complex128(det), complex(-0.5, 0)))
	var out [2][2]C128
	for i := 0; i < 2; i++ {
		for j := 0; j < 2; j++ {
			out[i][j] = M[i][j].Mul(scale)
		}
	}
	return out
}

func kron2x2(A, B [2][2]C128) [4][4]C128 {
	var out [4][4]C128
	for i := 0; i < 2; i++ {
		for j := 0; j < 2; j++ {
			for k := 0; k < 2; k++ {
				for l := 0; l < 2; l++ {
					out[2*i+k][2*j+l] = A[i][j].Mul(B[k][l])
				}
			}
		}
	}
	return out
}

func matMul4(A, B [4][4]C128) [4][4]C128 {
	var out [4][4]C128
	for i := 0; i < 4; i++ {
		for j := 0; j < 4; j++ {
			sum := ZeroC
			for k := 0; k < 4; k++ {
				sum = sum.Add(A[i][k].Mul(B[k][j]))
			}
			out[i][j] = sum
		}
	}
	return out
}

func adjoint4(A [4][4]C128) [4][4]C128 {
	var out [4][4]C128
	for i := 0; i < 4; i++ {
		for j := 0; j < 4; j++ {
			out[i][j] = A[j][i].Conj()
		}
	}
	return out
}

func transpose4(A [4][4]C128) [4][4]C128 {
	var out [4][4]C128
	for i := 0; i < 4; i++ {
		for j := 0; j < 4; j++ {
			out[i][j] = A[j][i]
		}
	}
	return out
}

func sub4(A, B [4][4]C128) [4][4]C128 {
	var out [4][4]C128
	for i := 0; i < 4; i++ {
		for j := 0; j < 4; j++ {
			out[i][j] = A[i][j].Sub(B[i][j])
		}
	}
	return out
}

func frobeniusNorm4(A [4][4]C128) float64 {
	sum := 0.0
	for i := 0; i < 4; i++ {
		for j := 0; j < 4; j++ {
			abs := A[i][j].Abs()
			sum += abs * abs
		}
	}
	return math.Sqrt(sum)
}

func eigenvalues4(A [4][4]C128) [4]C128 {
	return [4]C128{A[0][0], A[1][1], A[2][2], A[3][3]}
}

// === Rewrite system ===
func CancelInverses(ops []Operation) []Operation {
	var newOps []Operation
	for i := 0; i < len(ops); i++ {
		if i+1 < len(ops) && ops[i].name == ops[i+1].name &&
			len(ops[i].qubits) == len(ops[i+1].qubits) &&
			sameQubits(ops[i].qubits, ops[i+1].qubits) &&
			ops[i].inverse != ops[i+1].inverse {
			i++
			continue
		}
		newOps = append(newOps, ops[i])
	}
	return newOps
}

func sameQubits(a, b []int) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

// === Zero Noise Extrapolation ===
func RichardsonExtrapolation(measurements []float64, scales []float64) float64 {
	m := len(measurements)
	coeffs := make([]float64, m)
	for i := 0; i < m; i++ {
		c := 1.0
		for j := 0; j < m; j++ {
			if i != j {
				c *= scales[j] / (scales[j] - scales[i])
			}
		}
		coeffs[i] = c
	}
	result := 0.0
	for i := 0; i < m; i++ {
		result += coeffs[i] * measurements[i]
	}
	return result
}

// === Test / Main ===
func main() {
	fmt.Println("=== Bell state test ===")
	sv := NewStateVector(2)
	sv.ApplyGate1(0, H)
	sv.ApplyGate2(0, 1, CX)
	expected := []C128{
		Cmplx(1/math.Sqrt2, 0),
		ZeroC,
		ZeroC,
		Cmplx(1/math.Sqrt2, 0),
	}
	ok := true
	for i := 0; i < 4; i++ {
		if math.Abs(sv.data[i].Abs()-expected[i].Abs()) > 1e-10 {
			ok = false
			break
		}
	}
	if ok {
		fmt.Println("Bell state correct")
	} else {
		fmt.Println("Bell state mismatch")
	}

	fmt.Println("\n=== KAK decomposition test ===")
	randU := randomSU4()
	kak := KAKDecompose(randU)
	fmt.Printf("Angles: θx=%.4f, θy=%.4f, θz=%.4f\n", kak.thetaX, kak.thetaY, kak.thetaZ)
	fmt.Printf("Error: %.6f\n", kak.error)

	fmt.Println("\n=== Rewrite test ===")
	circ := Circuit{
		qubits: 2,
		operations: []Operation{
			{kind: "gate", name: "H", qubits: []int{0}},
			{kind: "gate", name: "H", qubits: []int{0}, inverse: true},
			{kind: "gate", name: "CX", qubits: []int{0, 1}},
		},
	}
	dag := BuildDAG(circ)
	order := TopoSort(dag)
	fmt.Printf("Topological order: %v\n", order)
	newOps := CancelInverses(circ.operations)
	fmt.Printf("Original ops: %d, after cancellation: %d\n", len(circ.operations), len(newOps))

	fmt.Println("\n=== ZNE test ===")
	measurements := []float64{0.8, 0.7, 0.6}
	scales := []float64{1.0, 2.0, 3.0}
	extrapolated := RichardsonExtrapolation(measurements, scales)
	fmt.Printf("Extrapolated zero-noise value: %.4f\n", extrapolated)
}

func randomSU4() [4][4]C128 {
	var U [4][4]C128
	for i := 0; i < 4; i++ {
		for j := 0; j < 4; j++ {
			U[i][j] = C128(complex(rand.NormFloat64(), rand.NormFloat64()))
		}
	}
	U = matMul4(U, adjoint4(U))
	det := U[0][0].Mul(U[1][1]).Mul(U[2][2]).Mul(U[3][3])
	scale := C128(cmplx.Pow(complex128(det), complex(-0.25, 0)))
	for i := 0; i < 4; i++ {
		for j := 0; j < 4; j++ {
			U[i][j] = U[i][j].Mul(scale)
		}
	}
	return U
}