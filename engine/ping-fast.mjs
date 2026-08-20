#!/usr/bin/env node
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";

const client = new BedrockRuntimeClient({ region: "us-east-1" });

const CANDIDATES = [
  "deepseek.v3.2",
  "mistral.mistral-large-3-675b-instruct",
  "mistral.devstral-2-123b",
  "mistral.magistral-small-2509",
  "mistral.ministral-3-14b-instruct",
  "us.openai.gpt-5.6-terra",
  "us.xai.grok-4.6",
  "moonshot.kimi-k2-thinking",
  "moonshotai.kimi-k2.5",
  "zai.glm-5",
  "zai.glm-4.7",
  "qwen.qwen3-32b-v1:0",
  "qwen.qwen3-coder-30b-a3b-v1:0",
  "qwen.qwen3-coder-next",
  "qwen.qwen3-next-80b-a3b",
  "nvidia.nemotron-super-3-120b",
  "nvidia.nemotron-nano-3-30b",
  "minimax.minimax-m2.5",
  "meta.llama3-3-70b-instruct-v1:0",
  "meta.llama4-maverick-17b-instruct-v1:0",
  "amazon.nova-pro-v1:0",
  "writer.palmyra-x5-v1:0",
  "openai.gpt-oss-120b-1:0",
];

async function ping(id) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const cmd = new ConverseCommand({
      modelId: id,
      messages: [{ role: "user", content: [{ text: "Reply READY" }] }],
      inferenceConfig: { maxTokens: 5, temperature: 0.0 },
    });
    const start = Date.now();
    const res = await client.send(cmd, { abortSignal: ctrl.signal });
    clearTimeout(timer);
    return { id, ok: true, ms: Date.now() - start };
  } catch (e) {
    clearTimeout(timer);
    const msg = e.message || "";
    if (msg.includes("throttl") || msg.includes("Too many"))
      return { id, ok: true, ms: 0, note: "throttled but accessible" };
    return { id, ok: false, err: msg.slice(0, 50) };
  }
}

// Fire all at once
const results = await Promise.all(CANDIDATES.map(ping));

console.log("\n✅ LIVE MODELS (ready for tournament):\n");
const live = results.filter(r => r.ok);
for (const r of live) console.log(`  ${r.id.padEnd(45)} ${r.ms||0}ms ${r.note||""}`);

console.log("\n🔒 LOCKED/ERROR:\n");
const dead = results.filter(r => !r.ok);
for (const r of dead) console.log(`  ${r.id.padEnd(45)} ${r.err}`);

console.log(`\n  TOTAL LIVE: ${live.length} / ${CANDIDATES.length}`);
