/**
 * Stands in for the companies whose models the assistant can use: the real
 * provider packages talk to it over HTTP (AI_BASE_URL), so everything but the
 * model itself is the real thing. Each company has a folder: /google/…,
 * /openai/…. What it answers depends on the question:
 *
 *   …break…    fails                 …slow…   sends one word at a time
 *   …salary…   offers the contact form        anything else: the best passage
 *
 * A key with "wrong" in it is refused, and a model with "plain" in its name
 * takes neither tools nor a level of reasoning.
 *
 *   tsx tests/e2e/fake-models.ts 4401
 */
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import { pathToFileURL } from "node:url";
import { vectorOf } from "../assistant/vector-of";
import { FORMATS, gemini, LISTS, reply, type Asked } from "./fake-replies";

interface Embed {
  content: { parts: { text: string }[] };
}
type Text = string | { text?: string }[] | undefined;
interface Body extends Partial<Embed> {
  // Google
  systemInstruction?: { parts: { text: string }[] };
  contents?: { parts: { text?: string }[] }[];
  requests?: Embed[];
  // The others
  model?: string;
  system?: Text;
  messages?: { role: string; content: Text }[];
  input?: { role?: string; content: Text }[];
  tools?: unknown[];
}

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const plain = (text: Text) =>
  typeof text === "string"
    ? text
    : (text ?? []).map((part) => part.text ?? "").join("");

function asked(body: Body): Asked {
  if (body.contents)
    return {
      system: plain(body.systemInstruction?.parts),
      text: plain(body.contents.at(-1)?.parts),
    };
  const messages = body.messages ?? body.input ?? [];
  const first = messages[0];
  return {
    system: plain(
      body.system ?? (first?.role === "user" ? "" : first?.content),
    ),
    text: plain(messages.at(-1)?.content),
  };
}

const keyOf = ({ headers }: IncomingMessage) =>
  [
    headers.authorization,
    headers["x-api-key"],
    headers["x-goog-api-key"],
  ].join();

async function answer(
  company: string,
  path: string,
  body: Body,
  response: ServerResponse,
) {
  const json = (status: number, content: object) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(content));
  };
  const refuse = (message: string) => {
    json(400, { error: { code: 400, message, status: "INVALID_ARGUMENT" } });
  };
  if (path.includes(":embedContent")) {
    json(200, { embedding: { values: vectorOf(plain(body.content?.parts)) } });
    return;
  }
  if (path.includes(":batchEmbedContents")) {
    json(200, {
      embeddings: (body.requests ?? []).map((r) => ({
        values: vectorOf(plain(r.content.parts)),
      })),
    });
    return;
  }

  const model = body.model ?? path;
  if (
    model.includes("plain") &&
    (body.tools?.length || /reasoning|thinking/i.test(JSON.stringify(body)))
  ) {
    refuse("This model takes no tools and no reasoning.");
    return;
  }
  const pieces = reply(asked(body));
  if (!pieces) {
    refuse("Broken on purpose.");
    return;
  }
  if (path.includes(":generateContent")) {
    json(200, gemini(pieces, "STOP"));
    return;
  }

  response.writeHead(200, { "Content-Type": "text/event-stream" });
  const send = (event: object | string) => {
    const type =
      typeof event === "object" && "type" in event
        ? `event: ${String(event.type)}\n`
        : "";
    const data = typeof event === "string" ? event : JSON.stringify(event);
    response.write(`${type}data: ${data}\n\n`);
  };
  const format = FORMATS[company]?.(model) ?? {
    begin: [],
    piece: (piece) => [gemini([piece])],
    end: [gemini([], "STOP")],
  };
  format.begin.forEach(send);
  for (const [i, piece] of pieces.entries()) {
    if (response.destroyed) return;
    format.piece(piece, i).forEach(send);
    await wait(pieces.length === 60 ? 150 : 5);
  }
  format.end.forEach(send);
  response.end();
}

export function startFakeModels(port: number): Server {
  return createServer((request, response) => {
    const [, company = "", ...rest] = (request.url ?? "").split("/");
    const path = rest.join("/");
    if (!company) {
      response.end("ok");
      return;
    }
    if (keyOf(request).includes("wrong")) {
      response.writeHead(401, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: { message: "Invalid API key." } }));
      return;
    }
    if (request.method === "GET") {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify(LISTS[company]));
      return;
    }
    // The free quota of the day is used up, for the index only.
    if (path.includes("mbedContent") && keyOf(request).includes("no-quota")) {
      response.writeHead(429, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          error: {
            code: 429,
            message: "You exceeded your current quota.",
            details: [
              {
                violations: [
                  {
                    quotaId:
                      "EmbedContentRequestsPerDayPerUserPerProjectPerModel-FreeTier",
                  },
                ],
              },
            ],
          },
        }),
      );
      return;
    }
    let body = "";
    request.on("data", (part: Buffer) => (body += part.toString()));
    request.on("end", () => {
      void answer(company, path, JSON.parse(body) as Body, response);
    });
  }).listen(port, "127.0.0.1");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  startFakeModels(Number(process.argv[2] ?? 4401));
