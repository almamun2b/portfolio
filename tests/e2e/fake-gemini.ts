/**
 * Stands in for the Gemini API in the browser tests: the real provider package
 * talks to it over HTTP, so everything but the model itself is the real thing.
 * What it answers depends on the question:
 *
 *   …break…    fails                 …slow…   sends one word at a time
 *   …salary…   offers the contact form        anything else: the best passage
 *
 *   tsx tests/e2e/fake-gemini.ts 4401
 */
import { createServer, type ServerResponse } from "node:http";
import { vectorOf } from "../assistant/vector-of";

interface GeminiRequest {
  systemInstruction?: { parts: { text: string }[] };
  contents?: { role: string; parts: { text?: string }[] }[];
  content?: { parts: { text: string }[] };
  requests?: { content: { parts: { text: string }[] } }[];
}

const port = Number(process.argv[2] ?? 4401);
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const words = (text: string) =>
  new Set(text.toLowerCase().match(/[\p{L}\p{M}\p{N}.]{3,}/gu) ?? []);

const chunk = (parts: object[], finishReason?: string) => ({
  candidates: [{ content: { role: "model", parts }, finishReason, index: 0 }],
  usageMetadata: {
    promptTokenCount: 1200,
    candidatesTokenCount: 40,
    totalTokenCount: 1240,
  },
  modelVersion: "fake-gemini",
});

/** The first sentence of the passage that shares most words with the question. */
function bestPassage(prompt: string, question: string): string {
  const asked = words(question);
  const passages = [
    ...prompt.matchAll(
      /<passage n="(\d+)"[^>]*title="([^"]*)">\n([\s\S]*?)\n<\/passage>/g,
    ),
  ].map(([, n = "", title = "", text = ""]) => ({
    n,
    text: text.split(/\n|(?<=\.)\s/)[0] ?? "",
    score: [...words(`${title} ${text}`)].filter((w) => asked.has(w)).length,
  }));
  const best = passages.sort((a, b) => b.score - a.score)[0];
  return best ? `${best.text} [${best.n}]` : "Nothing.";
}

function reply(request: GeminiRequest): object[] | null {
  const text =
    request.contents
      ?.at(-1)
      ?.parts.map((p) => p.text)
      .join("") ?? "";
  if (request.systemInstruction?.parts[0]?.text.includes("search queries")) {
    const question = text.split("Last message: ")[1] ?? "";
    // The follow-up of the tests: "it" is the project of the question before.
    return [{ text: `1. ${question} Team Hub\n2. ${question} Team Hub` }];
  }
  const question = /<question>\n([\s\S]*)\n<\/question>/.exec(text)?.[1] ?? "";
  if (question.includes("break")) return null;
  if (question.includes("salary"))
    return [
      { text: "This site doesn't mention a salary." },
      {
        functionCall: {
          name: "offer_contact",
          args: { subject: "Salary", message: "What salary do you expect?" },
        },
      },
    ];
  if (question.includes("slow"))
    return Array.from({ length: 60 }, (_, i) => ({
      text: `word${String(i)} `,
    }));
  return bestPassage(text, question)
    .split(/(?<= )/)
    .map((word) => ({ text: word }));
}

async function answer(
  url: string,
  request: GeminiRequest,
  response: ServerResponse,
) {
  const json = (status: number, body: object) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  };
  if (url.includes(":embedContent")) {
    json(200, {
      embedding: { values: vectorOf(request.content?.parts[0]?.text ?? "") },
    });
    return;
  }
  if (url.includes(":batchEmbedContents")) {
    json(200, {
      embeddings: (request.requests ?? []).map((r) => ({
        values: vectorOf(r.content.parts[0]?.text ?? ""),
      })),
    });
    return;
  }

  const parts = reply(request);
  if (!parts) {
    json(400, {
      error: {
        code: 400,
        message: "Broken on purpose.",
        status: "INVALID_ARGUMENT",
      },
    });
    return;
  }
  if (!url.includes(":streamGenerateContent")) {
    json(200, chunk(parts, "STOP"));
    return;
  }
  response.writeHead(200, { "Content-Type": "text/event-stream" });
  for (const part of parts) {
    if (response.destroyed) return;
    response.write(`data: ${JSON.stringify(chunk([part]))}\r\n\r\n`);
    await wait(parts.length === 60 ? 150 : 5);
  }
  response.end(`data: ${JSON.stringify(chunk([], "STOP"))}\r\n\r\n`);
}

createServer((request, response) => {
  if (request.method === "GET") {
    response.end("ok");
    return;
  }
  let body = "";
  request.on("data", (part: Buffer) => (body += part.toString()));
  request.on("end", () => {
    void answer(request.url ?? "", JSON.parse(body) as GeminiRequest, response);
  });
}).listen(port, "127.0.0.1", () => {
  console.log(`Fake Gemini: http://localhost:${String(port)}`);
});
