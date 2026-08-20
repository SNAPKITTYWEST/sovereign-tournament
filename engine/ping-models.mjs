#!/usr/bin/env node
// Ping all candidate models in us-east-1 to find which are accessible
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";

const client = new BedrockRuntimeClient({ region: "us-east-1" });

const CANDIDATES = [
  { id: "deepseek.r1-v1:0", name: "DeepSeek R1 (reasoning)" },
  { id: "deepseek.v3.2", name: "DeepSeek V3.2" },
  { id: "mistral.mistral-large-3-675b-instruct", name: "Mistral Large 3 675B" },
  { id: "mistral.devstral-2-123b", name: "Devstral 2 123B (code)" },
  { id: "mistral.magistral-small-2509", name: "Magistral Small" },
  { id: "mistral.ministral-3-14b-instruct", name: "Ministral 14B" },
  { id: "us.openai.gpt-5.6-terra", name: "GPT-5.6 Terra" },
  { id: "us.openai.gpt-5.6-sol", name: "GPT-5.6 Sol" },
  { id: "us.openai.gpt-5.6-luna", name: "GPT-5.6 Luna" },
  { id: "us.xai.grok-4.6", name: "Grok 4.6" },
  { id: "moonshot.kimi-k2-thinking", name: "Kimi K2 Thinking" },
  { id: "moonshotai.kimi-k2.5", name: "Kimi K2.5" },
  { id: "zai.glm-5", name: "GLM 5" },
  { id: "zai.glm-4.7", name: "GLM 4.7" },
  { id: "qwen.qwen3-32b-v1:0", name: "Qwen3 32B" },
  { id: "qwen.qwen3-coder-30b-a3b-v1:0", name: "Qwen3 Coder 30B" },
  { id: "qwen.qwen3-coder-next", name: "Qwen3 Coder Next" },
  { id: "qwen.qwen3-next-80b-a3b", name: "Qwen3 Next 80B" },
  { id: "nvidia.nemotron-super-3-120b", name: "Nemotron Super 120B" },
  { id: "nvidia.nemotron-nano-3-30b", name: "Nemotron Nano 30B" },
  { id: "minimax.minimax-m2.5", name: "MiniMax M2.5" },
  { id: "meta.llama3-3-70b-instruct-v1:0", name: "Llama 3.3 70B" },
  { id: "meta.llama4-maverick-17b-instruct-v1:0", name: "Llama 4 Maverick 17B" },
  { id: "amazon.nova-pro-v1:0", name: "Nova Pro" },
  { id: "writer.palmyra-x5-v1:0", name: "Palmyra X5" },
  { id: "openai.gpt-oss-120b-1:0", name: "GPT-OSS 120B" },
];

async function ping(model) {
  try {
    const cmd = new ConverseCommand({
      modelId: model.id,
      messages: [{ role: "user", content: [{ text: "Reply with only the word READY" }] }],
      inferenceConfig: { maxTokens: 10, temperature: 0.0 },
    });
    const start = Date.now();
    const res = await client.send(cmd);
    const ms = Date.now() - start;
    const text = res.output?.message?.content?.[0]?.text || "";
    return { ...model, status: "✅ LIVE", ms, response: text.trim().slice(0, 30) };
  } catch (e) {
    const msg = e.message || "";
    if (msg.includes("not available") || msg.includes("not authorized") || msg.includes("AccessDenied"))
      return { ...model, status: "🔒 LOCKED", ms: 0, response: msg.slice(0, 60) };
    if (msg.includes("throttl") || msg.includes("Too many"))
      return { ...model, status: "⚡ THROTTLED", ms: 0, response: "rate limited but accessible" };
    return { ...model, status: "❌ ERROR", ms: 0, response: msg.slice(0, 60) };
  }
}

console.log("═══════════════════════════════════════════════════════════");
console.log("  BEDROCK MODEL PING — us-east-1 — Testing Access");
console.log("═══════════════════════════════════════════════════════════\n");

// Run 4 at a time to avoid throttling
const results = [];
for (let i = 0; i < CANDIDATES.length; i += 4) {
  const batch = CANDIDATES.slice(i, i + 4);
  const batchResults = await Promise.all(batch.map(ping));
  results.push(...batchResults);
  for (const r of batchResults) {
    const pad = r.name.padEnd(28);
    console.log(`  ${r.status} ${pad} ${r.ms ? r.ms + "ms" : ""} ${r.response}`);
  }
}

console.log("\n═══════════════════════════════════════════════════════════");
console.log("  AVAILABLE FOR TOURNAMENT:");
console.log("═══════════════════════════════════════════════════════════\n");

const live = results.filter(r => r.status === "✅ LIVE" || r.status === "⚡ THROTTLED");
for (const r of live) {
  console.log(`  ${r.id}`);
}
console.log(`\n  Total: ${live.length} models ready`);
