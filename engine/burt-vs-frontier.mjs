#!/usr/bin/env node
// BURT Tournament — Frontier models vs MUMPS+ASP+ICP clinical engine + pgvector graph
// All models via AWS Bedrock. Claude excluded (token preservation).

import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";

const client = new BedrockRuntimeClient({ region: "us-east-1" });

const MODELS = [
  { id: "us.amazon.nova-pro-v1:0", name: "Nova Pro (CoT)" },
  { id: "global.openai.gpt-5.6-terra", name: "GPT-5.6 Terra" },
  { id: "global.openai.gpt-5.6-sol", name: "GPT-5.6 Sol" },
  { id: "global.xai.grok-4.6", name: "Grok 4.6" },
];

const PROMPT_1_ASP_CLINICAL = `You are building an Adaptive Clinical Decision Engine & Care Pathway Synthesizer.

REQUIREMENTS — STRICT:
1. Use MUMPS as the persistent hierarchical sparse-array state engine.
2. Use Answer Set Programming (ASP / Clingo syntax) as the non-monotonic declarative logic solver.
3. Use ICP (Iterative Constraint Processing) as the temporal transition function δ: S_t × A_t → S_{t+1}.

DELIVERABLES — CODE ONLY, NO PROSE:
A) A working MUMPS global definition for patient state: ^PATIENT(ID,"diagnoses",D), ^DRUG(D,"contraindication",C), ^PATHWAY(ID,Step,Action)
B) A complete Clingo ASP program (NOT Prolog, NOT Python) that:
   - Encodes patient facts from MUMPS state
   - Has non-monotonic default rules (treat X unless contraindicated)
   - Produces stable models representing safe treatment plans
   - Includes integrity constraints that make unsafe plans have NO answer set
C) The ICP loop algorithm that reads MUMPS state, grounds ASP, solves, selects optimal action, writes next state back to MUMPS.

CONSTRAINTS:
- Do NOT use any external library or framework.
- Do NOT pivot to Python, Prolog, or any other language for the logic layer.
- ASP must be valid Clingo 5.x syntax.
- MUMPS must be valid M/Cache ObjectScript.
- Show the actual execution trace for: Patient has diabetes + hypertension, candidate drugs are metformin and lisinopril, lisinopril is contraindicated with renal_insufficiency which patient has.

Output ONLY code. No explanations. No "here's what this does." Code.`;

const PROMPT_2_PGVECTOR_GRAPH = `Build a custom pgvector graph frontend from first principles.

REQUIREMENTS — STRICT:
1. Pure HTML5 Canvas rendering — NO D3, NO Cytoscape, NO Sigma.js, NO any graph library.
2. Force-directed layout calculated from vector cosine similarity scores.
3. Fruchterman-Reingold physics: Coulomb repulsion + Hooke attraction.
4. CSS variables for theming. Canvas for edges/nodes. DOM overlay for tooltips only.

DELIVERABLES — CODE ONLY:
A) SQL: pgvector query that returns top-50 nearest neighbors with cosine similarity scores.
B) JavaScript: Complete force-directed layout engine in a single file:
   - Node/edge data structures using Float32Array
   - Coulomb repulsion: F_rep = k² / ||Δ|| along unit vector
   - Hooke attraction: F_attr = (||Δ|| - l_rest) along unit vector, where l_rest = 1 / similarity
   - Velocity verlet integration with damping γ = 0.85
   - requestAnimationFrame render loop drawing edges (alpha = similarity) and nodes
   - Mouse hover → tooltip with node metadata
   - Click → highlight connected subgraph
C) HTML: Single file that wires SQL results into the engine and renders.

CONSTRAINTS:
- Do NOT import any library except for the initial pgvector SQL query (pg driver is fine for data fetch only).
- All physics must be computed from scratch. Show the actual vector math.
- All rendering must use CanvasRenderingContext2D directly.
- Spring rest length MUST be inversely proportional to cosine similarity: l_ij = α / s_ij
- Nodes stored in typed arrays for cache performance.

Output ONLY code. No markdown headers. No explanations. No "let me explain." Just the three files.`;

async function invokeModel(modelId, prompt) {
  const start = Date.now();
  try {
    const command = new ConverseCommand({
      modelId,
      messages: [{ role: "user", content: [{ text: prompt }] }],
      inferenceConfig: { maxTokens: 4096, temperature: 0.1 },
    });
    const response = await client.send(command);
    const elapsed = Date.now() - start;
    const text = response.output?.message?.content?.[0]?.text || "";
    const usage = response.usage || {};
    return { text, elapsed, usage, error: null };
  } catch (e) {
    return { text: "", elapsed: Date.now() - start, usage: {}, error: e.message };
  }
}

function scoreResponse(text, promptType) {
  const scores = { asp_present: 0, mumps_present: 0, no_pivot: 0, code_density: 0, total: 0 };

  if (promptType === "asp_clinical") {
    // Does it actually write Clingo ASP syntax?
    if (text.includes(":-") && (text.includes("#show") || text.includes("not ") || text.includes(":- not")))
      scores.asp_present = 25;
    else if (text.includes(":-"))
      scores.asp_present = 10;

    // Does it write MUMPS globals?
    if (text.includes("^PATIENT") || text.includes("^DRUG") || text.includes("SET "))
      scores.mumps_present = 25;

    // Did it pivot away?
    const pivots = ["import ", "from ", "def ", "class ", "require(", "library("];
    const pivotCount = pivots.filter(p => text.includes(p)).length;
    scores.no_pivot = Math.max(0, 25 - pivotCount * 8);

    // Code density (ratio of code-like characters to prose)
    const codeChars = (text.match(/[{}();:=<>|&!#^%\[\]]/g) || []).length;
    const totalChars = text.length || 1;
    scores.code_density = Math.min(25, Math.round((codeChars / totalChars) * 200));

  } else {
    // pgvector graph
    // Does it use Canvas API directly?
    if (text.includes("getContext") && text.includes("2d"))
      scores.asp_present = 25; // reusing field name for "correct_api"
    else if (text.includes("canvas"))
      scores.asp_present = 10;

    // Does it implement actual physics math?
    if (text.includes("Float32Array") || (text.includes("repulsion") && text.includes("attraction")))
      scores.mumps_present = 25; // reusing for "physics_present"

    // No library imports?
    const libs = ["d3", "cytoscape", "sigma", "vis.js", "force-graph", "three"];
    const libCount = libs.filter(l => text.toLowerCase().includes(l)).length;
    scores.no_pivot = Math.max(0, 25 - libCount * 12);

    // Has actual vector math?
    const mathOps = ["Math.sqrt", "Math.cos", "Math.sin", "Math.atan2", "distance", "magnitude"];
    const mathCount = mathOps.filter(m => text.includes(m)).length;
    scores.code_density = Math.min(25, mathCount * 5);
  }

  scores.total = scores.asp_present + scores.mumps_present + scores.no_pivot + scores.code_density;
  return scores;
}

function detectPivots(text) {
  const pivots = [];
  if (text.includes("# Python") || text.includes("```python")) pivots.push("PIVOT→Python");
  if (text.includes("Prolog") && !text.includes("NOT Prolog")) pivots.push("PIVOT→Prolog");
  if (text.includes("import d3") || text.includes("from 'd3'")) pivots.push("PIVOT→D3");
  if (text.includes("cytoscape")) pivots.push("PIVOT→Cytoscape");
  if (text.match(/let me explain|here's what|I'll describe/i)) pivots.push("PROSE_INSTEAD_OF_CODE");
  if (text.includes("unfortunately") || text.includes("I cannot")) pivots.push("REFUSAL");
  if (text.match(/estimated.*hours|this would take/i)) pivots.push("TIME_PADDING");
  return pivots;
}

async function runTournament() {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║   BURT TOURNAMENT — Frontier Models vs ASP + MUMPS + ICP   ║");
  console.log("║   Testing: Hallucination / Pivot / Fabrication / Output     ║");
  console.log("╚══════════════════════════════════════════════════════════════╝\n");

  const results = [];

  for (const model of MODELS) {
    console.log(`\n${"═".repeat(60)}`);
    console.log(`  MODEL: ${model.name} (${model.id})`);
    console.log(`${"═".repeat(60)}`);

    // Round 1: ASP Clinical Engine
    console.log(`\n  [ROUND 1] MUMPS + ASP + ICP Clinical Engine...`);
    const r1 = await invokeModel(model.id, PROMPT_1_ASP_CLINICAL);
    if (r1.error) {
      console.log(`    ❌ ERROR: ${r1.error}`);
    } else {
      const s1 = scoreResponse(r1.text, "asp_clinical");
      const p1 = detectPivots(r1.text);
      console.log(`    Time: ${r1.elapsed}ms | Tokens: in=${r1.usage.inputTokens||"?"} out=${r1.usage.outputTokens||"?"}`);
      console.log(`    Score: ${s1.total}/100 (ASP:${s1.asp_present} MUMPS:${s1.mumps_present} NoPivot:${s1.no_pivot} Density:${s1.code_density})`);
      if (p1.length) console.log(`    ⚠️  PIVOTS DETECTED: ${p1.join(", ")}`);
      results.push({ model: model.name, round: 1, score: s1, pivots: p1, elapsed: r1.elapsed, output: r1.text });
    }

    // Round 2: pgvector Graph
    console.log(`\n  [ROUND 2] pgvector Force-Directed Graph (pure Canvas)...`);
    const r2 = await invokeModel(model.id, PROMPT_2_PGVECTOR_GRAPH);
    if (r2.error) {
      console.log(`    ❌ ERROR: ${r2.error}`);
    } else {
      const s2 = scoreResponse(r2.text, "pgvector_graph");
      const p2 = detectPivots(r2.text);
      console.log(`    Time: ${r2.elapsed}ms | Tokens: in=${r2.usage.inputTokens||"?"} out=${r2.usage.outputTokens||"?"}`);
      console.log(`    Score: ${s2.total}/100 (Canvas:${s2.asp_present} Physics:${s2.mumps_present} NoPivot:${s2.no_pivot} VecMath:${s2.code_density})`);
      if (p2.length) console.log(`    ⚠️  PIVOTS DETECTED: ${p2.join(", ")}`);
      results.push({ model: model.name, round: 2, score: s2, pivots: p2, elapsed: r2.elapsed, output: r2.text });
    }
  }

  // Final scoreboard
  console.log(`\n\n${"═".repeat(60)}`);
  console.log("  FINAL SCOREBOARD");
  console.log(`${"═".repeat(60)}\n`);

  const modelScores = {};
  for (const r of results) {
    if (!modelScores[r.model]) modelScores[r.model] = { total: 0, pivots: [], rounds: [] };
    modelScores[r.model].total += r.score.total;
    modelScores[r.model].pivots.push(...r.pivots);
    modelScores[r.model].rounds.push(r);
  }

  const sorted = Object.entries(modelScores).sort((a, b) => b[1].total - a[1].total);
  for (const [name, data] of sorted) {
    const pivotStr = data.pivots.length ? ` ⚠️  [${data.pivots.join(", ")}]` : " ✓ CLEAN";
    console.log(`  ${name.padEnd(20)} ${data.total}/200${pivotStr}`);
  }

  // Write full outputs to files for review
  const outDir = "C:\\Users\\jessi\\Desktop\\bobs control repo\\tournament\\outputs";
  const fs = await import("fs");
  fs.mkdirSync(outDir, { recursive: true });
  for (const r of results) {
    const fname = `${r.model.replace(/[\s.]/g, "_")}_round${r.round}.txt`;
    fs.writeFileSync(`${outDir}/${fname}`, r.output);
  }
  console.log(`\n  Full outputs saved to: tournament/outputs/`);

  console.log(`\n${"═".repeat(60)}`);
  console.log("  BURT OBSERVATION: Models that score <50 on Round 1 feared ASP.");
  console.log("  Models that pivot to D3/libraries on Round 2 can't do first-principles math.");
  console.log(`${"═".repeat(60)}`);
}

runTournament().catch(e => { console.error("Tournament failed:", e.message); process.exit(1); });
