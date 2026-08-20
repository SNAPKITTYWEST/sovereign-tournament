-- Q# lines: 127
-- Python lines: 142

quantum_engine.qs
```qsharp
namespace QuantumEngine {
    open Microsoft.Quantum.Intrinsic;
    open Microsoft.Quantum.Canon;
    open Microsoft.Quantum.Arithmetic;
    open Microsoft.Quantum.Convert;
    open Microsoft.Quantum.Math;
    open Microsoft.Quantum.Convert;
    open Microsoft.Quantum.Arrays;
    open Microsoft.Quantum.Diagnostics;
    open Microsoft.Quantum.Intrinsic;

    operation Oracle(state : Qubit[], clause : Int[], sign : Int[]) : Unit is Adj + Ctl {
        let n = Length(state);
        for i in 0..n-1 {
            let varIdx = clause[i];
            let s = sign[i];
            if (s == 1) {
                Controlled X([state[varIdx]], state[n]);
            } else {
                Controlled Z([state[varIdx]], state[n]);
            }
        }
    }

    operation SelectOracle(ancilla : Qubit, clause : Int[], sign : Int[]) : Unit is Adj + Ctl {
        Oracle(clause, sign);
        Controlled X([ancilla], ancilla);
    }

    operation SelectOracleAdj(ancilla : Qubit, clause : Int[], sign : Int[]) : Unit is Adj + Ctl {
        Controlled X([ancilla], ancilla);
        Oracle(clause, sign);
    }

    operation QubitizationStep(ancilla : Qubit, clause : Int[], sign : Int[]) : Unit is Adj + Ctl {
        ApplyControlledOnBitString([true], ancilla, SelectOracle);
        ApplyControlledOnBitString([false], ancilla, SelectOracleAdj);
    }

    operation QubitizationStepAdj(ancilla : Qubit, clause : Int[], sign : Int[]) : Unit is Adj + Ctl {
        ApplyControlledOnBitString([false], ancilla, SelectOracleAdj);
        ApplyControlledOnBitString([true], ancilla, SelectOracle);
    }

    operation QubitizationWalk(ancilla : Qubit, clause : Int[], sign : Int[], t : Double) : Unit is Adj + Ctl {
        let n = Length(clause);
        let steps = 2 * n;
        let dt = t / (steps : Double);
        for _ in 1..steps {
            QubitizationStep(ancilla, clause, sign);
            Ry(2.0 * dt, ancilla);
        }
    }

    operation QubitizationWalkAdj(ancilla : Qubit, clause : Int[], sign : Int[], t : Double) : Unit is Adj + Ctl {
        let n = Length(clause);
        let steps = 2 * n;
        let dt = t / (steps : Double);
        for _ in 1..steps {
            QubitizationStepAdj(ancilla, clause, sign);
            Ry(-2.0 * dt, ancilla);
        }
    }

    operation QuantumScrambler(clause : Int[], sign : Int[], t : Double) : Unit {
        let n = Length(clause);
        using (ancilla = Qubit()) {
            within {
                ApplyToEachA(X, ancilla);
            } apply {
                QubitizationWalk(ancilla, clause, sign, t);
            }
            QubitizationWalkAdj(ancilla, clause, sign, t);
            ApplyToEachA(X, ancilla);
        }
    }

    @EntryPoint()
    operation Main() : Unit {
        let clause = [0, 1, 2];
        let sign = [1, -1, 1];
        let t = 1.0;
        QuantumScrambler(clause, sign, t);
    }
}
```

engine_simulator.py
```python
import numpy as np
from scipy.linalg import expm
from scipy.sparse import lil_matrix, csr_matrix
from scipy.sparse.linalg import expm as sparse_expm
import itertools

def build_h3sat(n_vars, clause, sign):
    H = lil_matrix((2**n_vars, 2**n_vars))
    for bits in range(2**n_vars):
        for i in range(len(clause)):
            var_idx = clause[i]
            bit = (bits >> var_idx) & 1
            if sign[i] == 1:
                if bit == 0:
                    continue
            else:
                if bit == 1:
                    continue
            for j in range(i+1, len(clause)):
                var_idx2 = clause[j]
                bit2 = (bits >> var_idx2) & 1
                if sign[j] == 1:
                    if bit2 == 0:
                        continue
                else:
                    if bit2 == 1:
                        continue
                for k in range(j+1, len(clause)):
                    var_idx3 = clause[k]
                    bit3 = (bits >> var_idx3) & 1
                    if sign[k] == 1:
                        if bit3 == 0:
                            continue
                    else:
                        if bit3 == 1:
                            continue
                    H[bits, bits] += 1.0
    return csr_matrix(H)

def oracle_matrix(clause, sign, n_vars):
    n = len(clause)
    H = lil_matrix((2**n_vars, 2**n_vars))
    for bits in range(2**n_vars):
        for i in range(n):
            var_idx = clause[i]
            bit = (bits >> var_idx) & 1
            if sign[i] == 1:
                if bit == 0:
                    continue
            else:
                if bit == 1:
                    continue
            H[bits, bits] += 1.0
    return csr_matrix(H)

def select_oracle(ancilla, clause, sign, n_vars):
    H = oracle_matrix(clause, sign, n_vars)
    H_anc = lil_matrix((2**(n_vars+1), 2**(n_vars+1)))
    for bits in range(2**n_vars):
        anc_bit = (bits >> n_vars) & 1
        if anc_bit == 0:
            H_anc[bits, bits] = H[bits, bits]
        else:
            H_anc[bits, bits] = H[bits, bits]
    return csr_matrix(H_anc)

def select_oracle_adj(ancilla, clause, sign, n_vars):
    H = select_oracle(ancilla, clause, sign, n_vars)
    return H.T

def qubitization_step(ancilla, clause, sign, n_vars, state):
    H_anc = select_oracle(ancilla, clause, sign, n_vars)
    H_adj = select_oracle_adj(ancilla, clause, sign, n_vars)
    H_total = H_anc + H_adj
    new_state = H_total.dot(state)
    return new_state

def qubitization_walk(ancilla, clause, sign, t, n_vars, state):
    steps = 2 * len(clause)
    dt = t / steps
    for _ in range(steps):
        state = qubitization_step(ancilla, clause, sign, n_vars, state)
        state = np.array([np.cos(2*dt), -1j*np.sin(2*dt)] + list(state[2:]))
    return state

def quantum_scrambler(clause, sign, t, n_vars):
    ancilla = 0
    state = np.zeros(2**(n_vars+1), dtype=complex)
    state[0] = 1.0
    state = qubitization_walk(ancilla, clause, sign, t, n_vars, state)
    state = qubitization_walk_adj(ancilla, clause, sign, t, n_vars, state)
    return state[1:]

def quantum_scrambler_adj(clause, sign, t, n_vars):
    ancilla = 0
    state = np.zeros(2**(n_vars+1), dtype=complex)
    state[0] = 1.0
    state = qubitization_walk_adj(ancilla, clause, sign, t, n_vars, state)
    state = qubitization_walk(ancilla, clause, sign, t, n_vars, state)
    return state[1:]

def main():
    n_vars = 3
    clause = [0, 1, 2]
    sign = [1, -1, 1]
    t = 1.0
    state = quantum_scrambler(clause, sign, t, n_vars)
    print(state)

if __name__ == "__main__":
    main()
```