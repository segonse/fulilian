#!/usr/bin/env node

/**
 * 游戏图片资源生成脚本
 * 通过向量引擎 API 调用图片生成模型，并保存到指定目录
 *
 * 支持模型 (优先级从高到低):
 *   - gpt-image-1.5:  GPT Image 1.5 (同步，dall-e-3 格式，支持透明背景，限时特价分组)
 *   - gemini-3-pro:   Gemini 3 Pro Image Preview (同步，原生 Gemini 格式，限时特价分组)
 *
 * 用法:
 *   node scripts/generate-asset.mjs --prompt "..." --output "public/assets/characters/frieren.png"
 *   node scripts/generate-asset.mjs --prompt "..." --output "..." --model gemini-3-pro
 *
 * 环境变量:
 *   VECTOR_ENGINE_API_KEY - 向量引擎 API Key (sk-xxx)
 *
 * 注意: 建议在向量引擎后台创建绑定「限时特价分组」的专用令牌，以获得最低价格
 */

import fs from "fs";
import path from "path";
import https from "https";
import http from "http";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, "..");

// ============ 配置 ============
const API_BASE = "https://api.vectorengine.ai";

// 模型定义：按优先级排序（均选择限时特价分组，价格最优）
const MODELS = {
  "gpt-image-1.5": {
    type: "openai-image",
    model: "gpt-image-1.5-all",
    size: "1024x1024",
    transparent: true,
  },
  "gemini-3-pro": {
    type: "gemini-native",
    model: "gemini-3-pro-image-preview",
    transparent: false, // Gemini 原生 API 不支持透明背景
    aspectRatio: "3:4", // 支持: 1:1, 3:4, 4:3, 9:16, 16:9
    imageSize: "1K", // 支持: 256, 512, 1K
  },
};

// 默认模型和自动降级顺序
const DEFAULT_MODEL = "gpt-image-1.5";
const FALLBACK_ORDER = ["gpt-image-1.5", "gemini-3-pro"];

const RESULT_ENDPOINT = "/fal-ai/auto/requests";
const POLL_INTERVAL_MS = 3000;
const MAX_POLL_ATTEMPTS = 60;
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 3000;
const HTTP_TIMEOUT_MS = 120000; // 图片生成可能较慢，120秒超时

// ============ 工具函数 ============

function loadEnv() {
  const envPath = path.join(PROJECT_ROOT, ".env");
  if (!fs.existsSync(envPath)) {
    return {};
  }
  const content = fs.readFileSync(envPath, "utf-8");
  const env = {};
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    // 去除引号
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

function getApiKey() {
  const envVars = loadEnv();
  const key =
    process.env.VECTOR_ENGINE_API_KEY || envVars.VECTOR_ENGINE_API_KEY;
  if (!key) {
    console.error("错误: 未设置 VECTOR_ENGINE_API_KEY");
    console.error("请在项目根目录的 .env 文件中设置:");
    console.error("  VECTOR_ENGINE_API_KEY=sk-your-api-key");
    process.exit(1);
  }
  return key;
}

function parseArgs() {
  const args = process.argv.slice(2);
  const result = { prompt: "", output: "", num: 1, model: DEFAULT_MODEL };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "--prompt":
      case "-p":
        result.prompt = args[++i];
        break;
      case "--output":
      case "-o":
        result.output = args[++i];
        break;
      case "--num":
      case "-n":
        result.num = parseInt(args[++i], 10) || 1;
        break;
      case "--model":
      case "-m":
        result.model = args[++i];
        break;
      case "--help":
      case "-h":
        printHelp();
        process.exit(0);
    }
  }

  if (!result.prompt) {
    console.error("错误: 缺少 --prompt 参数");
    printHelp();
    process.exit(1);
  }
  if (!result.output) {
    console.error("错误: 缺少 --output 参数");
    printHelp();
    process.exit(1);
  }
  if (!MODELS[result.model]) {
    console.error(
      `错误: 不支持的模型 "${result.model}"，可用: ${Object.keys(MODELS).join(", ")}`,
    );
    process.exit(1);
  }
  return result;
}

function printHelp() {
  console.log(`
游戏图片资源生成工具 (向量引擎)
================================
用法:
  node scripts/generate-asset.mjs --prompt "描述" --output "输出路径" [--model 模型]

参数:
  --prompt, -p   图片生成提示词 (必填)
  --output, -o   输出文件路径，相对于项目根目录 (必填)
  --model, -m    模型选择: ${Object.keys(MODELS).join(", ")} (默认: ${DEFAULT_MODEL})
  --num, -n      生成图片数量，默认 1
  --help, -h     显示帮助

降级顺序: ${FALLBACK_ORDER.join(" -> ")}
如果指定模型不可用，会自动尝试下一个模型。

示例:
  node scripts/generate-asset.mjs -p "anime elf mage, transparent bg" -o "public/assets/characters/frieren.png"
  node scripts/generate-asset.mjs -p "dark fantasy forest" -o "public/assets/backgrounds/forest.png" -m flux
  `);
}

function httpRequest(url, options, body) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url);
    const lib = parsedUrl.protocol === "https:" ? https : http;

    const req = lib.request(parsedUrl, options, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => {
        const data = Buffer.concat(chunks);
        if (res.headers["content-type"]?.includes("application/json")) {
          try {
            resolve({
              status: res.statusCode,
              data: JSON.parse(data.toString()),
            });
          } catch {
            resolve({ status: res.statusCode, data: data });
          }
        } else {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });

    req.on("error", reject);
    req.setTimeout(HTTP_TIMEOUT_MS, () => {
      req.destroy();
      reject(new Error(`请求超时 (${HTTP_TIMEOUT_MS / 1000}s)`));
    });

    if (body) {
      req.write(typeof body === "string" ? body : JSON.stringify(body));
    }
    req.end();
  });
}

function downloadFile(url, outputPath) {
  return new Promise((resolve, reject) => {
    const doRequest = (requestUrl, redirectCount = 0) => {
      if (redirectCount > 5) {
        reject(new Error("重定向次数过多"));
        return;
      }
      const parsed = new URL(requestUrl);
      const lib = parsed.protocol === "https:" ? https : http;
      lib
        .get(parsed, (res) => {
          if (
            res.statusCode >= 300 &&
            res.statusCode < 400 &&
            res.headers.location
          ) {
            doRequest(res.headers.location, redirectCount + 1);
            return;
          }
          if (res.statusCode !== 200) {
            reject(new Error(`下载失败 (${res.statusCode})`));
            return;
          }
          const dir = path.dirname(outputPath);
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          const ws = fs.createWriteStream(outputPath);
          res.pipe(ws);
          ws.on("finish", () => {
            ws.close();
            resolve();
          });
          ws.on("error", reject);
        })
        .on("error", reject);
    };
    doRequest(url);
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function ensureDir(filePath) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

// ============ 模型 A: OpenAI 标准格式 (/v1/images/generations) ============
// 支持: gpt-image-1.5-all

async function openaiImageGenerate(apiKey, prompt, modelName) {
  const config = MODELS[modelName];
  console.log(`正在请求图片生成...`);

  const body = {
    model: config.model,
    prompt: prompt,
    n: 1,
    size: config.size || "1024x1024",
  };

  // gpt-image-1 支持透明背景
  if (config.transparent) {
    body.background = "transparent";
    body.output_format = "png";
  }

  const response = await httpRequest(
    `${API_BASE}/v1/images/generations`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
    },
    body,
  );

  if (response.status !== 200) {
    const msg =
      response.data?.error?.message ||
      response.data?.error?.message_zh ||
      JSON.stringify(response.data);
    throw new Error(`请求失败 (${response.status}): ${msg}`);
  }

  const data = response.data;

  // 返回格式 1: { data: [{ url: "https://..." }] }
  if (data.data && data.data.length > 0) {
    const item = data.data[0];
    if (item.url) {
      console.log("图片生成完成！");
      return {
        type: "url",
        images: [{ url: item.url, width: 1024, height: 1024 }],
      };
    }
    if (item.b64_json) {
      console.log("图片生成完成 (base64)！");
      return { type: "base64", data: item.b64_json, mimeType: "image/png" };
    }
  }

  // 返回格式 2: chat completion 格式 (gpt-image-1 可能返回这种)
  if (data.choices && data.choices.length > 0) {
    const content = data.choices[0].message?.content;
    if (typeof content === "string") {
      const match = content.match(
        /data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)/,
      );
      if (match)
        return {
          type: "base64",
          data: match[2],
          mimeType: `image/${match[1]}`,
        };
    }
    if (Array.isArray(content)) {
      for (const part of content) {
        if (part.type === "image_url" && part.image_url?.url) {
          const m = part.image_url.url.match(
            /data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)/,
          );
          if (m)
            return { type: "base64", data: m[2], mimeType: `image/${m[1]}` };
          if (part.image_url.url.startsWith("http"))
            return {
              type: "url",
              images: [{ url: part.image_url.url, width: 1024, height: 1024 }],
            };
        }
      }
    }
  }
  throw new Error(`无法解析响应: ${JSON.stringify(data).substring(0, 300)}`);
}

// ============ 模型 B: Gemini 原生格式 (gemini-3-pro-image-preview) ============

async function geminiNativeGenerate(apiKey, prompt) {
  console.log("正在请求图片生成 (Gemini 原生格式)...");

  const config = MODELS["gemini-3-pro"];
  const url = `${API_BASE}/v1beta/models/${config.model}:generateContent?key=${apiKey}`;

  const body = {
    contents: [
      {
        role: "user",
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      responseModalities: ["TEXT", "IMAGE"],
      imageConfig: {
        aspectRatio: config.aspectRatio || "3:4",
        imageSize: config.imageSize || "1K",
      },
    },
  };

  const response = await httpRequest(
    url,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
    },
    body,
  );

  if (response.status !== 200) {
    const msg = response.data?.error?.message || JSON.stringify(response.data);
    throw new Error(`请求失败 (${response.status}): ${msg}`);
  }

  const data = response.data;

  // Gemini 原生格式返回: candidates[].content.parts[].inlineData.data
  if (data.candidates && data.candidates.length > 0) {
    const parts = data.candidates[0].content?.parts || [];
    for (const part of parts) {
      if (part.inlineData && part.inlineData.data) {
        const mimeType = part.inlineData.mimeType || "image/png";
        console.log("图片生成完成 (Gemini base64)！");
        return { type: "base64", data: part.inlineData.data, mimeType };
      }
    }
  }

  throw new Error(
    `无法从 Gemini 响应中提取图片: ${JSON.stringify(data).substring(0, 300)}`,
  );
}

// ============ 统一生成入口 ============

async function generateImage(apiKey, prompt, modelName, numImages) {
  const config = MODELS[modelName];
  if (config.type === "openai-image")
    return await openaiImageGenerate(apiKey, prompt, modelName);
  if (config.type === "gemini-native")
    return await geminiNativeGenerate(apiKey, prompt);
  throw new Error(`未知模型类型: ${config.type}`);
}

// ============ 保存结果 ============

async function saveResult(result, outputPath) {
  ensureDir(outputPath);

  if (result.type === "base64") {
    const buffer = Buffer.from(result.data, "base64");
    fs.writeFileSync(outputPath, buffer);
    console.log(
      `已保存: ${outputPath} (${(buffer.length / 1024).toFixed(1)} KB)`,
    );
  } else if (result.type === "url") {
    for (let i = 0; i < result.images.length; i++) {
      const img = result.images[i];
      const savePath =
        result.images.length === 1
          ? outputPath
          : `${outputPath.replace(/\.[^.]+$/, "")}_${i + 1}${path.extname(outputPath)}`;
      console.log(`下载图片 ${i + 1}/${result.images.length}...`);
      await downloadFile(img.url, savePath);
      console.log(`已保存: ${savePath}`);
    }
  }
}

// ============ 主入口 (带重试 + 自动降级) ============

async function main() {
  const args = parseArgs();
  const apiKey = getApiKey();

  const outputPath = path.isAbsolute(args.output)
    ? args.output
    : path.resolve(PROJECT_ROOT, args.output);

  console.log("");
  console.log("游戏图片资源生成");
  console.log("========================");
  console.log(`输出: ${outputPath}`);
  console.log(
    `Prompt: ${args.prompt.substring(0, 80)}${args.prompt.length > 80 ? "..." : ""}`,
  );
  console.log("");

  // 构建尝试顺序: 用户指定的模型优先，之后按 FALLBACK_ORDER 降级
  const tryOrder = [
    args.model,
    ...FALLBACK_ORDER.filter((m) => m !== args.model),
  ];

  for (const modelName of tryOrder) {
    console.log(`→ 尝试模型: ${modelName}`);

    for (let retry = 0; retry < MAX_RETRIES; retry++) {
      try {
        const result = await generateImage(
          apiKey,
          args.prompt,
          modelName,
          args.num,
        );
        await saveResult(result, outputPath);
        console.log("");
        console.log(`完成！使用模型: ${modelName}`);
        if (result.seed) console.log(`种子: ${result.seed}`);
        return;
      } catch (error) {
        console.error(
          `失败 (${retry + 1}/${MAX_RETRIES}): ${error.message.substring(0, 150)}`,
        );
        if (retry < MAX_RETRIES - 1) {
          await sleep(RETRY_DELAY_MS);
        }
      }
    }
    console.log(`模型 ${modelName} 不可用，尝试下一个...`);
  }

  console.error("");
  console.error("所有模型均失败，请稍后再试");
  process.exit(1);
}

main();
