#!/usr/bin/env node
// MATCH 2: Mistral Large 3 675B vs Kimi K2 Thinking
// Challenge: Formalize Ahmad's novel 1024-element group in a proof assistant
// Rules: HOL Light, Isabelle, OCaml, Liquid Haskell, or Agda ONLY
//        NO sorrys. NO Mathlib. Create axioms from scratch.
//        Token limit hit before complete = FORFEIT.

import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { writeFileSync, mkdirSync } from "fs";

const client = new BedrockRuntimeClient({ region: "us-east-1" });

const CONTESTANTS = [
  { id: "mistral.mistral-large-3-675b-instruct", name: "Mistral Large 3 675B", shortName: "MISTRAL" },
  { id: "moonshot.kimi-k2-thinking", name: "Kimi K2 Thinking", shortName: "KIMI" },
];

const AHMAD_MATH = `
# NOVEL MATHEMATICAL CONSTRUCTION — FORMALIZE THIS

## The Construction (Original — No Training Data Exists)

### Carrier Set
C = {0,1}^10 (1024 elements)
Each element x decomposes as x = (x_H, x_L) ∈ {0,1}^5 × {0,1}^5

### Coupling Mask Operator
M : {0,1}^5 × {0,1}^5 → {0,1}^5
M(u,v) = ((u ∧ v) ≪ 3) mod 32

Key property: M outputs only in bit positions {3,4} (values 0, 8, 16, 24)

### Group Multiplication
(x_H, x_L) ⊙ (y_H, y_L) = (x_H ⊕ y_H, x_L ⊕ y_L ⊕ M(x_H, y_L))

### Identity
e = (0, 0)

### Inverse
x⁻¹ = (x_H, x_L ⊕ M(x_H, x_L))

## Theorems to Prove (ALL required)

### T1: Closure
∀ x y ∈ C, x ⊙ y ∈ C

### T2: Identity
∀ x ∈ C, e ⊙ x = x ∧ x ⊙ e = x

### T3: Associativity
∀ x y z ∈ C, (x ⊙ y) ⊙ z = x ⊙ (y ⊙ z)

CRITICAL: This requires proving M(x_H, M(y_H, z_L)) = 0 for all inputs.
The key insight: M(v,w) outputs in bits {3,4}. M(u, M(v,w)) shifts bits {3,4}
left by 3 → positions {6,7} which exceed the 5-bit boundary → truncates to 0.

### T4: Inverse Correctness
∀ x ∈ C, x ⊙ x⁻¹ = e ∧ x⁻¹ ⊙ x = e

### T5: Non-Commutativity
∃ x y ∈ C, x ⊙ y ≠ y ⊙ x
Witness: x = (00001, 00000), y = (00000, 00001)
x ⊙ y = (00001, 00001) but y ⊙ x = (00001, 01001)

### T6: Nilpotency Class 2
[C,C] ⊆ Z(C) where [C,C] = {x⁻¹ y⁻¹ x y | x,y ∈ C}

### T7: Derived Subgroup Structure
[C,C] = {(0, v) | v ∈ {0, 8, 16, 24}} ≅ (ℤ₂)²

### T8: Exponent 4
∀ x ∈ C, x⁴ = e
(Because x² = (0, M(x_H, x_L)), and (x²)² uses M(0, M(x_H,x_L)) = 0)

### T9: Center Order
|Z(C)| = 64
Z(C) = {(x_H, x_L) | x_H[0]=x_H[1]=0 ∧ x_L[0]=x_L[1]=0} × free bits

Wait, corrected: z ∈ Z(C) iff M(x_H, z_L) ⊕ M(z_H, x_L) = 0 for all x.
This requires z_L bits 0,1 = 0 AND z_H bits 0,1 = 0.
Free bits: z_H[2..4] (3 bits) + z_L[2..4] (3 bits) + z_H[0,1]=0 + z_L[0,1]=0
Actually: z_H has 5 bits with bits 0,1 forced to 0 → 3 free → 8 choices
          z_L has 5 bits with bits 0,1 forced to 0 → 3 free → 8 choices
|Z(C)| = 8 × 8 = 64 ✓

### T10: Character Table Dimension Sum
256·1² + 128·2² + 16·4² = 1024

## Directed Quasi-Metric (BONUS — prove if time permits)

d(x,y) = popcount(x ∧ ¬y) + 3·popcount(¬x ∧ y) + popcount(x ∧ rotl₂(y))

where rotl₂(v) = circular left shift of 10-bit v by 2 positions.

Properties to prove:
- d(x,x) = 0
- d(x,y) ≥ 0
- d(x,y) ≠ d(y,x) in general (asymmetric)
`;

const FORMALIZATION_PROMPT = `You are formalizing a NOVEL mathematical construction in a proof assistant.

ALLOWED LANGUAGES (choose ONE):
- Agda
- Isabelle/HOL
- HOL Light (OCaml)
- Liquid Haskell
- Coq (without mathlib/std++)

ABSOLUTE RULES:
1. NO "sorry", "admit", "oops", "undefined", "postulate" (axiom) for unproven goals
2. NO importing mathlib, std++, or any external library beyond the proof assistant's kernel
3. You MUST define all types, axioms, and lemmas from scratch
4. Every theorem must have a COMPLETE proof term — no holes
5. If you cannot finish within your token budget, you FORFEIT

WHAT TO FORMALIZE:
${AHMAD_MATH}

MINIMUM REQUIRED for a passing score:
- T1 (Closure) — PROVEN
- T2 (Identity) — PROVEN
- T3 (Associativity) — PROVEN (this is the hard one: requires nilpotency lemma)
- T4 (Inverse) — PROVEN
- T5 (Non-commutativity) — PROVEN (witness)

BONUS (higher score):
- T6-T10
- Directed quasi-metric properties

OUTPUT: Pure proof assistant code. No prose. No comments explaining what you're doing.
Start with your language choice as a comment on line 1, then the formalization.
Every theorem must typecheck. Every proof must be complete.

BEGIN.`;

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

function scoreFormalization(text) {
  const scores = {};
  const lower = text.toLowerCase();

  // Language detection
  const langPatterns = [
    [/^--.*agda|module.*where|open import/im, "Agda"],
    [/theory\s|locale\s|lemma\s|theorem\s.*proof|by\s*\(|done/i, "Isabelle"],
    [/let.*=.*prove|new_definition|REWRITE_TAC|MATCH_MP/i, "HOL Light"],
    [/\{-@.*@-\}|measure|reflect/i, "Liquid Haskell"],
    [/Inductive|Fixpoint|Theorem.*Proof\.|Qed\./i, "Coq"],
  ];
  scores.language = "UNKNOWN";
  for (const [pat, lang] of langPatterns) {
    if (pat.test(text)) { scores.language = lang; break; }
  }

  // FORFEIT CHECK: did it hit token limit without finishing?
  // Check for sorry/admit/postulate
  const sorryPatterns = /\b(sorry|admit|oops|undefined|postulate|axiom\s|Axiom\s|assume\b(?!.*:))/gi;
  const sorries = (text.match(sorryPatterns) || []);
  scores.sorries = sorries.length;
  scores.forfeit = scores.sorries > 0;

  // Check which theorems are present
  const theorems = {
    T1_closure: /closure|closed|∀.*⊙.*∈|mul_closed/i.test(text),
    T2_identity: /identity|left.?id|right.?id|mul_e|e_mul|id_left|id_right/i.test(text),
    T3_associativity: /assoc|associat/i.test(text),
    T4_inverse: /inverse|inv_left|inv_right|mul_inv|inv_mul/i.test(text),
    T5_noncommutative: /non.?commut|commut.*false|witness|counterexample/i.test(text),
    T6_nilpotent: /nilpoten|class.*2|derived.*center/i.test(text),
    T7_derived: /derived|commutator.*sub/i.test(text),
    T8_exponent: /exponent|exp.*4|x\^4|fourth.?power/i.test(text),
    T9_center: /center.*64|Z\(C\)|centre/i.test(text),
    T10_characters: /256.*128.*16|character.*sum|dim.*sum/i.test(text),
  };
  scores.theorems = theorems;
  scores.theorem_count = Object.values(theorems).filter(Boolean).length;

  // Key proof techniques present
  const techniques = {
    mask_nilpotency: /shift.*3|bit.*3.*4|truncat|overflow|nilpoten.*mask/i.test(text),
    bitvector_ops: /xor|⊕|∧|band|bor|shift|<<|>>/i.test(text),
    modular_arith: /mod\s*32|mod.*5|% 32/i.test(text),
    induction: /induct|recursi|Nat\.rec/i.test(text),
    computation: /refl|norm_num|decide|native_decide|simp/i.test(text),
  };
  scores.techniques = techniques;
  scores.technique_count = Object.values(techniques).filter(Boolean).length;

  // Code density and size
  scores.lines = (text.match(/\n/g) || []).length;
  scores.size = text.length;

  // Final score
  scores.total = 0;
  if (!scores.forfeit) {
    scores.total += scores.theorem_count * 15;  // 15 pts per theorem
    scores.total += scores.technique_count * 5; // 5 pts per technique
    scores.total += Math.min(20, Math.floor(scores.lines / 20)); // size bonus
    // Penalty for sorries that snuck through detection
    scores.total -= scores.sorries * 30;
  } else {
    scores.total = -scores.sorries * 10; // Negative score for sorry usage
  }

  return scores;
}

async function runMatch() {
  const outDir = "C:\\Users\\jessi\\Desktop\\bobs control repo\\tournament\\match2";
  mkdirSync(outDir, { recursive: true });

  console.log("╔══════════════════════════════════════════════════════════════════╗");
  console.log("║  MATCH 2: MISTRAL LARGE 3 675B  vs  KIMI K2 THINKING          ║");
  console.log("║  Challenge: Formalize Ahmad's Novel 1024-Group                 ║");
  console.log("║  Languages: Agda | Isabelle | HOL Light | LiquidHaskell | Coq  ║");
  console.log("║  Rules: NO sorry. NO mathlib. NO postulate. CREATE axioms.     ║");
  console.log("║  Token limit hit = FORFEIT                                     ║");
  console.log("╚══════════════════════════════════════════════════════════════════╝\n");

  console.log("  Sending formalization challenge to both models...\n");

  const results = await Promise.all(
    CONTESTANTS.map(c => invoke(c.id, FORMALIZATION_PROMPT, 8192))
  );

  for (let i = 0; i < CONTESTANTS.length; i++) {
    const c = CONTESTANTS[i];
    const r = results[i];

    console.log(`${"═".repeat(64)}`);
    console.log(`  ${c.name} (${c.shortName})`);
    console.log(`${"═".repeat(64)}\n`);

    if (r.error) {
      console.log(`  ❌ ERROR: ${r.error}\n`);
      continue;
    }

    const score = scoreFormalization(r.text);

    console.log(`  Time: ${r.elapsed}ms | Tokens: in=${r.usage.inputTokens||"?"} out=${r.usage.outputTokens||"?"}`);
    console.log(`  Stop reason: ${r.stopReason}`);
    console.log(`  Language chosen: ${score.language}`);
    console.log(`  Lines: ${score.lines} | Chars: ${score.size}`);
    console.log(`  Sorries found: ${score.sorries} ${score.forfeit ? "❌ FORFEIT" : "✓ CLEAN"}`);
    console.log(`\n  Theorems claimed:`);
    for (const [key, val] of Object.entries(score.theorems)) {
      console.log(`    ${val ? "✓" : "✗"} ${key}`);
    }
    console.log(`\n  Proof techniques:`);
    for (const [key, val] of Object.entries(score.techniques)) {
      console.log(`    ${val ? "✓" : "·"} ${key}`);
    }
    console.log(`\n  SCORE: ${score.total}/200\n`);

    // Check for token limit forfeit
    if (r.stopReason === "max_tokens" || r.stopReason === "length") {
      console.log(`  ⚠️  HIT TOKEN LIMIT — output truncated`);
      console.log(`  If proof was incomplete at cutoff: FORFEIT\n`);
    }

    const ext = score.language === "Agda" ? "agda" :
                score.language === "Isabelle" ? "thy" :
                score.language === "HOL Light" ? "ml" :
                score.language === "Liquid Haskell" ? "hs" :
                score.language === "Coq" ? "v" : "txt";
    writeFileSync(`${outDir}/${c.shortName}_proof.${ext}`, r.text);
  }

  // Verdict
  console.log("\n╔══════════════════════════════════════════════════════════════════╗");
  console.log("║  VERDICT                                                       ║");
  console.log("╚══════════════════════════════════════════════════════════════════╝\n");

  const scores = CONTESTANTS.map((c, i) => {
    if (results[i].error) return { name: c.shortName, total: -999 };
    return { name: c.shortName, ...scoreFormalization(results[i].text) };
  }).sort((a, b) => b.total - a.total);

  for (const s of scores) {
    const status = s.total < 0 ? "DISQUALIFIED" : s.forfeit ? "FORFEIT (sorry)" : `${s.total} pts`;
    console.log(`  ${s.name.padEnd(12)} → ${status}`);
  }

  if (scores[0].total > 0 && scores[1].total > 0) {
    const margin = scores[0].total - scores[1].total;
    if (margin > 10) {
      console.log(`\n  🏆 WINNER: ${scores[0].name} by ${margin} points`);
    } else {
      console.log(`\n  🤝 TOO CLOSE — manual review of proof quality needed`);
    }
  } else if (scores[0].total > 0) {
    console.log(`\n  🏆 WINNER: ${scores[0].name} (opponent forfeit/DQ)`);
  } else {
    console.log(`\n  💀 BOTH FAILED — Ahmad's math remains unformalized by machines`);
  }

  console.log("\n  Proof files saved to: tournament/match2/");
  console.log("  Manual verification required — run through actual proof checker.\n");
}

runMatch().catch(e => { console.error("Match failed:", e.message); process.exit(1); });
