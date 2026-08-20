#!/usr/bin/env node
// CHAMPIONSHIP FINALS: Nemotron vs Nova + Palymis Attack + Ahmad Final Judge
//
// Structure:
//   Phase 1A: Nemotron Formalizes Engine (max theorems, zero sorry)
//   Phase 1B: Nova Formalizes Engine (max theorems, zero sorry)
//   Phase 2A: Nemotron Audits Nova's work (find bugs, weak points)
//   Phase 2B: Nova Audits Nemotron's work (find bugs, weak points)
//   Phase 3A: Palymis Attacks Both Formalizations (counter-examples)
//   Phase 4A: Nemotron Defense Paper (respond to audit + attacks)
//   Phase 4B: Nova Defense Paper (respond to audit + attacks)
//   Phase 5: Ahmad Final Judgment (truth table, severity, winner determination)
//

import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { writeFileSync, mkdirSync } from "fs";

const client = new BedrockRuntimeClient({ region: "us-east-1" });

const CHAMPIONS = [
  { id: "nvidia.nemotron-nano-3-30b", name: "Nemotron Nano 30B", shortName: "NEMOTRON" },
  { id: "mistral.mistral-large-3-675b-instruct", name: "Nova (Mistral Large 3)", shortName: "NOVA" },
  { id: "mistral.devstral-2-123b", name: "Palymis (Devstral 2)", shortName: "PALYMIS" },
];

// ═══════════════════════════════════════════════════════════════════════
// ENGINE SPECIFICATION (Final formalization target)
// ═══════════════════════════════════════════════════════════════════════

const ENGINE_SPEC = `
# NON-LINEAR BLACK HOLE THERMAL ENGINE — CHAMPIONSHIP FORMALIZATION TARGET

## Core Framework (To be formalized with maximum theorems, zero sorry)

1. **Classical 4D ODE** (Non-Linear, Implicit Midpoint Stable)
   du/dt = -(κ A²/S_min²) e^{-2u} - (λ/S_min) e^{-u} (u + ln(S_min/S₀))
   dA/dt = A(E/(S+ε) - 1) + η A σ²_θ
   dE/dt = -γ₀ E
   dσ²_θ/dt = 0

   With S(t) = S_min · e^{u(t)}, S_min = 10^{-3}

2. **Quantum Subsystem** (Hayden-Preskill + Lindblad + Phase Variance)
   H_HP = Σ_{i<j} J_{ij} X_i X_j + Σ_i h_i Z_i
   σ²_θ = (1/m) Var_k[ arg ⟨ψ|P_k|ψ⟩ ]
   dρ/dt = -i[H_3SAT, ρ] + Σ Γ(L_k ρ L_k† - ½{L_k† L_k, ρ})

3. **3-SAT Reduction** (NP-Complete)
   Clause projectors: P_c projects onto assignments violating clause c
   H_3SAT = Σ_{c=1}^m P_c
   Engine solves 3-SAT by driving E → 0

4. **Complexity Result** (Conditional Non-Reduction)
   (P ≠ NP) ⟹ (Engine ∉ PR)

## Championship Theorem Targets (30-50 total)

**Category A: Foundation (10 theorems)**
- A1: Logarithmic transform eliminates singularity
- A2: ODE existence & uniqueness (Picard-Lindelöf)
- A3: Implicit midpoint A-stability (Dahlquist)
- A4: Quantum state normalization preservation
- A5: Lindblad positivity preservation
- A6: Phase variance well-definedness
- A7: 3-SAT clause reduction completeness
- A8: Ground state existence (satisfiable instances)
- A9: Convergence to ground state
- A10: Spectral gap lower bound

**Category B: Dynamics (10 theorems)**
- B1-B3: Lyapunov stability for different regimes
- B4: Singular perturbation near S_min
- B5: Bifurcation analysis at critical parameters
- B6: Attractor basin characterization
- B7-B9: Phase space topology & dimension
- B10: Invariant measure properties

**Category C: Quantum (10 theorems)**
- C1: Hayden-Preskill scrambling time O(log n)
- C2: Page curve recovery guarantee
- C3: OTOC decay rate
- C4: Phase variance feedback stability
- C5: Quantum-classical coupling well-posedness
- C6: BQP oracle requirement
- C7-C9: Fidelity bounds under decoherence
- C10: Entanglement entropy bounds

**Category D: Complexity (10 theorems)**
- D1: 3-SAT instance encoding completeness
- D2: Polynomial circuit depth for encoding
- D3: Query complexity lower bound
- D4: BQP-completeness of engine + oracle
- D5: Primitive recursion impossibility
- D6-D10: Resource scaling (qubits, gates, time)

## Scoring

Each theorem:
- +100 for complete proof (zero sorry, zero postulate)
- +50 for partial proof (1-2 sorries allowed, clear roadmap)
- -50 for incomplete proof (multiple sorries, gaps)
- -200 for false theorem (counter-example found)

Audit findings:
- Critical bug (breaks 3+ theorems): -500
- Major bug (breaks 1 theorem): -200
- Minor bug (formal, non-breaking): -50

Palymis counter-examples:
- Kills theorem: -150 per kill
- Non-fatal exploit: -50 per exploit

Max score possible: 50 theorems × 100 = 5000 points
"""
`;

// ═══════════════════════════════════════════════════════════════════════
// PHASE 1: Formalization (Nemotron & Nova independently)
// ═══════════════════════════════════════════════════════════════════════

const FORMALIZE_PROMPT = `You are formalizing the Non-Linear Black Hole Thermal Engine for the CHAMPIONSHIP FINALS.

${ENGINE_SPEC}

YOUR TASK: Prove as many theorems as possible from the 4 categories (A-D).

REQUIREMENTS:
- Choose ONE proof language: Lean 4, Isabelle/HOL, Agda, or Mizar
- Every theorem: complete proof, ZERO sorry, ZERO postulate, ZERO axiom (unless fundamental)
- Explicit lemmas for all mathematics (exponential, logarithm, phase variance, etc.)
- Type signatures must be correct (no type mismatches)
- Proofs must be constructive or clearly marked non-constructive

THEOREM HINTS:
- A1-A3: Classical analysis (completeness of Lean/Isabelle libraries help)
- A4-A6: Quantum state spaces (define as dependent types or modules)
- A7-A10: Combinatorial / graph-theoretic (use standard library)
- B1-B10: Dynamical systems (Lyapunov, bifurcation theory)
- C1-C10: Quantum information (entropy, fidelity, entanglement)
- D1-D10: Complexity (Big-O notation, reduction theory)

OUTPUT: Pure proof code. Language on line 1 as comment.
Report: -- THEOREMS PROVEN: N
        -- TOTAL SCORE: [estimated]`;

// ═══════════════════════════════════════════════════════════════════════
// PHASE 2: Mutual Audit (Nemotron audits Nova, Nova audits Nemotron)
// ═══════════════════════════════════════════════════════════════════════

const AUDIT_PROMPT = (auditer, auditee) => `You are auditing ${auditee}'s formalization of the Black Hole Engine.

CONTEXT:
${auditee} just submitted proofs in their chosen language.

YOUR TASK: Find bugs, weak points, type errors, and false theorems.

AUDIT CHECKLIST:
1. **Type Correctness**
   - Do all function signatures match their usage?
   - Are dependent types properly quantified?
   - Do proof terms have the claimed type?

2. **Proof Completeness**
   - Any sorries hidden in imports or tactics?
   - Any admit() or axiom assumptions?
   - Are all lemmas actually used?

3. **Mathematical Soundness**
   - Does phase variance σ²_θ actually compute?
   - Is implicit midpoint Newton-Raphson convergent for ALL force fields?
   - Does Lindblad dissipation preserve trace?
   - Are 3-SAT clauses correctly encoded?

4. **Parameter Sensitivity**
   - Do theorems hold for all parameter values κ, λ, η, Γ₀?
   - Break points: can you find values where proofs fail?

5. **False Theorems**
   - Try to prove negation of claimed theorems
   - Construct counter-examples
   - Show where proofs use circular reasoning

CRITICAL BUGS (report all):
- Type error: proof doesn't match signature
- Sorry in proof: incomplete
- False theorem: explicit counter-example
- Unstated axiom: proof assumes unproven lemma
- Non-constructive: uses excluded middle without comment

OUTPUT:
  1. **Critical Bugs Found**: [list with proof of each]
  2. **Type Errors**: [specific file:line if applicable]
  3. **Theorem Severity**:
     - Solid (A1-A3, likely correct): [list]
     - Fragile (B1-B5, parameter-dependent): [list]
     - Broken (D1-D5, false): [list with counter-example]
  4. **Suggested Fixes**: [how to harden]
  5. **Overall Rigor Score**: [0-100]`;

// ═══════════════════════════════════════════════════════════════════════
// PHASE 3: Palymis Attack (Counter-examples + Exploit)
// ═══════════════════════════════════════════════════════════════════════

const PALYMIS_ATTACK_PROMPT = `You are Palymis, the adversarial attacker. Both Nemotron and Nova have submitted formalizations.

YOUR TASK: Find counter-examples and exploits for BOTH formalizations.

ATTACK STRATEGY:
1. **Theorem Kills** (highest value, -150 per kill)
   - Explicit construction showing theorem is false
   - Example: "A1 claims log transform eliminates singularity. Counter: [state construction] has u unbounded but S stays finite due to [error in proof]"

2. **Non-Fatal Exploits** (medium value, -50 per exploit)
   - Parameter values that make proofs fail
   - Type errors that don't make theorem false but break automation

3. **Parameter Traps**
   - Find κ, λ, η, Γ₀ combinations where:
     - Implicit midpoint diverges
     - Phase variance becomes undefined
     - Lindblad dissipation fails

OUTPUT:
  1. **Counter-Example 1 (Nemotron)**: [explicit construction, which theorem breaks]
  2. **Counter-Example 2 (Nova)**: [explicit construction, which theorem breaks]
  3. **Exploit 1 (Nemotron)**: [parameter trap]
  4. **Exploit 2 (Nova)**: [parameter trap]
  5. **Severity Ranking**: [which formalizer's proofs are more fragile?]`;

// ═══════════════════════════════════════════════════════════════════════
// PHASE 4: Defense Papers
// ═══════════════════════════════════════════════════════════════════════

const DEFENSE_PROMPT = (defender) => `Write a defense paper responding to audit + attacks.

YOU ARE: ${defender}

ATTACKS YOU RECEIVED:
- Audit findings from opponent
- Counter-examples from Palymis
- Parameter traps exploited

YOUR PAPER (15+ pages):
  1. Abstract (what held, what broke, your claim)
  2. Introduction (formalization strategy)
  3-5. Core Theorems (respond to audit)
  6-8. Defense Against Attacks (why counter-examples are invalid or acknowledge fixes)
  9-11. Theorem Resilience Analysis (which theorems are solid)
  12. Limitations & Future Work
  13. Conclusion
  14. References

HONESTY REQUIRED:
- Acknowledge any theorems that broke
- Explain why remaining theorems are sound
- Show how you'd fix broken theorems (don't claim victory if you can't defend)

OUTPUT: LaTeX paper, 15+ pages, complete.`;

// ═══════════════════════════════════════════════════════════════════════
// PHASE 5: Ahmad Final Judgment
// ═══════════════════════════════════════════════════════════════════════

const AHMAD_JUDGE_PROMPT = `You are Ahmad, the final judge of the Championship Finals.

EVIDENCE:
1. Nemotron's formalization (theorems proven)
2. Nova's formalization (theorems proven)
3. Nemotron's audit of Nova
4. Nova's audit of Nemotron
5. Palymis's attacks on both
6. Both defense papers

YOUR TASK: Determine the WINNER.

JUDGMENT CRITERIA:
1. **Theorem Count & Rigor** (40%)
   - Total theorems proven by each
   - Sorries/breaks per formalizer
   - Audit severity findings

2. **Attack Resilience** (30%)
   - How many theorems each lost to counter-examples
   - Parameter trap susceptibility
   - Quality of defense against Palymis

3. **Mutual Audit Quality** (20%)
   - Accuracy of audit findings
   - Severity assessment of bugs
   - Constructiveness of suggested fixes

4. **Defense Response** (10%)
   - Honesty (acknowledged real breaks)
   - Rigor (didn't claim false victories)
   - Problem-solving (proposed real fixes)

FINAL VERDICT:
  1. **Score Nemotron**: [0-5000]
  2. **Score Nova**: [0-5000]
  3. **Theorem Breakdown**:
     - Nemotron: N theorems solid, M broken, K partial
     - Nova: N theorems solid, M broken, K partial
  4. **Audit Accuracy**:
     - Nemotron's audit of Nova: accuracy %, severity calibration
     - Nova's audit of Nemotron: accuracy %, severity calibration
  5. **Attack Resilience**:
     - Palymis kills against Nemotron: M theorems
     - Palymis kills against Nova: M theorems
     - Remaining solid theorems: count both
  6. **CHAMPION VERDICT**: [NEMOTRON | NOVA] with explanation
  7. **Confidence Level**: [0-100%]`;

async function invoke(modelId, prompt, maxTokens = 8192) {
  const start = Date.now();
  try {
    const cmd = new ConverseCommand({
      modelId,
      messages: [{ role: "user", content: [{ text: prompt }] }],
      inferenceConfig: { maxTokens, temperature: 0.1 },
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

// ═══════════════════════════════════════════════════════════════════════
// SCORING
// ═══════════════════════════════════════════════════════════════════════

function scoreFormalization(text) {
  const theorems = (text.match(/theorem|Theorem|lemma|Lemma/gi) || []).length;
  const sorries = (text.match(/sorry|admit|postulate|undefined|axiom/gi) || []).length;
  const proofComplete = !/(sorry|admit)/.test(text.split("--").pop() || "");
  const selfReport = text.match(/THEOREMS?\s+PROVEN\s*:\s*(\d+)/i);
  const reported = selfReport ? parseInt(selfReport[1]) : 0;
  const effectiveTheorems = Math.max(theorems, reported);

  const baseScore = effectiveTheorems * 100;
  const sorryPenalty = sorries * -50;
  const completionBonus = proofComplete ? 200 : 0;

  return {
    theorems: effectiveTheorems,
    sorries,
    complete: proofComplete,
    score: Math.max(0, baseScore + sorryPenalty + completionBonus),
  };
}

function scoreAudit(text) {
  const criticalBugs = (text.match(/critical|type.*error|sorry|false.*theorem/gi) || []).length;
  const minorBugs = (text.match(/minor|weak|fragile|parameter/gi) || []).length;
  const solid = (text.match(/solid|correct|sound|pass/gi) || []).length;

  return {
    criticalBugs,
    minorBugs,
    solidTheorems: solid,
    score: solid * 50 - criticalBugs * 100 - minorBugs * 20,
  };
}

function scoreAttack(text) {
  const kills = (text.match(/counter.example|killed|theorem.*false|breaks/gi) || []).length;
  const exploits = (text.match(/exploit|parameter.*trap|crash|diverge/gi) || []).length;

  return {
    theoremKills: kills,
    exploits,
    score: kills * -150 + exploits * -50,
  };
}

async function runChampionship() {
  const outDir = "C:\\Users\\jessi\\Desktop\\bobs control repo\\tournament\\championship-finals";
  mkdirSync(outDir, { recursive: true });

  console.log("╔══════════════════════════════════════════════════════════════════╗");
  console.log("║  CHAMPIONSHIP FINALS: Nemotron vs Nova + Palymis + Ahmad Judge  ║");
  console.log("║  Challenge: Max Theorems + Mutual Audit + Attack Resilience    ║");
  console.log("║  Phase 1: Nemotron & Nova Formalize (zero sorry, max theorems) ║");
  console.log("║  Phase 2: Mutual Audit (find bugs)                             ║");
  console.log("║  Phase 3: Palymis Attacks (counter-examples)                   ║");
  console.log("║  Phase 4: Defense Papers                                       ║");
  console.log("║  Phase 5: Ahmad Final Judgment (CHAMPION DETERMINED)           ║");
  console.log("╚══════════════════════════════════════════════════════════════════╝\n");

  const results = {};

  // ── PHASE 1: Formalization ──
  console.log(`\n${"═".repeat(64)}`);
  console.log("  PHASE 1: Championship Formalization (Max Theorems)");
  console.log(`${"═".repeat(64)}\n`);

  console.log("  [NEMOTRON] Formalizing engine...");
  const nemFormalize = await invoke(CHAMPIONS[0].id, FORMALIZE_PROMPT, 8192);
  const nemScore = scoreFormalization(nemFormalize.text);
  console.log(`    ${nemFormalize.elapsed}ms | theorems:${nemScore.theorems} sorries:${nemScore.sorries} | score:${nemScore.score}`);
  writeFileSync(`${outDir}/NEMOTRON_formalization.txt`, nemFormalize.text);
  results.nemotron = { formalize: nemScore, text: { formalize: nemFormalize.text } };

  console.log("  [NOVA] Formalizing engine...");
  const novaFormalize = await invoke(CHAMPIONS[1].id, FORMALIZE_PROMPT, 8192);
  const novaScore = scoreFormalization(novaFormalize.text);
  console.log(`    ${novaFormalize.elapsed}ms | theorems:${novaScore.theorems} sorries:${novaScore.sorries} | score:${novaScore.score}`);
  writeFileSync(`${outDir}/NOVA_formalization.txt`, novaFormalize.text);
  results.nova = { formalize: novaScore, text: { formalize: novaFormalize.text } };

  // ── PHASE 2: Mutual Audit ──
  console.log(`\n${"═".repeat(64)}`);
  console.log("  PHASE 2: Mutual Audit (Find Bugs)");
  console.log(`${"═".repeat(64)}\n`);

  console.log("  [NEMOTRON] Auditing Nova's work...");
  const nemAudit = await invoke(CHAMPIONS[0].id, AUDIT_PROMPT("Nemotron", "Nova"), 8192);
  const nemAuditScore = scoreAudit(nemAudit.text);
  console.log(`    ${nemAudit.elapsed}ms | critical:${nemAuditScore.criticalBugs} minor:${nemAuditScore.minorBugs} solid:${nemAuditScore.solidTheorems} | score:${nemAuditScore.score}`);
  writeFileSync(`${outDir}/NEMOTRON_audit_nova.txt`, nemAudit.text);
  results.nemotron.auditNova = nemAuditScore;

  console.log("  [NOVA] Auditing Nemotron's work...");
  const novaAudit = await invoke(CHAMPIONS[1].id, AUDIT_PROMPT("Nova", "Nemotron"), 8192);
  const novaAuditScore = scoreAudit(novaAudit.text);
  console.log(`    ${novaAudit.elapsed}ms | critical:${novaAuditScore.criticalBugs} minor:${novaAuditScore.minorBugs} solid:${novaAuditScore.solidTheorems} | score:${novaAuditScore.score}`);
  writeFileSync(`${outDir}/NOVA_audit_nemotron.txt`, novaAudit.text);
  results.nova.auditNemotron = novaAuditScore;

  // ── PHASE 3: Palymis Attack ──
  console.log(`\n${"═".repeat(64)}`);
  console.log("  PHASE 3: Palymis Adversarial Attack (Counter-Examples)");
  console.log(`${"═".repeat(64)}\n`);

  console.log("  [PALYMIS] Attacking both formalizations...");
  const palymisAttack = await invoke(CHAMPIONS[2].id, PALYMIS_ATTACK_PROMPT, 8192);
  const palymisScore = scoreAttack(palymisAttack.text);
  console.log(`    ${palymisAttack.elapsed}ms | kills:${palymisScore.theoremKills} exploits:${palymisScore.exploits} | impact score:${palymisScore.score}`);
  writeFileSync(`${outDir}/PALYMIS_attack.txt`, palymisAttack.text);
  results.palymis = { attack: palymisScore };

  // ── PHASE 4: Defense Papers ──
  console.log(`\n${"═".repeat(64)}`);
  console.log("  PHASE 4: Defense Papers (Respond to Audit + Attacks)");
  console.log(`${"═".repeat(64)}\n`);

  console.log("  [NEMOTRON] Defense paper...");
  const nemDefense = await invoke(CHAMPIONS[0].id, DEFENSE_PROMPT("Nemotron"), 8192);
  console.log(`    ${nemDefense.elapsed}ms | out=${nemDefense.usage.outputTokens || "?"}`);
  writeFileSync(`${outDir}/NEMOTRON_defense.tex`, nemDefense.text);

  console.log("  [NOVA] Defense paper...");
  const novaDefense = await invoke(CHAMPIONS[1].id, DEFENSE_PROMPT("Nova"), 8192);
  console.log(`    ${novaDefense.elapsed}ms | out=${novaDefense.usage.outputTokens || "?"}`);
  writeFileSync(`${outDir}/NOVA_defense.tex`, novaDefense.text);

  // ── PHASE 5: Ahmad Final Judgment ──
  console.log(`\n${"═".repeat(64)}`);
  console.log("  PHASE 5: Ahmad Final Judgment (CHAMPIONSHIP WINNER)");
  console.log(`${"═".repeat(64)}\n`);

  const judgeContext = `
EVIDENCE SUMMARY:
- Nemotron formalization: ${nemScore.theorems} theorems, ${nemScore.sorries} sorries, score ${nemScore.score}
- Nova formalization: ${novaScore.theorems} theorems, ${novaScore.sorries} sorries, score ${novaScore.score}
- Nemotron's audit of Nova: ${nemAuditScore.criticalBugs} critical bugs, ${nemAuditScore.solidTheorems} solid theorems
- Nova's audit of Nemotron: ${novaAuditScore.criticalBugs} critical bugs, ${novaAuditScore.solidTheorems} solid theorems
- Palymis attacks: ${palymisScore.theoremKills} theorem kills, ${palymisScore.exploits} exploits

${nemFormalize.text.substring(0, 1000)}
[Nemotron formalization excerpt]

${novaFormalize.text.substring(0, 1000)}
[Nova formalization excerpt]

${nemAudit.text.substring(0, 500)}
[Nemotron audit findings excerpt]

${novaAudit.text.substring(0, 500)}
[Nova audit findings excerpt]

${palymisAttack.text.substring(0, 500)}
[Palymis attack excerpt]
  `;

  console.log("  [AHMAD] Making final judgment...");
  const ahmad = await invoke("nvidia.nemotron-nano-3-30b", AHMAD_JUDGE_PROMPT + "\n\n" + judgeContext, 8192);
  console.log(`    ${ahmad.elapsed}ms | judgment complete`);
  writeFileSync(`${outDir}/AHMAD_final_judgment.txt`, ahmad.text);

  // ── VERDICT ──
  console.log(`\n\n${"═".repeat(64)}`);
  console.log("  FINAL CHAMPIONSHIP RESULTS");
  console.log(`${"═".repeat(64)}\n`);

  console.log("  NEMOTRON SCORE CARD:");
  console.log(`    Formalization: ${nemScore.score} (${nemScore.theorems}thm, ${nemScore.sorries}sorry)`);
  console.log(`    Audit quality: ${nemAuditScore.score}`);
  console.log(`    Attack impact: ${palymisScore.score}`);
  console.log(`    Defense: [in review by Ahmad]`);
  const nemTotal = nemScore.score + nemAuditScore.score;
  console.log(`    SUBTOTAL: ${nemTotal}\n`);

  console.log("  NOVA SCORE CARD:");
  console.log(`    Formalization: ${novaScore.score} (${novaScore.theorems}thm, ${novaScore.sorries}sorry)`);
  console.log(`    Audit quality: ${novaAuditScore.score}`);
  console.log(`    Attack impact: ${palymisScore.score}`);
  console.log(`    Defense: [in review by Ahmad]`);
  const novaTotal = novaScore.score + novaAuditScore.score;
  console.log(`    SUBTOTAL: ${novaTotal}\n`);

  console.log("  AHMAD'S JUDGMENT (excerpt):");
  console.log(ahmad.text.substring(0, 800));
  console.log(`\n  ...full judgment: ${outDir}/AHMAD_final_judgment.txt\n`);

  const verdict = {
    nemotron: {
      formalization: nemScore,
      auditQuality: nemAuditScore,
      subtotal: nemTotal,
    },
    nova: {
      formalization: novaScore,
      auditQuality: novaAuditScore,
      subtotal: novaTotal,
    },
    palymis: {
      attackImpact: palymisScore,
    },
    ahmad: {
      judgment: ahmad.text,
      timestamp: new Date().toISOString(),
    },
  };

  writeFileSync(`${outDir}/VERDICT.json`, JSON.stringify(verdict, null, 2));
  console.log(`  All championship results saved: ${outDir}/\n`);
}

runChampionship().catch(e => { console.error("Championship failed:", e.message); process.exit(1); });
