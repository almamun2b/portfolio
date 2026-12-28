import { randomUUID } from "node:crypto";

// What the stand-in for the models says, and how each company would send it.

export interface Asked {
  system: string;
  /** The last thing the user said. */
  text: string;
}

export type Piece = { text: string } | { tool: string; input: object };

const words = (text: string) =>
  new Set(text.toLowerCase().match(/[\p{L}\p{M}\p{N}.]{3,}/gu) ?? []);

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

/** Null when it fails on purpose. */
export function reply({ system, text }: Asked): Piece[] | null {
  if (system.includes("search queries")) {
    const question = text.split("Last message: ")[1] ?? "";
    // The follow-up of the tests: "it" is the project of the question before.
    return [{ text: `1. ${question} Team Hub\n2. ${question} Team Hub` }];
  }
  const question =
    /<question>\n([\s\S]*)\n<\/question>/.exec(text)?.[1] ?? text;
  if (question.includes("break")) return null;
  if (question.includes("Say hello"))
    return [{ text: "Hello " }, { text: "there!" }];
  if (question.includes("salary"))
    return [
      { text: "This site doesn't mention a salary." },
      {
        tool: "offer_contact",
        input: { subject: "Salary", message: "What salary do you expect?" },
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

const USAGE = { in: 1200, out: 40 };

export const gemini = (pieces: Piece[], finishReason?: string) => ({
  candidates: [
    {
      content: {
        role: "model",
        parts: pieces.map((piece) =>
          "text" in piece
            ? piece
            : { functionCall: { name: piece.tool, args: piece.input } },
        ),
      },
      finishReason,
      index: 0,
    },
  ],
  usageMetadata: {
    promptTokenCount: USAGE.in,
    candidatesTokenCount: USAGE.out,
    totalTokenCount: USAGE.in + USAGE.out,
  },
  modelVersion: "fake-gemini",
});

type Event = object | string;
interface Format {
  begin: Event[];
  piece: (piece: Piece, index: number) => Event[];
  end: Event[];
}

/** Groq and OpenRouter: OpenAI's older "chat completions". */
function chatCompletions(model: string): Format {
  const chunk = (delta: object, more: object = {}) => ({
    id: "chat",
    object: "chat.completion.chunk",
    created: 1,
    model,
    choices: [{ index: 0, delta, finish_reason: null, ...more }],
  });
  return {
    begin: [chunk({ role: "assistant", content: "" })],
    piece: (piece) =>
      "text" in piece
        ? [chunk({ content: piece.text })]
        : [
            chunk({
              tool_calls: [
                {
                  index: 0,
                  id: randomUUID(),
                  type: "function",
                  function: {
                    name: piece.tool,
                    arguments: JSON.stringify(piece.input),
                  },
                },
              ],
            }),
          ],
    end: [
      {
        ...chunk({}, { finish_reason: "stop" }),
        usage: {
          prompt_tokens: USAGE.in,
          completion_tokens: USAGE.out,
          total_tokens: USAGE.in + USAGE.out,
        },
      },
      "[DONE]",
    ],
  };
}

function openaiResponses(model: string): Format {
  const message = { type: "message", id: "msg" };
  const response = { id: "resp", created_at: 1, model };
  return {
    begin: [
      { type: "response.created", response },
      { type: "response.output_item.added", output_index: 0, item: message },
    ],
    piece: (piece, index) => {
      if ("text" in piece)
        return [
          {
            type: "response.output_text.delta",
            item_id: "msg",
            output_index: 0,
            content_index: 0,
            delta: piece.text,
          },
        ];
      const call = {
        type: "function_call",
        id: "fc",
        call_id: "call",
        name: piece.tool,
        arguments: JSON.stringify(piece.input),
        status: "completed",
      };
      return [
        {
          type: "response.output_item.added",
          output_index: index,
          item: { ...call, arguments: "" },
        },
        {
          type: "response.output_item.done",
          output_index: index,
          item: call,
        },
      ];
    },
    end: [
      { type: "response.output_item.done", output_index: 0, item: message },
      {
        type: "response.completed",
        response: {
          ...response,
          usage: { input_tokens: USAGE.in, output_tokens: USAGE.out },
        },
      },
    ],
  };
}

function anthropicMessages(model: string): Format {
  const block = (index: number, start: object, delta: object) => [
    { type: "content_block_start", index, content_block: start },
    { type: "content_block_delta", index, delta },
    { type: "content_block_stop", index },
  ];
  return {
    begin: [
      {
        type: "message_start",
        message: {
          id: "msg",
          type: "message",
          role: "assistant",
          model,
          content: [],
          stop_reason: null,
          stop_sequence: null,
          usage: { input_tokens: USAGE.in, output_tokens: 0 },
        },
      },
    ],
    piece: (piece, index) =>
      "text" in piece
        ? block(
            index,
            { type: "text", text: "" },
            { type: "text_delta", text: piece.text },
          )
        : block(
            index,
            { type: "tool_use", id: "toolu", name: piece.tool, input: {} },
            {
              type: "input_json_delta",
              partial_json: JSON.stringify(piece.input),
            },
          ),
    end: [
      {
        type: "message_delta",
        delta: { stop_reason: "end_turn", stop_sequence: null },
        usage: { output_tokens: USAGE.out },
      },
      { type: "message_stop" },
    ],
  };
}

export const FORMATS: Record<string, (model: string) => Format> = {
  openai: openaiResponses,
  anthropic: anthropicMessages,
  deepseek: chatCompletions,
  alibaba: chatCompletions,
  groq: chatCompletions,
  openrouter: chatCompletions,
};

/** GET /models, as each company answers it. */
export const LISTS: Record<string, object> = {
  openai: {
    data: [
      { id: "gpt-6.2-sol" },
      { id: "gpt-fake-new" },
      { id: "gpt-image-9" },
    ],
  },
  anthropic: {
    data: [{ id: "claude-fake-new", display_name: "Claude Fake New" }],
  },
  google: {
    models: [
      {
        name: "models/gemini-fake-new",
        displayName: "Gemini Fake New",
        supportedGenerationMethods: ["generateContent"],
      },
      {
        name: "models/gemini-embedding-2",
        supportedGenerationMethods: ["embedContent"],
      },
    ],
  },
  deepseek: { data: [{ id: "deepseek-fake-new" }] },
  alibaba: { data: [{ id: "qwen-fake-new" }, { id: "wan9-video" }] },
  groq: { data: [{ id: "fake/new" }, { id: "whisper-large-v3" }] },
  openrouter: {
    data: [
      { id: "maker/fake-new:free", price: "0", tools: ["tools"] },
      { id: "maker/fake-paid", price: "0.000001", tools: ["tools"] },
      { id: "maker/no-tools", price: "0", tools: [] },
    ].map(({ id, price, tools }) => ({
      id,
      name: id,
      pricing: { prompt: price, completion: price },
      architecture: { output_modalities: ["text"] },
      supported_parameters: tools,
    })),
  },
};
