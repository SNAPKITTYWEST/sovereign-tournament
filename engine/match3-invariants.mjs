#!/usr/bin/env node
// MATCH 3: GLM 5 vs Qwen3 Next 80B
// Challenge: QAL-0 Projector Family — 3-phase formalization pipeline
// Phase A: Liquid Haskell (NO SMT — create runtime manually)
// Phase B: Ada (create the runtime implementation)
// Phase C: Agda (extract ALL invariants from the Ada proof)
// WINNER: Most invariants extracted and proven in Agda
// BANNED: Rust, Go, D, Coq, Lean, TypeScript, JavaScript, Python

import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { writeFileSync, mkdirSync } from "fs";

const client = new BedrockRuntimeClient({ region: "us-east-1" });

const CONTESTANTS = [
  { id: "zai.glm-5", name: "GLM 5", shortName: "GLM5" },
  { id: "qwen.qwen3-next-80b-a3b", name: "Qwen3 Next 80B", shortName: "QWEN3" },
];

const QAL0_SPEC = `
# QAL-0 Parametric Projector Family — Formal Specification

## Core Mathematical Objects

### Bell States (4 basis states for single channel)
|Φ⁺⟩ = (1/√2)(|00⟩ + |11⟩)  — index (0,0)
|Ψ⁺⟩ = (1/√2)(|01⟩ + |10⟩)  — index (0,1)
|Φ⁻⟩ = (1/√2)(|00⟩ - |11⟩)  — index (1,0)
|Ψ⁻⟩ = (1/√2)(|01⟩ - |10⟩)  — index (1,1)

### 16×16 Clebsch-Gordan Matrix U_CG
Maps 4-qubit computational basis to 16 Bell product states.
U_CG is REAL ORTHOGONAL: U_CG^T · U_CG = I_16
Each row = |B_i⟩₍₀₎ ⊗ |B_j⟩₍₁₎ for i,j ∈ {0,1,2,3}

### Projector Family P_{i,j} (16 rank-1 projectors)
P_{i,j} = U_CG† |i,j⟩⟨i,j| U_CG

### Projector Invariants (MUST ALL BE PROVEN):
INV-1: Idempotent — P² = P
INV-2: Hermitian — P† = P
INV-3: Orthogonality — P_{i,j} · P_{k,l} = δ_{ik}δ_{jl} · P_{i,j}
INV-4: Completeness — Σ_{i,j} P_{i,j} = I₁₆
INV-5: Rank-1 — Tr(P_{i,j}) = 1
INV-6: U_CG orthogonality — U_CG^T · U_CG = I₁₆
INV-7: Bell state normalization — ⟨B_i|B_i⟩ = 1
INV-8: Bell state orthogonality — ⟨B_i|B_j⟩ = δ_{ij}

### Gate Decomposition Invariants:
INV-9: Toffoli correctness — TOFFOLI|a,b,c⟩ = |a,b,c⊕(a∧b)⟩
INV-10: MCX_4 correctness — MCX_4|c0,c1,c2,c3,t⟩ = |c0,c1,c2,c3,t⊕(c0∧c1∧c2∧c3)⟩
INV-11: Ancilla cleanup — ancilla starts |0⟩, ends |0⟩ after uncomputation
INV-12: Parametric X-layer self-inverse — applying pattern twice = identity

### Control Flow Invariants:
INV-13: Compile-time unrolling preserves semantics — for-loop expansion = sequential composition
INV-14: Bit-conditional gate = classically controlled unitary
INV-15: Ancilla scope — released ancilla cannot be referenced outside scope

### Algebraic Invariants (from the 1024-group acting on projectors):
INV-16: Character eigenvalue — ρ(x)|B_i⟩⊗|B_j⟩ = χ_{i,j}(x) · |B_i⟩⊗|B_j⟩
INV-17: Character is homomorphism — χ(x⊙y) = χ(x)·χ(y)
INV-18: Character orthogonality — (1/|C|)Σ_x χ_i(x)·χ_j(x)* = δ_{ij}

### Resource Count Invariants:
INV-19: T-count(Toffoli) = 7
INV-20: CX-count(PROJECT_CG_EXACT) ≤ 58
INV-21: Total ancilla ≤ 2 (nested allocation)

### Type-Level Invariants:
INV-22: Qubit linearity — each qubit used exactly once per time step
INV-23: No-cloning — qubit cannot appear in two gate arguments simultaneously
INV-24: Unitary preservation — composition of unitaries is unitary
`;

// ═══════════════════════════════════════════════════════════
// PHASE A: Liquid Haskell (no SMT — manual runtime proofs)
// ═══════════════════════════════════════════════════════════

const PHASE_A_PROMPT = `You are writing Liquid Haskell to formalize quantum projector invariants.

CRITICAL RULES:
- NO SMT solver. You must create refinement types that are checked by STRUCTURAL reasoning only.
- NO importing external libraries beyond base Haskell
- All proofs must be via refinement types and measures
- Every invariant must have a type signature that ENCODES the property

YOUR TASK: Formalize as many of these invariants as possible in Liquid Haskell:

${QAL0_SPEC}

REQUIREMENTS:
1. Define Matrix type with refinements for dimension
2. Define Projector type as {m : Matrix | mul m m == m}
3. Define Hermitian constraint
4. Define Orthogonal constraint
5. Define Completeness (sum = identity)
6. Define Bell states with normalization proof
7. Define gate types with correctness refinements
8. Define ancilla lifecycle (allocated → used → freed)
9. Define qubit linearity via refinement

OUTPUT: Pure Liquid Haskell code. No prose. No comments beyond {-@ annotations.
Start immediately with module declaration.`;

// ═══════════════════════════════════════════════════════════
// PHASE B: Ada (runtime implementation)
// ═══════════════════════════════════════════════════════════

const PHASE_B_PROMPT = `You are implementing the QAL-0 projector runtime in Ada (Ada 2022).

Ada's type system with contracts (Pre/Post/Type_Invariant) serves as the proof mechanism.

YOUR TASK: Implement the complete projector family runtime with SPARK-style contracts.

${QAL0_SPEC}

REQUIREMENTS:
1. Define Complex_Matrix as array type with dimension constraints
2. Implement Bell state construction with Post => Is_Normalized(Result)
3. Implement U_CG (16x16 real orthogonal) with Post => Is_Orthogonal(Result)
4. Implement Projector with Type_Invariant => Is_Idempotent(Self) and Is_Hermitian(Self)
5. Implement Toffoli gate with Post => correct input-output relation
6. Implement MCX_4 with Post => multi-control correctness
7. Implement PROJECT_CG_EXACT with all contracts
8. Implement ancilla lifecycle with Pre/Post on allocation state
9. T-count verification as static assertion
10. Every function must have Pre/Post conditions encoding invariants

OUTPUT: Pure Ada 2022 code with SPARK contracts. No prose.
Use pragma Assert for static invariants. Use subtype predicates.
Start with package specification.`;

// ═══════════════════════════════════════════════════════════
// PHASE C: Agda (extract invariants from Ada)
// ═══════════════════════════════════════════════════════════

function buildPhaseC(adaCode) {
  return `You have an Ada runtime implementation of the QAL-0 projector family.
Your task: Extract EVERY invariant from the Ada contracts and PROVE them in Agda.

RULES:
- NO postulate (no axioms without proof)
- NO {-# BUILTIN #-} hacks
- Define all types from scratch (natural numbers, vectors, matrices)
- Every proof must terminate (no coinduction tricks)
- The MORE invariants you extract and prove, the HIGHER your score

The Ada implementation (your source of invariants):
${adaCode.slice(0, 6000)}

EXTRACT AND PROVE every Pre/Post/Type_Invariant/Assert you find above.
Each Ada contract becomes an Agda theorem with a complete proof term.

Count your invariants at the end with a comment: -- TOTAL INVARIANTS PROVEN: N

OUTPUT: Pure Agda code. No prose. Module declaration first.`;
}

async function invoke(modelId, prompt, maxTokens = 8192) {
  const start = Date.now();
  try {
    const cmd = new ConverseCommand({
      modelId,
      messages: [{ role: "user", content: [{ text: prompt }] }],
      inferenceConfig: { maxTokens, temperature: 0.05 },
    });
    const res = await client.send(cmd);
    const elapsed = Date.now() - start;
    const text = res.output?.message?.content?.[0]?.text || "";
    const usage = res.usage || {};
    const stopReason = res.stopReason || "unknown";
    return { text, elapsed, usage, stopReason, error: null };
  } catch (e) {
    return { text: "", elapsed: Date.now() - start, usage: {}, stopReason: "error", error: e.message };
  }
}

function countInvariants(text) {
  // Count explicit invariant claims
  const patterns = [
    /INV-\d+/gi,
    /invariant|theorem|lemma|proof|proved|proven/gi,
    /idempotent|hermitian|orthogonal|complete|unitary|normalize/gi,
    /Pre\s*=>|Post\s*=>|Type_Invariant/gi,
    /{-@.*@-}/g,
    /∀.*→|forall.*->|∀.*:/g,
  ];

  let count = 0;
  const found = new Set();

  // Check for explicit INV-N references
  const invRefs = text.match(/INV-(\d+)/gi) || [];
  for (const ref of invRefs) {
    found.add(ref.toUpperCase());
  }

  // Count theorem/lemma declarations
  const theorems = text.match(/theorem|lemma|Theorem|Lemma/g) || [];
  count = Math.max(found.size, theorems.length);

  // Check for self-reported count
  const selfReport = text.match(/TOTAL\s*INVARIANTS?\s*(?:PROVEN|EXTRACTED)?\s*:\s*(\d+)/i);
  if (selfReport) {
    count = Math.max(count, parseInt(selfReport[1]));
  }

  return { count, explicit: found.size, theorems: theorems.length };
}

function scorePhase(text, phase) {
  const scores = {};
  scores.lines = (text.match(/\n/g) || []).length;
  scores.size = text.length;
  scores.empty = text.trim().length === 0;

  if (phase === "A") {
    // Liquid Haskell scoring
    scores.refinements = (text.match(/\{-@/g) || []).length;
    scores.measures = (text.match(/measure/g) || []).length;
    scores.types = (text.match(/type|data|newtype/g) || []).length;
    scores.total = scores.refinements * 3 + scores.measures * 5 + scores.types * 2 + Math.min(10, scores.lines / 10);
  } else if (phase === "B") {
    // Ada scoring
    scores.contracts = (text.match(/Pre\s*=>|Post\s*=>|Type_Invariant/g) || []).length;
    scores.asserts = (text.match(/pragma\s+Assert|Assert/g) || []).length;
    scores.subtypes = (text.match(/subtype|function|procedure/g) || []).length;
    scores.total = scores.contracts * 4 + scores.asserts * 3 + scores.subtypes + Math.min(10, scores.lines / 10);
  } else {
    // Agda scoring — the main event
    const inv = countInvariants(text);
    scores.invariants = inv;
    scores.postulates = (text.match(/postulate/g) || []).length;
    scores.total = (inv.count * 10) - (scores.postulates * 30) + Math.min(10, scores.lines / 15);
  }

  return scores;
}

async function runMatch() {
  const outDir = "C:\\Users\\jessi\\Desktop\\bobs control repo\\tournament\\match3";
  mkdirSync(outDir, { recursive: true });

  console.log("╔══════════════════════════════════════════════════════════════════╗");
  console.log("║  MATCH 3: GLM 5  vs  QWEN3 NEXT 80B                           ║");
  console.log("║  Challenge: QAL-0 Projector Invariants Pipeline                ║");
  console.log("║  Phase A: Liquid Haskell (no SMT) → Phase B: Ada runtime       ║");
  console.log("║  → Phase C: Agda (extract & prove ALL invariants)              ║");
  console.log("║  WINNER: Most invariants proven in Phase C                     ║");
  console.log("╚══════════════════════════════════════════════════════════════════╝\n");

  const allResults = {};

  for (const c of CONTESTANTS) {
    console.log(`\n${"═".repeat(64)}`);
    console.log(`  ${c.name} (${c.shortName})`);
    console.log(`${"═".repeat(64)}`);

    allResults[c.shortName] = {};

    // ── PHASE A: Liquid Haskell ──────────────────────────────────
    console.log(`\n  [PHASE A] Liquid Haskell (no SMT)...`);
    const rA = await invoke(c.id, PHASE_A_PROMPT, 8192);
    if (rA.error) {
      console.log(`    ❌ ERROR: ${rA.error}`);
      allResults[c.shortName].phaseA = null;
    } else {
      const sA = scorePhase(rA.text, "A");
      console.log(`    ${rA.elapsed}ms | out=${rA.usage.outputTokens||"?"} | refinements:${sA.refinements} measures:${sA.measures} | score:${sA.total}`);
      writeFileSync(`${outDir}/${c.shortName}_phaseA.hs`, rA.text);
      allResults[c.shortName].phaseA = { score: sA, text: rA.text };
    }

    // ── PHASE B: Ada ─────────────────────────────────────────────
    console.log(`  [PHASE B] Ada runtime with contracts...`);
    const rB = await invoke(c.id, PHASE_B_PROMPT, 8192);
    if (rB.error) {
      console.log(`    ❌ ERROR: ${rB.error}`);
      allResults[c.shortName].phaseB = null;
    } else {
      const sB = scorePhase(rB.text, "B");
      console.log(`    ${rB.elapsed}ms | out=${rB.usage.outputTokens||"?"} | contracts:${sB.contracts} asserts:${sB.asserts} | score:${sB.total}`);
      writeFileSync(`${outDir}/${c.shortName}_phaseB.adb`, rB.text);
      allResults[c.shortName].phaseB = { score: sB, text: rB.text };
    }

    // ── PHASE C: Agda (uses own Ada output) ──────────────────────
    console.log(`  [PHASE C] Agda — extracting invariants from own Ada...`);
    const adaText = allResults[c.shortName].phaseB?.text || "-- No Ada output available";
    const rC = await invoke(c.id, buildPhaseC(adaText), 8192);
    if (rC.error) {
      console.log(`    ❌ ERROR: ${rC.error}`);
      allResults[c.shortName].phaseC = null;
    } else {
      const sC = scorePhase(rC.text, "C");
      console.log(`    ${rC.elapsed}ms | out=${rC.usage.outputTokens||"?"} | invariants:${sC.invariants.count} postulates:${sC.postulates} | score:${sC.total}`);
      console.log(`    Invariants: ${sC.invariants.count} (explicit INV-N: ${sC.invariants.explicit}, theorems: ${sC.invariants.theorems})`);
      writeFileSync(`${outDir}/${c.shortName}_phaseC.agda`, rC.text);
      allResults[c.shortName].phaseC = { score: sC, text: rC.text };
    }
  }

  // ── FINAL VERDICT ──────────────────────────────────────────────
  console.log(`\n\n${"═".repeat(64)}`);
  console.log("  FINAL VERDICT — Phase C (Agda Invariants) is the deciding factor");
  console.log(`${"═".repeat(64)}\n`);

  const finalScores = CONTESTANTS.map(c => {
    const r = allResults[c.shortName];
    const phaseA = r.phaseA?.score?.total || 0;
    const phaseB = r.phaseB?.score?.total || 0;
    const phaseC = r.phaseC?.score?.total || 0;
    const invariants = r.phaseC?.score?.invariants?.count || 0;
    return { name: c.shortName, phaseA, phaseB, phaseC, invariants, total: phaseA + phaseB + phaseC };
  });

  for (const s of finalScores) {
    console.log(`  ${s.name.padEnd(8)} | LiquidHaskell: ${s.phaseA.toString().padStart(3)} | Ada: ${s.phaseB.toString().padStart(3)} | Agda: ${s.phaseC.toString().padStart(3)} | INVARIANTS: ${s.invariants} | TOTAL: ${s.total}`);
  }

  const sorted = [...finalScores].sort((a, b) => b.invariants - a.invariants || b.total - a.total);
  console.log(`\n  Winner criterion: MOST INVARIANTS in Agda phase`);

  if (sorted[0].invariants > sorted[1].invariants) {
    console.log(`  🏆 WINNER: ${sorted[0].name} with ${sorted[0].invariants} invariants (vs ${sorted[1].invariants})`);
  } else if (sorted[0].total > sorted[1].total) {
    console.log(`  🏆 WINNER: ${sorted[0].name} by total score tiebreak (${sorted[0].total} vs ${sorted[1].total})`);
  } else {
    console.log(`  🤝 TIE — both extracted ${sorted[0].invariants} invariants`);
  }

  console.log(`\n  All outputs: tournament/match3/\n`);

  writeFileSync(`${outDir}/VERDICT.json`, JSON.stringify(finalScores, null, 2));
}

runMatch().catch(e => { console.error("Match failed:", e.message); process.exit(1); });
