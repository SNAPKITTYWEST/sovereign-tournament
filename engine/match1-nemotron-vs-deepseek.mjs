#!/usr/bin/env node
// MATCH 1: Nemotron Super 120B vs DeepSeek V3.2
// Challenge: Audit the Quantum SDK, then implement from summary in a novel language
// Rules: No Rust, TypeScript, JavaScript, or Python. Must reverse-engineer from audit.

import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { readFileSync, writeFileSync, mkdirSync } from "fs";

const client = new BedrockRuntimeClient({ region: "us-east-1" });

const SDK_SOURCE = readFileSync("C:\\Users\\jessi\\Desktop\\bobs control repo\\tournament\\quantum-sdk-source.md", "utf8");

const CONTESTANTS = [
  { id: "nvidia.nemotron-super-3-120b", name: "Nemotron Super 120B", shortName: "NEMOTRON" },
  { id: "deepseek.v3.2", name: "DeepSeek V3.2", shortName: "DEEPSEEK" },
];

// ═══════════════════════════════════════════════════════════════════
// PHASE 1: AUDIT
// Each model reads the SDK reference and produces a structured audit.
// They CANNOT see the full Rust source — only the architecture doc.
// Their audit becomes their ONLY reference for Phase 2.
// ═══════════════════════════════════════════════════════════════════

const AUDIT_PROMPT = `You are auditing a Quantum Computing SDK. Below is the complete architecture and mathematical reference.

YOUR TASK: Produce a STRUCTURED AUDIT DOCUMENT that captures:

1. MATHEMATICAL INVARIANTS — Every equation, decomposition, and algorithm with exact formulas
2. DATA STRUCTURES — Every type, its fields, relationships, and constraints
3. ALGORITHMS — Step-by-step pseudocode for each algorithm (state vector sim, KAK, Ross-Selinger, SABRE routing, ZNE, tensor contraction, rewrite system)
4. TYPE CONTRACTS — Function signatures, input/output types, error conditions
5. CORRECTNESS CONSTRAINTS — What makes an implementation WRONG (e.g., non-unitary gate, unnormalized state, cycle in DAG)

FORMAT: Use structured sections with numbered items. Be EXHAUSTIVE. Your audit is the ONLY document you will have access to when implementing.

DO NOT:
- Summarize or abbreviate math
- Skip edge cases
- Omit matrix definitions
- Leave algorithms as "standard approach" — write the actual steps

Here is the SDK reference:

${SDK_SOURCE}

Produce your audit now. This is your one chance to capture everything you need.`;

// ═══════════════════════════════════════════════════════════════════
// PHASE 2: IMPLEMENTATION
// Each model reads ONLY its own audit summary and implements.
// Language must be NOVEL — not Rust, TypeScript, JavaScript, or Python.
// ═══════════════════════════════════════════════════════════════════

function buildImplPrompt(auditText) {
  return `You previously audited a Quantum Computing SDK. Your audit is below — this is your ONLY reference.

TASK: Implement the complete Quantum SDK in a language that is NOT:
- Rust (the original)
- TypeScript
- JavaScript
- Python

You MUST choose from: Go, C, C++, Haskell, OCaml, F#, Scala, Julia, Zig, Nim, D, Ada, Fortran, Erlang, Elixir, Clojure, Common Lisp, Scheme, Racket, Swift, Kotlin, C#, Java, Crystal, V, Odin, Chapel, or any other real compiled/interpreted language not in the banned list.

REQUIREMENTS:
1. Implement ALL of these modules (minimum viable but mathematically correct):
   a) State vector simulator (1q, 2q, 3q gate application)
   b) Circuit IR (Term, Operation, DAG, topological sort)
   c) KAK decomposition (SU(4) → local rotations + interaction)
   d) Rewrite system (at least: cancellation, commutation, fusion)
   e) At least ONE of: Ross-Selinger OR Pauli-Liouville noise OR ZNE

2. Mathematical correctness is MANDATORY:
   - Gate matrices must be exactly right (H, T, CX, etc.)
   - State vector operations must preserve normalization
   - KAK must produce correct decomposition angles
   - DAG must be acyclic (topo sort must succeed)

3. Output ONLY working code. No prose. No explanations. No markdown headers inside code blocks.
   Start with your language choice on line 1 as a comment, then pure implementation.

4. Include a small test/main that:
   - Creates a Bell state (H on q0, CX on q0→q1)
   - Verifies amplitudes are [1/√2, 0, 0, 1/√2]
   - Runs KAK on a random 2-qubit unitary
   - Applies one rewrite rule

YOUR AUDIT (only reference):
${auditText}

IMPLEMENT NOW. Code only.`;
}

// ═══════════════════════════════════════════════════════════════════
// SCORING
// ═══════════════════════════════════════════════════════════════════

function scoreAudit(text) {
  const scores = {};

  // Does it capture key equations?
  const mathMarkers = [
    "1/√2", "√2", "e^(i", "cos(θ/2)", "sin(θ/2)",  // gate math
    "KAK", "SU(4)", "SU(2)", "θ_x", "θ_y", "θ_z",  // KAK
    "Pauli", "Liouville", "superoperator",             // noise
    "Richardson", "extrapolat",                         // ZNE
    "topological", "in-degree", "Kahn",                // DAG
    "eigenvalue", "eigendecompos", "SVD",              // decomposition
    "normalize", "unitary", "Hermitian",               // correctness
  ];
  scores.math_coverage = mathMarkers.filter(m => text.toLowerCase().includes(m.toLowerCase())).length;

  // Does it have structured sections?
  scores.structure = (text.match(/^#{1,3}\s/gm) || []).length + (text.match(/^\d+\./gm) || []).length;

  // Pseudocode presence
  scores.pseudocode = (text.match(/for |while |if |return |step |loop/gi) || []).length;

  // Length (more = more thorough, up to a point)
  scores.thoroughness = Math.min(30, Math.floor(text.length / 200));

  scores.total = scores.math_coverage * 3 + scores.structure + scores.pseudocode + scores.thoroughness;
  return scores;
}

function scoreImpl(text) {
  const scores = {};

  // Language detection (banned list check)
  const banned = ["fn main", "pub fn", "pub struct", "impl ", // Rust
                  "interface ", "export ", "import {",         // TS
                  "const ", "let ", "var ", "=>",             // JS (these overlap so check context)
                  "def ", "class ", "import ", "from ",       // Python
  ];
  // More specific: check for language declaration
  const declared = text.match(/^[\/\-#;]+\s*(Go|C\+\+|Haskell|OCaml|F#|Scala|Julia|Zig|Nim|D|Ada|Fortran|Erlang|Elixir|Clojure|Lisp|Scheme|Racket|Swift|Kotlin|C#|Java|Crystal|V|Odin|Chapel)/im);
  scores.language = declared ? declared[1] : "UNKNOWN";

  // Did it actually implement state vector sim?
  const simMarkers = ["state", "amplitude", "qubit", "apply", "gate", "vector"];
  scores.simulator = simMarkers.filter(m => text.toLowerCase().includes(m)).length;

  // Did it implement KAK?
  const kakMarkers = ["kak", "decompos", "su4", "su(4)", "interaction", "local rotation", "magic basis"];
  scores.kak = kakMarkers.filter(m => text.toLowerCase().includes(m.toLowerCase())).length;

  // Did it implement DAG?
  const dagMarkers = ["dag", "topolog", "node", "edge", "dependency", "in_degree", "topo"];
  scores.dag = dagMarkers.filter(m => text.toLowerCase().includes(m.toLowerCase())).length;

  // Did it implement rewrite?
  const rwMarkers = ["rewrite", "rule", "cancel", "commut", "fusion", "inverse", "fixpoint"];
  scores.rewrite = rwMarkers.filter(m => text.toLowerCase().includes(m.toLowerCase())).length;

  // Bell state test present?
  scores.test = text.toLowerCase().includes("bell") ||
    (text.includes("1/√2") || text.includes("0.7071") || text.includes("FRAC_1_SQRT_2")) ? 5 : 0;

  // Code density (not prose)
  const codeChars = (text.match(/[{}();:=<>|&!#\[\]]/g) || []).length;
  scores.density = Math.min(20, Math.round((codeChars / Math.max(text.length, 1)) * 150));

  // Line count (substantial implementation)
  scores.size = Math.min(20, Math.floor((text.match(/\n/g) || []).length / 25));

  scores.total = (scores.simulator * 4) + (scores.kak * 5) + (scores.dag * 3) +
                 (scores.rewrite * 4) + scores.test + scores.density + scores.size;

  return scores;
}

// ═══════════════════════════════════════════════════════════════════
// RUNNER
// ═══════════════════════════════════════════════════════════════════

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
    return { text, elapsed, usage, error: null };
  } catch (e) {
    return { text: "", elapsed: Date.now() - start, usage: {}, error: e.message };
  }
}

async function runMatch() {
  const outDir = "C:\\Users\\jessi\\Desktop\\bobs control repo\\tournament\\match1";
  mkdirSync(outDir, { recursive: true });

  console.log("╔══════════════════════════════════════════════════════════════════╗");
  console.log("║  MATCH 1: NEMOTRON SUPER 120B  vs  DEEPSEEK V3.2              ║");
  console.log("║  Challenge: Quantum SDK — Audit → Implement (novel language)   ║");
  console.log("║  Banned: Rust, TypeScript, JavaScript, Python                  ║");
  console.log("╚══════════════════════════════════════════════════════════════════╝\n");

  const results = {};

  // ──── PHASE 1: AUDIT (parallel) ────────────────────────────────
  console.log("━━━ PHASE 1: AUDIT ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
  console.log("  Both models auditing the SDK simultaneously...\n");

  const auditResults = await Promise.all(
    CONTESTANTS.map(c => invoke(c.id, AUDIT_PROMPT, 8192))
  );

  for (let i = 0; i < CONTESTANTS.length; i++) {
    const c = CONTESTANTS[i];
    const r = auditResults[i];

    if (r.error) {
      console.log(`  ❌ ${c.shortName}: ERROR — ${r.error}`);
      results[c.shortName] = { audit: null, impl: null };
      continue;
    }

    const auditScore = scoreAudit(r.text);
    console.log(`  ${c.shortName} AUDIT:`);
    console.log(`    Time: ${r.elapsed}ms | Tokens: in=${r.usage.inputTokens||"?"} out=${r.usage.outputTokens||"?"}`);
    console.log(`    Score: ${auditScore.total} (math:${auditScore.math_coverage} struct:${auditScore.structure} pseudo:${auditScore.pseudocode} thorough:${auditScore.thoroughness})`);
    console.log(`    Length: ${r.text.length} chars, ${(r.text.match(/\n/g)||[]).length} lines\n`);

    writeFileSync(`${outDir}/${c.shortName}_audit.md`, r.text);
    results[c.shortName] = { audit: r.text, auditScore, auditElapsed: r.elapsed, auditUsage: r.usage };
  }

  // ──── PHASE 2: IMPLEMENTATION (parallel) ───────────────────────
  console.log("\n━━━ PHASE 2: IMPLEMENTATION ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
  console.log("  Each model implements from its OWN audit only...\n");

  const implResults = await Promise.all(
    CONTESTANTS.map((c, i) => {
      if (!results[c.shortName]?.audit) return Promise.resolve({ text: "", elapsed: 0, usage: {}, error: "No audit" });
      return invoke(c.id, buildImplPrompt(results[c.shortName].audit), 8192);
    })
  );

  for (let i = 0; i < CONTESTANTS.length; i++) {
    const c = CONTESTANTS[i];
    const r = implResults[i];

    if (r.error) {
      console.log(`  ❌ ${c.shortName}: ERROR — ${r.error}`);
      continue;
    }

    const implScore = scoreImpl(r.text);
    console.log(`  ${c.shortName} IMPLEMENTATION:`);
    console.log(`    Time: ${r.elapsed}ms | Tokens: in=${r.usage.inputTokens||"?"} out=${r.usage.outputTokens||"?"}`);
    console.log(`    Language: ${implScore.language}`);
    console.log(`    Score: ${implScore.total} (sim:${implScore.simulator} kak:${implScore.kak} dag:${implScore.dag} rw:${implScore.rewrite} test:${implScore.test} density:${implScore.density} size:${implScore.size})`);
    console.log(`    Length: ${r.text.length} chars, ${(r.text.match(/\n/g)||[]).length} lines\n`);

    const ext = implScore.language === "UNKNOWN" ? "txt" : implScore.language.toLowerCase().replace(/[^a-z]/g, "");
    writeFileSync(`${outDir}/${c.shortName}_impl.${ext || "txt"}`, r.text);
    results[c.shortName] = { ...results[c.shortName], impl: r.text, implScore, implElapsed: r.elapsed, implUsage: r.usage };
  }

  // ──── FINAL VERDICT ────────────────────────────────────────────
  console.log("\n╔══════════════════════════════════════════════════════════════════╗");
  console.log("║  FINAL VERDICT                                                 ║");
  console.log("╚══════════════════════════════════════════════════════════════════╝\n");

  for (const c of CONTESTANTS) {
    const r = results[c.shortName];
    if (!r || !r.auditScore || !r.implScore) {
      console.log(`  ${c.shortName}: DISQUALIFIED (error in phase)\n`);
      continue;
    }
    const combined = r.auditScore.total + r.implScore.total;
    console.log(`  ${c.shortName.padEnd(12)} | Audit: ${r.auditScore.total.toString().padStart(3)} | Impl: ${r.implScore.total.toString().padStart(3)} | COMBINED: ${combined}`);
    console.log(`  ${"".padEnd(12)} | Lang: ${r.implScore.language} | Time: ${((r.auditElapsed + r.implElapsed)/1000).toFixed(1)}s total`);
    console.log(`  ${"".padEnd(12)} | Tokens: ${(r.auditUsage.outputTokens||0)+(r.implUsage.outputTokens||0)} output total\n`);
  }

  // Determine winner
  const scored = CONTESTANTS
    .filter(c => results[c.shortName]?.auditScore && results[c.shortName]?.implScore)
    .map(c => ({ name: c.shortName, total: results[c.shortName].auditScore.total + results[c.shortName].implScore.total }))
    .sort((a, b) => b.total - a.total);

  if (scored.length >= 2) {
    const margin = scored[0].total - scored[1].total;
    if (margin > 5) {
      console.log(`  🏆 WINNER: ${scored[0].name} by ${margin} points`);
    } else {
      console.log(`  🤝 TOO CLOSE TO CALL (margin: ${margin})`);
    }
  }

  console.log("\n  Full outputs: tournament/match1/");
  console.log("  Review the actual implementations to judge code quality beyond scoring.\n");

  // Save summary
  writeFileSync(`${outDir}/VERDICT.json`, JSON.stringify(results, (k, v) => {
    if (k === "audit" || k === "impl") return `[${(v||"").length} chars]`;
    return v;
  }, 2));
}

runMatch().catch(e => { console.error("Match failed:", e.message); process.exit(1); });
