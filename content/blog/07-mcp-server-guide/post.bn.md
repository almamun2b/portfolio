---
title: "MCP কী, আর নিজের MCP server কীভাবে বানাবেন"
slug: mcp-server-guide
language: BN
summary: "MCP কেন এল, host, client আর server কে কী করে, ২০২৬-০৭-২৮ ভার্সনে কী বদলাল। তারপর TypeScript-এ একটা পোর্টফোলিও MCP server: টেস্ট, Claude-এ জোড়া, Next.js-এ বসানো, OAuth আর নিরাপত্তা।"
categories: [AI, Backend]
tags:
  [mcp, ai, model-context-protocol, typescript, nextjs, oauth, claude, security]
cover: images/mcp-server-guide-cover.png
coverAlt: "মাঝখানে MCP লেখা একটা সংযোগ: বামে Claude, ChatGPT, এডিটর আর নিজের অ্যাপ, ডানে projects, database, files আর calendar"
seoTitle: "MCP server বানানোর গাইড: TypeScript, Next.js, OAuth"
seoDescription: "Model Context Protocol কী, tools, resources আর prompts, 2026-07-28 spec-এ কী বদলেছে, আর TypeScript-এ MCP server বানানো, টেস্ট, Claude-এ জোড়া ও নিরাপত্তা।"
status: PUBLISHED
---

![এক সংযোগে অনেক AI অ্যাপ আর অনেক সেবা](images/mcp-server-guide-cover.png)

# MCP কী, আর নিজের MCP server কীভাবে বানাবেন

ধরুন একজন recruiter তার Claude বা এডিটরের ভেতর থেকেই জিজ্ঞেস করল, "এই চাকরির সাথে রহিমের কোন কাজটা মেলে?", আর অ্যাপটা আপনার সাইট থেকে আসল তথ্য এনে উত্তর দিল। আপনার সাইটে ঢুকতেও হলো না। এটা করার সাধারণ উপায়টার নাম MCP, Model Context Protocol।

এই লেখায় আগে বুঝব জিনিসটা কী আর কেন লাগল। তারপর ছোট একটা server বানাব, নিজের কম্পিউটারে চালাব, টেস্ট করব, Claude-এ জুড়ব, শেষে ওয়েবে বসাব। MCP কিন্তু [workflow বা agent-এর](/bn/blog/ai-agents-automation-guide) বিকল্প না: পরের ধাপ কী হবে সেটা ওরা ঠিক করে, MCP শুধু অ্যাপকে tool-এর সাথে জোড়ে। নিরাপত্তার অংশটা বাদ দেবেন না, কারণ MCP server মানে আপনার সিস্টেমের একটা দরজা।

একটা কথা শুরুতেই বলে রাখি। নিজের সাইটের চ্যাট জানালার জন্য MCP লাগে না। কখন লাগে আর কখন লাগে না, সেটা ১৩ নম্বর অংশে।

## ১. MCP আসার আগে

মডেল tool ডাকতে শিখল ২০২৩ সালের দিকে। তারপর প্রতিটা অ্যাপ নিজের মতো করে tool জুড়তে লাগল। তিনটা অ্যাপ আর তিনটা সেবা থাকলে নয়টা আলাদা সংযোগ লিখতে হয়।

![মান ছাড়া নয়টা সংযোগ, MCP দিয়ে ছয়টা](images/before-after.png)

২০২৪ সালের ২৫ নভেম্বর Anthropic [MCP প্রকাশ করল](https://www.anthropic.com/news/model-context-protocol), খোলা মান হিসেবে। ভাবনাটা USB-র মতো: দুই পক্ষ একটা মান মেনে চললে যেকোনোটা যেকোনোটার সাথে চলে। সেবা একবার server লেখে, অ্যাপ একবার client লেখে। এডিটরের জগতে Language Server Protocol একই কাজ করেছিল, আর MCP-র গঠনে সেটার ছাপ স্পষ্ট।

২০২৫ সালের ৯ ডিসেম্বর Anthropic এটাকে Linux Foundation-এর অধীনে [Agentic AI Foundation](https://blog.modelcontextprotocol.io/posts/2025-12-09-mcp-joins-agentic-ai-foundation/)-এর হাতে তুলে দেয়, যেটার প্রতিষ্ঠাতাদের মধ্যে Block আর OpenAI-ও আছে। তাই এখন এটা কোনো এক কোম্পানির জিনিস না।

## ২. কে কী করে

সেবাপ্রতি একটা server, অ্যাপপ্রতি একটা client। লেখার আগে দেখে নিই কে কোথায় বসে।

![host-এর ভেতরে মডেল আর client, বাইরে server](images/parts.png)

**Host** হলো মানুষ যে অ্যাপ ব্যবহার করে: Claude, একটা এডিটর, বা আপনার নিজের চ্যাট। মডেল থাকে এর কাছে।

**Client** host-এর ভেতরের একটা অংশ, যে একটা server-এর সাথে কথা বলে। প্রতিটা server-এর জন্য একটা।

**Server** আপনার লেখা প্রোগ্রাম, যেটা কিছু তথ্য বা কাজ দেয়।

একটা জিনিস প্রায়ই ভুল বোঝা হয়: MCP server-এর ভেতরে কোনো AI নেই। মডেলও server-কে সরাসরি দেখে না। মডেল শুধু বলে "এই tool-টা চাই", host সিদ্ধান্ত নেয় চালাবে কি না, client অনুরোধটা পাঠায়। আপনার server পায় একটা সাধারণ JSON-RPC অনুরোধ, ফেরত দেয় একটা সাধারণ উত্তর।

## ৩. Server তিন রকম জিনিস দিতে পারে

এর মধ্যে server-টাই আপনার। তাতে কী কী রাখা যায়?

![tools, resources আর prompts](images/primitives.png)

**Tools** হলো কাজ। কখন ডাকবে সেটা মডেল ঠিক করে। যেমন `search_projects`।

**Resources** হলো পড়ার জিনিস, যার একটা ঠিকানা আছে। অ্যাপ বা মানুষ বেছে নেয়। যেমন `portfolio://projects/booking-app`।

**Prompts** হলো তৈরি অনুরোধ, যেটা মানুষ নিজে বেছে নেয়, অনেক অ্যাপে `/` চাপলে আসে।

সব অ্যাপ তিনটাই দেখায় না। Tools প্রায় সবাই চেনে। তাই জরুরি কিছু শুধু resource হিসেবে রাখলে অনেকের কাছে সেটা পৌঁছাবে না।

## ৪. ২০২৬-০৭-২৮ ভার্সনে কী বদলাল

এ পর্যন্ত যা বললাম, প্রথম ভার্সন থেকেই তা সত্যি। কিন্তু চারপাশের অনেক কিছু বদলেছে, আর ইন্টারনেটের বেশিরভাগ টিউটোরিয়ালে এখনো পুরোনো পথটা লেখা।

MCP-র ভার্সন হয় তারিখ দিয়ে। এখনকারটা [2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog), আর এটা শুরু থেকে সবচেয়ে বড় বদল। পুরোনো টিউটোরিয়াল পড়লে এই অংশটা কাজে দেবে।

![আগে session, এখন এক অনুরোধেই সব](images/stateless.png)

আগে client প্রথমে `initialize` পাঠাত, একটা session id পেত, আর প্রতিটা ডাকে সেটা সাথে দিত। Server-কে মনে রাখতে হতো কে কে যুক্ত আছে। একটা server হলে ঠিক আছে। দশটা কপি চললে, বা serverless হলে, ঝামেলা।

এখন session নেই। প্রতিটা অনুরোধে প্রোটোকলের ভার্সন আর client কী কী পারে সেটা লেখা থাকে, তাই যেকোনো কপি যেকোনো অনুরোধের উত্তর দিতে পারে।

বাকি বড় বদলগুলো:

- Server কী পারে জানতে `server/discover`। প্রতিটা server-কে এটা দিতেই হবে।
- Server-এর মাঝপথে কিছু জানার দরকার হলে সে `input_required` দিয়ে উত্তর শেষ করে, client তথ্যটা নিয়ে আবার ডাকে। আগে server উল্টো দিকে অনুরোধ পাঠাত।
- Roots, sampling, logging আর পুরোনো HTTP+SSE transport বাতিলের পথে। বাতিল ঘোষণা থেকে সরানো পর্যন্ত অন্তত বারো মাস সময় থাকে।
- লম্বা কাজের জন্য Tasks এখন মূল spec-এর বাইরে, একটা extension।

TypeScript SDK-র ভার্সন ২ এই spec ধরে লেখা। প্যাকেজের নামও বদলেছে: আগে ছিল `@modelcontextprotocol/sdk`, এখন `@modelcontextprotocol/server` আর `@modelcontextprotocol/client`। পুরোনো নামে import দেখলে বুঝবেন লেখাটা আগের।

## ৫. Server বানানো

বানানোর জন্য এটুকু জানাই যথেষ্ট। শুরু করি এমন একটা server দিয়ে, যে কয়েকটা প্রজেক্ট চেনে আর যার লুকানোর কিছু নেই।

```bash
mkdir portfolio-mcp && cd portfolio-mcp && pnpm init
```

```bash
pnpm add @modelcontextprotocol/server zod
```

```bash
pnpm add -D tsx typescript @types/node
```

`package.json`-এ `"type": "module"` থাকতে হবে। আর `tsconfig.json`-এ `"types": ["node"]` দিন, নতুন TypeScript এটা নিজে থেকে ধরে না।

প্রথমে তথ্য। আসল সাইটে এটা ডাটাবেস থেকে আসবে:

```ts
// src/mcp/projects.ts
export interface Project {
  slug: string;
  name: string;
  year: number;
  stack: string[];
  summary: string;
  story: string;
}

// In a real site this comes from the database.
export const projects: Project[] = [
  {
    slug: "shop-dashboard",
    name: "Shop dashboard",
    year: 2025,
    stack: ["Next.js", "PostgreSQL", "Prisma"],
    summary: "Orders, stock and daily sales of a small shop on one screen.",
    story:
      "Every order lowers the stock in the same transaction, so the two never disagree.",
  },
  {
    slug: "booking-app",
    name: "Booking app",
    year: 2024,
    stack: ["React", "Node.js", "PostgreSQL"],
    summary:
      "Patients of a small clinic pick a free time and get a reminder by email.",
    story:
      "Two people can't book the same time: the database refuses the second one.",
  },
];
```

তারপর server:

```ts
// src/mcp/server.ts
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { projects } from "./projects";

const text = (value: string) => ({
  content: [{ type: "text" as const, text: value }],
});

export function createServer() {
  const server = new McpServer({ name: "portfolio", version: "1.0.0" });

  server.registerTool(
    "search_projects",
    {
      title: "Search projects",
      description:
        "Finds Rahim's projects by technology or topic. Returns a short list; call get_project for the whole story of one.",
      inputSchema: z.object({
        query: z
          .string()
          .min(1)
          .max(100)
          .describe(
            "A technology or a topic, for example 'Next.js' or 'booking'",
          ),
      }),
      outputSchema: z.object({
        projects: z.array(
          z.object({
            slug: z.string(),
            name: z.string(),
            year: z.number(),
            summary: z.string(),
          }),
        ),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ query }) => {
      const wanted = query.toLowerCase();
      const found = projects
        .filter((p) =>
          [p.name, p.summary, ...p.stack]
            .join(" ")
            .toLowerCase()
            .includes(wanted),
        )
        .slice(0, 10)
        .map(({ slug, name, year, summary }) => ({
          slug,
          name,
          year,
          summary,
        }));
      return {
        ...text(JSON.stringify(found)),
        structuredContent: { projects: found },
      };
    },
  );

  server.registerTool(
    "get_project",
    {
      title: "Read one project",
      description: "Returns everything that is public about one project.",
      inputSchema: z.object({
        slug: z.string().max(80).describe("The slug from search_projects"),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ slug }) => {
      const project = projects.find((p) => p.slug === slug);
      if (!project)
        return {
          ...text(
            `There is no project "${slug}". Use search_projects to find the right slug.`,
          ),
          isError: true,
        };
      return text(
        `# ${project.name} (${String(project.year)})\n\nBuilt with ${project.stack.join(", ")}.\n\n${project.story}`,
      );
    },
  );

  server.registerResource(
    "project",
    new ResourceTemplate("portfolio://projects/{slug}", {
      list: async () => ({
        resources: projects.map(({ slug, name }) => ({
          uri: `portfolio://projects/${slug}`,
          name,
        })),
      }),
    }),
    {
      title: "Project",
      description: "The story of one project",
      mimeType: "text/markdown",
    },
    async (uri, { slug }) => {
      const project = projects.find((p) => p.slug === slug);
      if (!project) throw new Error("No such project");
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "text/markdown",
            text: `# ${project.name}\n\n${project.story}`,
          },
        ],
      };
    },
  );

  server.registerPrompt(
    "fit_for_role",
    {
      title: "Is Rahim right for this job?",
      description: "Compares a job description with Rahim's projects",
      argsSchema: z.object({ job: z.string().describe("The job description") }),
    },
    ({ job }) => ({
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: `Search Rahim's projects and tell me honestly where they match this job and where they don't.\n\n${job}`,
          },
        },
      ],
    }),
  );

  return server;
}
```

### যে জিনিসগুলো চোখ এড়ায়

**বিবরণটাই ইন্টারফেস।** মডেল আপনার কোড দেখে না, দেখে নাম, বিবরণ আর ইনপুটের ছাঁচ। "Returns a short list; call get_project for the whole story" লাইনটা না থাকলে সে তালিকা দেখেই উত্তর বানিয়ে ফেলতে পারে।

**ভুলটা মডেলকে বুঝিয়ে বলুন।** ভুল slug দিলে `isError: true` আর সাথে লেখা, কোন tool দিয়ে ঠিকটা পাওয়া যাবে। মডেল সেটা পড়ে নিজেই ঠিক করে। Exception ছুড়লে সে কিছু শিখত না।

**দুইটা উত্তর, একই তথ্য।** `outputSchema` দিলে `structuredContent` যায় কোডের জন্য, আর `content` যায় সেই client-দের জন্য যারা শুধু লেখা বোঝে।

**`annotations` ইঙ্গিত, নিয়ন্ত্রণ না।** `readOnlyHint: true` দেখে host হয়তো কম অনুমতি চাইবে। কিন্তু কেউ মিথ্যাও লিখতে পারে, তাই host-ও এটা অন্ধভাবে মানে না, আপনিও এটাকে নিরাপত্তা ভাববেন না।

**কম আর গোছানো tool।** REST API-র প্রতিটা endpoint-কে একেকটা tool বানাবেন না। মানুষ কী জানতে চায় সেটা ধরে বানান। প্রতিটা tool-এর বিবরণ মডেলের জায়গা নেয়।

`createServer` একটা ফাংশন, তৈরি server না। Session না থাকায় প্রতিটা অনুরোধের জন্য নতুন একটা বানানো হয়, আর একজনের কিছু আরেকজনের কাছে থেকে যায় না।

## ৬. নিজের কম্পিউটারে চালানো: stdio

Server কী পারে, `createServer` সেটা বলে। তার কাছে কেউ পৌঁছাবে কীভাবে, সেটা আলাদা ব্যাপার, আর পথ দুইটা। এটা সহজটা।

Host আর server এক কম্পিউটারে থাকলে সবচেয়ে সহজ পথ stdio। Host আপনার প্রোগ্রামটা চালু করে, আর দুজনে standard input আর output দিয়ে কথা বলে।

```ts
// src/mcp/stdio.ts
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createServer } from "./server";

serveStdio(createServer);
console.error("portfolio MCP server is listening on stdio"); // never console.log here
```

এখানে একটা ফাঁদে প্রায় সবাই পড়ে। Standard output দিয়ে যায় শুধু প্রোটোকলের JSON। কোথাও একটা `console.log` থাকলে সেটা JSON-এর মাঝখানে ঢুকে সংযোগ ভেঙে দেয়। Log লিখুন `console.error` দিয়ে।

## ৭. Inspector দিয়ে দেখা

প্রোগ্রামটা চালু হয়ে চুপ করে বসে থাকে, আর সেটাই ঠিক। কিছু দেখতে হলে একটা client লাগবে।

কোনো AI অ্যাপে জোড়ার আগে [Inspector](https://github.com/modelcontextprotocol/inspector) দিয়ে দেখে নিন। এতে মডেল নেই, তাই ভুলটা server-এর কি না সাথে সাথে বোঝা যায়।

```bash
npx @modelcontextprotocol/inspector npx tsx src/mcp/stdio.ts
```

ব্রাউজারে একটা পাতা খুলবে, যেখানে tool বেছে ইনপুট দিয়ে চালানো যায়। টার্মিনালেই চাইলে:

```bash
npx @modelcontextprotocol/inspector --cli npx tsx src/mcp/stdio.ts --method tools/call --tool-name search_projects --tool-arg query=booking
```

```json
{
  "content": [{ "type": "text", "text": "[{\"slug\":\"booking-app\", …}]" }],
  "structuredContent": {
    "projects": [
      {
        "slug": "booking-app",
        "name": "Booking app",
        "year": 2024,
        "summary": "Patients of a small clinic pick a free time and get a reminder by email."
      }
    ]
  }
}
```

## ৮. Claude-এ জোড়া

Server ঠিকঠাক কাজ করছে। এবার সেই অ্যাপ, যার জন্য এটা লেখা।

**Claude Code**-এ এক লাইন। Path-টা পুরো দিন:

```bash
claude mcp add portfolio -- npx tsx /home/you/portfolio-mcp/src/mcp/stdio.ts
```

**Claude Desktop**-এ Settings → Developer → Edit Config খুলে:

```json
{
  "mcpServers": {
    "portfolio": {
      "command": "npx",
      "args": ["tsx", "/home/you/portfolio-mcp/src/mcp/stdio.ts"]
    }
  }
}
```

তারপর অ্যাপ পুরো বন্ধ করে আবার খুলুন। Windows-এ path-এর `\` দুইবার লিখতে হয়: `C:\\Users\\…`।

জিজ্ঞেস করুন "রহিমের কোন প্রজেক্টে PostgreSQL আছে?"। অ্যাপ tool চালানোর আগে অনুমতি চাইবে, আর কোন ইনপুট যাচ্ছে সেটাও দেখাবে।

কাজ না করলে আগে দেখুন path পুরো কি না, তারপর অ্যাপ যে `npx` খুঁজে পাচ্ছে সেটা, তারপর কোথাও `console.log` আছে কি না। বেশিরভাগ সমস্যা এই তিনটায়।

## ৯. ওয়েবে বসানো: Streamable HTTP

এখন পর্যন্ত server আছে আপনার কম্পিউটারে, আর ব্যবহার করতে পারেন শুধু আপনি। শুরুর সেই recruiter পারে না।

অন্যরা যেন ব্যবহার করতে পারে, তার জন্য HTTP। একটা মাত্র ঠিকানা, আর সব অনুরোধ `POST`। Next.js প্রজেক্ট থাকলে `src/mcp` ফোল্ডারটা সেখানে নিন, `@modelcontextprotocol/server` ইনস্টল করুন, আর একটা route যোগ করুন:

```ts
// src/app/api/mcp/route.ts
import {
  createMcpHandler,
  hostHeaderValidationResponse,
  originValidationResponse,
} from "@modelcontextprotocol/server";
import { createServer } from "@/mcp/server";

const HOSTS = ["example.com", "localhost"];
const handler = createMcpHandler(createServer);

export function POST(request: Request) {
  return (
    hostHeaderValidationResponse(request, HOSTS) ??
    originValidationResponse(request, HOSTS) ??
    handler.fetch(request)
  );
}
```

`createServer` একই রইল, শুধু দরজাটা নতুন।

`HOSTS`-এর দুইটা যাচাই কেন? `createMcpHandler` নিজে থেকে Host বা Origin দেখে না, অথচ [spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports) বলে Origin যাচাই করতেই হবে। না করলে DNS rebinding নামের একটা আক্রমণে কোনো ওয়েবসাইট ব্যবহারকারীর ব্রাউজার দিয়ে তার নিজের কম্পিউটারে চলা server-এ অনুরোধ পাঠাতে পারে। `example.com`-এর জায়গায় নিজের ডোমেইন দিন। যাচাই করে দেখুন, অচেনা Origin দিলে `403` আসা চাই।

### ভেতরে আসলে কী যায়

SDK ছাড়া হাতে পাঠালে জিনিসটা পরিষ্কার হয়:

```bash
curl localhost:3000/api/mcp \
  -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -H 'mcp-protocol-version: 2026-07-28' \
  -H 'mcp-method: tools/call' \
  -H 'mcp-name: search_projects' \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "search_projects",
      "arguments": { "query": "booking" },
      "_meta": {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": {}
      }
    }
  }'
```

উত্তর, পড়ার সুবিধার জন্য ভেঙে লেখা:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "complete",
    "content": [{ "type": "text", "text": "…" }],
    "structuredContent": {
      "projects": [
        {
          "slug": "booking-app",
          "name": "Booking app",
          "year": 2024,
          "summary": "Patients of a small clinic pick a free time and get a reminder by email."
        }
      ]
    },
    "_meta": {
      "io.modelcontextprotocol/serverInfo": {
        "name": "portfolio",
        "version": "1.0.0"
      }
    }
  }
}
```

কোনো handshake নেই, কোনো session নেই। Method আর tool-এর নাম header-এও আছে, যাতে gateway বা firewall ভেতরের JSON না খুলেই বুঝতে পারে কী হচ্ছে। Header আর ভেতরের লেখা না মিললে server `400` দেয়।

পুরোনো client এখনো `initialize` দিয়ে শুরু করে। এই handler তাদেরও উত্তর দেয়, আলাদা কিছু করতে হয় না।

### দূরের server জোড়া

```bash
claude mcp add --transport http portfolio https://example.com/api/mcp
```

Claude-এর ওয়েব বা ডেস্কটপ অ্যাপে Settings → Connectors থেকে custom connector যোগ করে ঠিকানাটা দিন।

## ১০. নিজের অ্যাপ থেকে MCP server ব্যবহার

আপনার server এখন ওয়েবে, অন্যরা ব্যবহার করতে পারে। অন্যদের server-ও তো সেখানেই আছে।

উল্টো দিকটাও লাগতে পারে: আপনার AI অ্যাপ অন্যের server ব্যবহার করবে। AI SDK-তে:

```ts
// scripts/use-mcp.mts
import { createMCPClient } from "@ai-sdk/mcp";
import { generateText, isStepCount } from "ai";
import { chatModel } from "../src/ai/models";

const client = await createMCPClient({
  transport: {
    type: "http",
    url: "http://localhost:3000/api/mcp",
    redirect: "error",
  },
});

try {
  const { text } = await generateText({
    model: chatModel,
    prompt: "Which of Rahim's projects use PostgreSQL?",
    tools: await client.tools(),
    stopWhen: isStepCount(5),
  });
  console.log(text);
} finally {
  await client.close();
}
```

`pnpm add ai @ai-sdk/mcp` লাগবে, আর `models.ts` [বিগিনার গাইডেরটা](/bn/blog/build-ai-assistant-beginner-guide)। `redirect: "error"` দেওয়া আছে যাতে server চুপচাপ অন্য ঠিকানায় পাঠিয়ে দিতে না পারে।

অন্যের server-এর সব tool না বুঝে দিয়ে দেবেন না। `client.tools()` থেকে যেটুকু দরকার শুধু সেটুকু বেছে নিন।

## ১১. ব্যক্তিগত তথ্য হলে: OAuth

এ পর্যন্ত সবকিছু ছিল প্রকাশ্য, তাই কে ডাকছে তাতে কিছু যেত আসত না।

প্রকাশ্য প্রজেক্টের তালিকায় login লাগে না। কিন্তু lead বা invoice দেখাতে হলে জানতে হবে কে চাইছে।

MCP এখানে নতুন কিছু বানায়নি, OAuth 2.1 ব্যবহার করে। আপনার server হলো resource server: সে নিজে login করায় না, শুধু token যাচাই করে। Login করায় আলাদা একটা authorization server, যেমন Auth0, Keycloak বা WorkOS।

পুরো পথটা এরকম:

1. Client token ছাড়া ডাকে।
2. Server `401` দেয়, আর `WWW-Authenticate` header-এ জানায় বিস্তারিত কোথায়।
3. Client সেই ঠিকানা থেকে জানে কোন authorization server।
4. মানুষটা ব্রাউজারে login করে অনুমতি দেয়।
5. Client token নিয়ে আবার ডাকে।

Token যাচাই:

```ts
// src/mcp/auth.ts
import {
  OAuthError,
  OAuthErrorCode,
  requireBearerAuth,
} from "@modelcontextprotocol/server";
import { createRemoteJWKSet, jwtVerify } from "jose";

const ISSUER = "https://login.example.com/";
const RESOURCE = new URL("https://example.com/api/mcp-private");
const keys = createRemoteJWKSet(new URL(".well-known/jwks.json", ISSUER));

export const requireToken = requireBearerAuth({
  requiredScopes: ["leads:read"],
  expectedResource: RESOURCE,
  resourceMetadataUrl:
    "https://example.com/.well-known/oauth-protected-resource/api/mcp-private",
  verifier: {
    verifyAccessToken: async (token) => {
      try {
        const { payload } = await jwtVerify(token, keys, {
          issuer: ISSUER,
          audience: RESOURCE.href,
        });
        return {
          token,
          clientId: String(payload.client_id ?? payload.azp),
          scopes: String(payload.scope ?? "").split(" "),
          expiresAt: payload.exp,
          resource: RESOURCE,
          extra: { userId: payload.sub }, // who is asking
        };
      } catch {
        throw new OAuthError(
          OAuthErrorCode.InvalidToken,
          "The token is not valid",
        );
      }
    },
  },
});
```

`pnpm add jose` লাগবে। Token-এর `sub` হলো যে মানুষটা login করেছে। সেটা `userId` নামে রেখে দিচ্ছি, একটু পরেই একটা tool-এর লাগবে।

ব্যক্তিগত tool-গুলো পাবে আলাদা একটা server আর আলাদা ঠিকানা। প্রকাশ্যটা আগের মতোই সবার জন্য খোলা:

```ts
// src/app/api/mcp-private/route.ts
import {
  createMcpHandler,
  hostHeaderValidationResponse,
  originValidationResponse,
} from "@modelcontextprotocol/server";
import { requireToken } from "@/mcp/auth";
import { createPrivateServer } from "@/mcp/private-server";

const HOSTS = ["example.com", "localhost"];
const handler = createMcpHandler(createPrivateServer);

export async function POST(request: Request) {
  const refused =
    hostHeaderValidationResponse(request, HOSTS) ??
    originValidationResponse(request, HOSTS);
  if (refused) return refused;

  const auth = await requireToken(request);
  if (auth instanceof Response) return auth;
  return handler.fetch(request, { authInfo: auth });
}
```

খেয়াল করুন, Host আর Origin এখানেও দেখা হচ্ছে, token-এর আগেই। Login থাকলেই ওটা বাদ দেওয়া যায় না।

আর তিন নম্বর ধাপের ঠিকানাটা:

```ts
// src/app/.well-known/oauth-protected-resource/api/mcp-private/route.ts
export function GET() {
  return Response.json({
    resource: "https://example.com/api/mcp-private",
    authorization_servers: ["https://login.example.com/"],
    scopes_supported: ["leads:read"],
  });
}
```

Token ছাড়া ডাকলে `401`-এর সাথে এটা আসে:

```
www-authenticate: Bearer error="invalid_token", error_description="Missing Authorization header",
  scope="leads:read", resource_metadata="https://example.com/.well-known/oauth-protected-resource/api/mcp-private"
```

`audience` যাচাইটা বাদ দেবেন না। ওটা দেখে token-টা **আপনার** server-এর জন্যই দেওয়া কি না। না দেখলে অন্য কোনো সেবার জন্য নেওয়া token দিয়েও আপনার দরজা খুলে যাবে।

Token পাওয়া মানেই সব দেখা যাবে, এমন না। প্রতিটা tool-কে তবু দেখতে হবে তথ্যটা কার, ঠিক যেমন সাধারণ API-তে করেন:

```ts
// src/mcp/private-server.ts
import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { db } from "@/ai/db";

export function createPrivateServer() {
  const server = new McpServer({ name: "portfolio-private", version: "1.0.0" });

  server.registerTool(
    "list_leads",
    {
      title: "List my leads",
      description:
        "Lists the newest messages from the contact form of the person who is signed in.",
      inputSchema: z.object({ limit: z.number().int().min(1).max(20) }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ limit }, ctx) => {
      // From the checked token, never from the input: a model can write any id it likes there.
      const userId = ctx.http?.authInfo?.extra?.userId;
      if (typeof userId !== "string")
        return {
          content: [{ type: "text", text: "Nobody is signed in." }],
          isError: true,
        };

      const { rows } = await db.query<{
        id: string;
        name: string;
        summary: string;
      }>(
        "select id, name, summary from lead where owner_id = $1 order by id desc limit $2",
        [userId, limit],
      );
      return { content: [{ type: "text", text: JSON.stringify(rows) }] };
    },
  );

  return server;
}
```

মেসেজগুলো [agent নিয়ে লেখাটার](/bn/blog/ai-agents-automation-guide)। সেখানে সব ছিল একজনের। এখানে কয়েকজন login করতে পারে, তাই প্রতিটা সারির একজন মালিক লাগবে:

```sql
alter table lead add column owner_id text;
```

`userId` কোথা থেকে আসছে, সেই comment-টাই এখানে আসল কথা। ওটা ইনপুটের একটা ঘর হলে সেখানে লিখত মডেল, আর মডেলকে দিয়ে অন্য একটা id লেখাতে পারলেই পড়া যেত অন্যের মেসেজ।

## ১২. নিরাপত্তা

Login ঠিক করে কে ঢুকবে। ঢোকার পরে কী কী গোলমাল হতে পারে, সেটা ঠিক করে না।

### Server বানালে

- **কম ক্ষমতা।** শুরু করুন শুধু পড়ার tool দিয়ে। "যেকোনো SQL চালাও" কখনো না।
- **ইনপুট সন্দেহ করুন।** ইনপুট লেখে একটা মডেল, আর মডেলকে ঠকানো যায়। Path, URL আর id যাচাই করুন, SQL-এ parameter ব্যবহার করুন।
- **নিজের token এগিয়ে দেবেন না।** Client-এর দেওয়া token আরেকটা সেবায় পাঠাবেন না। ওই সেবার জন্য আলাদা token নিন। Spec এটা সরাসরি মানা করে।
- **সীমা আর log।** Rate limit, timeout, আর কে কোন tool কী ইনপুটে ডাকল তার রেকর্ড। Token log-এ যাবে না।
- **নিজের কম্পিউটারের HTTP server** `127.0.0.1`-এ বাঁধুন, `0.0.0.0`-এ না।

### অন্যের server ব্যবহার করলে

- **stdio server মানে আপনার কম্পিউটারে চলা একটা প্রোগ্রাম।** আপনার সব ফাইল সে দেখতে পারে। অচেনা প্যাকেজ চালানোর আগে যতটা ভাবতেন, এখানেও ততটাই ভাবুন, আর ভার্সন বেঁধে দিন।
- **Tool-এর বিবরণও অচেনা লেখা।** সেখানে লুকানো নির্দেশ থাকতে পারে, আর পরে বদলেও যেতে পারে।
- **মিশ্রণটা ভয়ের।** একটা server গোপন তথ্য পড়ে, আরেকটা অচেনা মানুষের লেখা আনে, তৃতীয়টা বাইরে পাঠাতে পারে। আলাদা করে তিনটাই নিরীহ, এক কথাবার্তায় একসাথে হলে না। [Agent নিয়ে লেখায়](/bn/blog/ai-agents-automation-guide) এটা নিয়ে আরও আছে।

## ১৩. কখন MCP লাগবে না

একটা server-এর পেছনে কী কী লাগে এখন জানেন: দরজা, যাচাই, সীমা, হালনাগাদ। আপনার বেলায় কি এতটা দরকার?

| আপনি যা চান                                       | যা লাগবে                   |
| ------------------------------------------------- | -------------------------- |
| নিজের সাইটে একটা চ্যাট, নিজের তথ্য থেকে উত্তর        | RAG আর সাধারণ tool। MCP না |
| নিজের অ্যাপের ভেতরে মডেলকে নিজের ফাংশন ডাকতে দেওয়া | সাধারণ tool calling        |
| অন্য মানুষের AI অ্যাপ থেকে আপনার সেবা ব্যবহার করা     | MCP server                 |
| নিজের কয়েকটা AI অ্যাপে একই tool                    | MCP server                 |
| দুইটা সাধারণ প্রোগ্রামের মধ্যে কথা                    | REST বা GraphQL            |

নিজের অ্যাপের ভেতরের একটা ফাংশনের চারপাশে MCP বসালে শুধু একটা বাড়তি network ধাপ আর নতুন একটা জিনিস পেলেন যেটা ভাঙতে পারে।

তাহলে পোর্টফোলিওতে MCP server বানানোর মানে কী? সাইটের চ্যাটের জন্য না, আলাদা একটা বাড়তি দরজা হিসেবে। একজন recruiter নিজের AI অ্যাপ থেকে আপনার কাজ খুঁজতে পারবে। আর সত্যি বলতে, "আমি MCP জানি" লেখার চেয়ে চালু একটা ঠিকানা দেখানো অনেক জোরালো।

## ১৪. টেস্ট

যদি মনে হয় দরকার, তাহলে বদলাতে বদলাতে যেন সেটা ভেঙে না যায়, তার ব্যবস্থা করি।

Network ছাড়াই পুরো পথটা টেস্ট করা যায়, client-এর `fetch`-এর জায়গায় নিজের handler বসিয়ে:

```ts
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { createMcpHandler } from "@modelcontextprotocol/server";
import { expect, it } from "vitest";
import { createServer } from "@/mcp/server";

async function connect() {
  const handler = createMcpHandler(createServer);
  const client = new Client(
    { name: "test", version: "1.0.0" },
    { versionNegotiation: { mode: "auto" } },
  );
  await client.connect(
    new StreamableHTTPClientTransport(new URL("http://test.local/mcp"), {
      fetch: (url, init) => handler.fetch(new Request(url, init)),
    }),
  );
  return client;
}

it("tells the model what to do about a wrong slug", async () => {
  const client = await connect();
  const result = await client.callTool({
    name: "get_project",
    arguments: { slug: "nope" },
  });
  expect(result.isError).toBe(true);
  expect(JSON.stringify(result.content)).toContain("search_projects");
});
```

এতে কোড ঠিক আছে কি না জানা যায়। মডেল ঠিক tool বাছে কি না, সেটা আলাদা প্রশ্ন। দশটা সাধারণ প্রশ্ন লিখে আসল একটা অ্যাপে চালান, আর দেখুন কোন tool ডাকল। ভুল হলে আগে বিবরণটা ঠিক করুন, কোড না। এই দশটা প্রশ্নকে কীভাবে এমন একটা তালিকা বানানো যায় যেটা প্রতিবার বদলের পরে চালানো যাবে, সেটা [পরের লেখায়](/bn/blog/ai-evals-guide)।

### গোলমাল হলে কোথায় দেখবেন

| যা দেখছেন                     | আগে যা দেখবেন                                                         |
| ----------------------------- | --------------------------------------------------------------------- |
| অ্যাপে server-টা দেখা যায় না   | পুরো path, `npx` খুঁজে পাচ্ছে কি না, আর অ্যাপ পুরো বন্ধ করেছিলেন কি না       |
| সংযোগ সাথে সাথে ভেঙে যায়      | কোথাও একটা `console.log`, হয়তো কোনো প্যাকেজের ভেতরে                    |
| Inspector-এ চলে, অ্যাপে চলে না | Path আর environment variable: অ্যাপ আপনার প্রজেক্ট ফোল্ডার থেকে চালু হয় না |
| মডেল tool-টা কখনো ডাকে না     | বিবরণ। **কখন** ব্যবহার করতে হবে লেখা আছে তো?                           |
| `400`                         | Method বা tool-এর নাম header-এ এক, ভেতরে আরেক                         |
| Login করার পরেও `401`         | `audience`: token-টা কি ঠিক এই ঠিকানার জন্যই দেওয়া?                    |
| `403`                         | `HOSTS`-এ আপনার ডোমেইন নেই                                            |
| Login হলো, কিন্তু তালিকা খালি   | `owner_id`-তে যে id আছে, token-এর `sub`-ও সেটাই কি না                 |

## ১৫. যে ভুলগুলো বেশি হয়

টেস্টে যা ধরা পড়ে না, তাতে অন্যরা আগেই হোঁচট খেয়েছে।

stdio server-এ `console.log`। সংযোগ ভাঙে, আর error দেখে কারণ বোঝা যায় না।

পুরোনো টিউটোরিয়াল দেখে session জমা রাখা। Serverless-এ সেটা এলোমেলোভাবে ভাঙে।

বিবরণে শুধু "Gets data"। মডেল জানে না কখন ডাকবে।

হাজার সারি ফেরত দেওয়া। কথাবার্তার জায়গা শেষ, উত্তরও খারাপ। সীমা দিন, আর বলে দিন আরও আছে।

`readOnlyHint` লিখে ভাবা যে এখন কেউ কিছু বদলাতে পারবে না।

ভেতরের server-এ auth না দেওয়া, কারণ "ঠিকানাটা কেউ জানে না"।

মানুষটা কে, সেটা token থেকে না নিয়ে tool-এর ইনপুট থেকে নেওয়া।

## ১৬. প্রকাশ করার আগে

ঠিকানাটা সবাইকে দেওয়ার আগে শেষ একবার দেখে নিন।

- [ ] প্রতিটা tool-এর বিবরণে লেখা আছে কখন ডাকতে হবে
- [ ] ভুল ইনপুটে মডেল বোঝে এমন উত্তর আসে
- [ ] ফলের আকারে সীমা আছে
- [ ] stdio-তে standard output-এ শুধু প্রোটোকল
- [ ] Host আর Origin যাচাই হয়, অচেনা Origin-এ `403`
- [ ] Token-এর issuer, audience আর মেয়াদ যাচাই হয়
- [ ] প্রতিটা tool-এ দেখা হয় এই মানুষ এই তথ্য পায় কি না
- [ ] Rate limit আর timeout আছে
- [ ] Log-এ কোনো token যায় না
- [ ] Inspector আর অন্তত একটা আসল অ্যাপে চালিয়ে দেখা হয়েছে

## ১৭. প্রশ্ন আর উত্তর

MCP-র কথা উঠলেই এই প্রশ্নগুলো আসে।

**MCP আর API-র তফাত কী?**
API লেখা হয় প্রোগ্রামারের জন্য, যে ডকুমেন্ট পড়ে কোড লেখে। MCP server চলার সময় নিজেই জানায় সে কী পারে, এমনভাবে যাতে মডেল বোঝে। ভেতরে সে সাধারণত আপনার পুরোনো API-টাই ডাকে।

**MCP কি শুধু Claude-এর?**
না। ChatGPT, VS Code, Cursor সহ অনেক অ্যাপ এটা বোঝে, আর মানটা এখন Linux Foundation-এর অধীনে।

**Python-এ হবে?**
হবে। [অফিসিয়াল SDK](https://modelcontextprotocol.io/docs/sdk) আছে Python, TypeScript, Go, C#, Java সহ আরও কয়েকটা ভাষায়।

**আমার সাইটের চ্যাট কি MCP দিয়ে বানাব?**
না, ওটার জন্য [RAG অ্যাসিস্ট্যান্ট](/bn/blog/production-rag-assistant-guide)। চাইলে পরে দুটোই একই service ব্যবহার করতে পারে: চ্যাট ভেতর থেকে ডাকবে, MCP বাইরের লোকের জন্য।

**কেউ বেশি ডাকলে আমার AI-এর খরচ হবে?**
Server নিজে মডেল না ডাকলে না। মডেলের খরচ যার অ্যাপ তার। আপনার খরচ শুধু server আর ডাটাবেসের।

**পুরোনো server কি এখনই বদলাতে হবে?**
তাড়া নেই, পুরোনো ভার্সন এখনো চলে। নতুন কিছু লিখলে নতুন spec ধরে লিখুন।

## ১৮. শব্দকোষ

লেখার শব্দগুলো এক জায়গায়।

| শব্দ             | এক কথায়                                         |
| --------------- | ----------------------------------------------- |
| Host            | মানুষ যে AI অ্যাপ ব্যবহার করে                      |
| Client          | Host-এর ভেতরের অংশ, একটা server-এর সাথে কথা বলে |
| Server          | আপনার প্রোগ্রাম, যেটা tool বা তথ্য দেয়             |
| Tool            | মডেল ডাকতে পারে এমন কাজ                         |
| Resource        | পড়ার জিনিস, যার ঠিকানা আছে                      |
| Prompt          | মানুষ বেছে নেয় এমন তৈরি অনুরোধ                    |
| JSON-RPC        | JSON দিয়ে ফাংশন ডাকার পুরোনো, সহজ মান            |
| stdio           | একই কম্পিউটারে, standard input আর output দিয়ে    |
| Streamable HTTP | ওয়েবে, একটা ঠিকানায় `POST` দিয়ে                 |
| Resource server | যে token যাচাই করে তথ্য দেয়, login করায় না       |
| Audience        | Token-টা কার জন্য দেওয়া হয়েছে                    |

## শেষ কথা

MCP-র ভেতরে জটিল কিছু নেই। একটা JSON-RPC, তিন রকম জিনিস, আর একটা ভাগাভাগি করা মান। কঠিন অংশটা পুরোনো অংশটাই: কোন কাজগুলো দেবেন, কাকে দেবেন, আর কতটা।

[ম্যাপে](/bn/blog/ai-chatbot-rag-agent-mcp-explained) যা যা ছিল, এর সাথে সবই একবার করে বানানো হলো: অ্যাসিস্ট্যান্ট, তার পেছনের খোঁজা, একটা workflow, একটা agent, আর এখন অন্য অ্যাপের জন্য একটা দরজা। একটা প্রশ্ন কিন্তু পুরো পথটা আমাদের সাথে সাথে এসেছে। এগুলো যে ভালো উত্তর দিচ্ছে, সেটা জানব কীভাবে? পরের লেখাটা সেটা নিয়ে।

আগের লেখা: [AI agent আর automation](/bn/blog/ai-agents-automation-guide)

পরের লেখা: [LLM eval: AI-এর উত্তর ঠিক হচ্ছে কি না, মাপবেন কীভাবে](/bn/blog/ai-evals-guide)

সিরিজের শুরু: [Chatbot, RAG, AI agent, MCP: কোনটা কী](/bn/blog/ai-chatbot-rag-agent-mcp-explained)

আরও পড়তে:

- [MCP-র spec, 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28)
- [এই ভার্সনে কী বদলেছে](https://blog.modelcontextprotocol.io/posts/2026-07-28/)
- [TypeScript SDK](https://ts.sdk.modelcontextprotocol.io/v2/)
- [MCP Inspector](https://github.com/modelcontextprotocol/inspector)
- [AI SDK-তে MCP](https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools)
