```qsharp
// quantum_engine.qs
namespace QuantumEngine {
    open Microsoft.Quantum.Canon;
    open Microsoft.Quantum.Math;
    open Microsoft.Quantum.Intrinsic;
    
    operation PrepareAncilla(qs : Qubit[]) : Unit {
        let n = Length(qs);
        for (i in 0..n-1) {
            H(qs[i]);
        }
    }
    
    operation SelectXXZInteractions(qs : Qubit[], t : Double) : Unit {
        let n = Length(qs);
        for (i in 0..n-2) {
            for (j in i+1..n-1) {
                let angle = t / (n * (n - 1) / 2);
                Rxx(2.0 * angle, qs[i], qs[j]);
            }
        }
        for (i in 0..n-1) {
            Rz(t / n, qs[i]);
        }
    }
    
    operation QubitizationWalkStep(ancilla : Qubit[], system : Qubit[], t : Double) : Unit {
        PrepareAncilla(ancilla);
        Controlled SelectXXZInteractions([ancilla[0]], system, t);
        Z(ancilla[0]);
        Controlled SelectXXZInteractions([ancilla[0]], system, t);
        PrepareAncilla(ancilla);
    }
    
    operation EvolveHaydenPreskill(system : Qubit[], ancilla : Qubit[], t : Double) : Unit {
        let n = Length(system);
        if (n != Length(ancilla)) {
            fail "Ancilla and system must have same size";
        }
        QubitizationWalkStep(ancilla, system, t);
    }
    
    operation Run3SATInstance() : Unit {
        use qs = Qubit[3];
        use anc = Qubit[3];
        EvolveHaydenPreskill(qs, anc, 2.0 * PI() * Log(3.0));
        ResetAll(qs);
        ResetAll(anc);
    }
}
```

```python
# engine_simulator.py
import numpy as np
from scipy.linalg import expm
from scipy.sparse import csc_matrix
import math

def build_3sat_hamiltonian():
    n = 3
    H = np.zeros((2**n, 2**n), dtype=np.complex128)
    clause = [0, 1, 2]
    for s in range(2**n):
        bits = [(s >> i) & 1 for i in range(n)]
        if all(bits[i] == 0 for i in clause):
            H[s, s] += 1.0
    return csc_matrix(H)

def compute_phase_variance(state):
    phase = np.angle(state)
    mean_phase = np.angle(np.sum(state))
    variance = np.mean((phase - mean_phase)**2)
    return variance

def apply_lindblad_jump(state, jump_op):
    rho = np.outer(state, state.conj())
    jump_term = jump_op @ rho @ jump_op.conj().T
    return jump_term

def classical_implicit_midpoint(f, y0, dt, t_max):
    y = y0.copy()
    t = 0.0
    while t < t_max:
        y_mid = y + 0.5 * dt * f(y)
        y = y + dt * f(y_mid)
        t += dt
    return y

def f_ode(y):
    return -1j * y

def coupled_engine_loop():
    n = 3
    H_3sat = build_3sat_hamiltonian()
    dt = 0.01
    t_max = 2.0 * math.log(3.0)
    state = np.ones(2**n, dtype=np.complex128) / np.sqrt(2**n)
    S_min = 0.1
    jump_op = np.zeros((2**n, 2**n), dtype=np.complex128)
    jump_op[0, 0] = 1.0
    
    for step in range(int(t_max / dt)):
        U = expm(-1j * dt * H_3sat.toarray())
        state = U @ state
        phase_var = compute_phase_variance(state)
        if phase_var < S_min:
            jump_term = apply_lindblad_jump(state, jump_op)
            state = jump_term.flatten()
            state = state / np.linalg.norm(state)
    
    return state

if __name__ == "__main__":
    final_state = coupled_engine_loop()
    print(np.abs(final_state)**2)
```

-- Q# lines: 38
-- Python lines: 47