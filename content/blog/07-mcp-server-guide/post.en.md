---
title: "What MCP is, and how to build your own MCP server"
slug: mcp-server-guide
language: EN
summary: "Why MCP exists, what hosts, clients and servers do, and what the 2026-07-28 version changed. Then a portfolio MCP server in TypeScript: testing, connecting Claude, Next.js, OAuth and security."
categories: [AI, Backend]
tags:
  [mcp, ai, model-context-protocol, typescript, nextjs, oauth, claude, security]
cover: images/mcp-server-guide-cover.png
coverAlt: "One connector labelled MCP in the middle: Claude, ChatGPT, an editor and your own app on the left, projects, a database, files and a calendar on the right"
seoTitle: "Build an MCP server: TypeScript, Next.js and OAuth"
seoDescription: "What the Model Context Protocol is, how tools, resources and prompts work, and how to build, test, connect and secure an MCP server in TypeScript."
status: PUBLISHED
---

![One connector between many AI apps and many services](images/mcp-server-guide-cover.png)

# What MCP is, and how to build your own MCP server

Imagine a recruiter who asks, inside Claude or their editor, "Which of Rahim's projects fits this job?", and the app fetches the real facts from your site and answers. They never even opened your site. The common way to make that possible is called MCP, the Model Context Protocol.

First we'll look at what it is and why it was needed. Then we'll build a small server, run it on your own machine, test it, connect it to Claude and finally put it on the web. MCP doesn't compete with [workflows and agents](/blog/ai-agents-automation-guide): those decide what happens next, while MCP only connects an app to the tools. Please don't skip the part about security, because an MCP server is a door into your system.

One thing up front: the chat window on your own website doesn't need MCP. Section 13 is about when you need it and when you don't.

## 1. Before MCP

Models learned to call tools around 2023. After that, each app connected tools in a way of its own. With three apps and three services you had nine integrations to write.

![Nine connections without a standard, six with MCP](images/before-after.png)

On 25 November 2024 Anthropic [published MCP](https://www.anthropic.com/news/model-context-protocol) as an open standard. The idea resembles USB: when both sides follow the same standard, anything works with anything. A service writes one server, an app writes one client. The Language Server Protocol had done the same for editors, and you can see its influence in the design.

On 9 December 2025 Anthropic handed it over to the [Agentic AI Foundation](https://blog.modelcontextprotocol.io/posts/2025-12-09-mcp-joins-agentic-ai-foundation/) under the Linux Foundation, whose founders also include Block and OpenAI. So it no longer belongs to a single company.

## 2. Who does what

One server per service, one client per app. Before we write one, let's see who sits where.

![The model and the clients live inside the host, the servers outside](images/parts.png)

The **host** is the app a person uses: Claude, an editor, or a chat of your own. The model is on this side.

A **client** is a part of the host that talks to one server. There is one client per server.

The **server** is the program you write. It offers some information or actions.

People often get one thing wrong: there is no AI in an MCP server. The model never sees the server directly either. It only says "I want this tool", the host decides whether to run it, and the client sends the request. What reaches your server is an ordinary JSON-RPC request, and what it returns is an ordinary response.

## 3. Three things a server can offer

The server is the part that's yours. So what can you put into it?

![Tools, resources and prompts](images/primitives.png)

**Tools** are actions, and the model decides when to call them. `search_projects` is one.

**Resources** are things to read that have an address. The app or the person picks them. For instance `portfolio://projects/booking-app`.

**Prompts** are ready-made requests that a person picks, in many apps by typing `/`.

Not every app shows all three. Nearly all of them know tools. So if you offer something important only as a resource, many people will never get to it.

## 4. What changed in version 2026-07-28

That much has been true since the first version. Much around it has changed, and most tutorials on the web show the old way.

MCP versions are dates. The current one is [2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/changelog), and it is the biggest change since the beginning. This section will help when you read older tutorials.

![Sessions before, one self-contained request now](images/stateless.png)

A client used to send `initialize` first, receive a session id, and include it in every call. The server had to remember who was connected. That's fine with one server, and a nuisance with ten copies or on a serverless platform.

Sessions are gone. Every request says which protocol version it uses and what the client can do, so any copy of the server can answer any request.

The other big changes:

- `server/discover` tells a client what the server can do. Every server must have it.
- When a server needs something in the middle of a call, it ends its response with `input_required`, and the client calls again with the information. Before, the server sent a request in the opposite direction.
- Roots, sampling, logging and the old HTTP+SSE transport are deprecated. There are at least twelve months between deprecation and removal.
- Tasks, for long jobs, have moved out of the core into an extension.

Version 2 of the TypeScript SDK was written for this spec. The packages have new names as well: `@modelcontextprotocol/sdk` became `@modelcontextprotocol/server` and `@modelcontextprotocol/client`. If you see the old name in an import, you are reading an older article.

## 5. Building the server

Enough background to build one. We start with a server that knows a few projects and has nothing to hide.

```bash
mkdir portfolio-mcp && cd portfolio-mcp && pnpm init
```

```bash
pnpm add @modelcontextprotocol/server zod
```

```bash
pnpm add -D tsx typescript @types/node
```

`package.json` needs `"type": "module"`. Put `"types": ["node"]` into `tsconfig.json`, because newer versions of TypeScript no longer pick that up by themselves.

First the data. On a real site it comes from the database:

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

Then the server:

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

### Things that are easy to miss

**The description is the interface.** The model doesn't see your code. It sees the name, the description and the shape of the input. Without "Returns a short list; call get_project for the whole story", it may take the list and make up the rest.

**Explain mistakes to the model.** A wrong slug returns `isError: true` and says which tool finds the right one. The model reads that and corrects itself. From an exception it would have learned nothing.

**Two answers with the same content.** With an `outputSchema`, `structuredContent` is there for code, and `content` for clients that only understand text.

**`annotations` are hints, not protection.** A host may ask for permission less often when it sees `readOnlyHint: true`. But anybody can write something untrue there, so hosts don't trust it blindly, and you shouldn't count it as security.

**A few well-made tools.** Don't turn each endpoint of your REST API into a tool. Start from what people want to know. Each description takes up some of the model's room.

`createServer` is a function, not a finished server. Without sessions, a new one is made for each request, so nothing of one person is left lying around for the next.

## 6. On your own machine: stdio

`createServer` describes what the server can do. How somebody reaches it is a separate matter, and there are two ways. This is the simple one.

If host and server run on the same computer, stdio is the easiest way. The host starts your program, and the two talk through standard input and output.

```ts
// src/mcp/stdio.ts
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createServer } from "./server";

serveStdio(createServer);
console.error("portfolio MCP server is listening on stdio"); // never console.log here
```

Almost everybody falls into the same trap here. Only the protocol's JSON may go to standard output. A single `console.log` lands in the middle of it and breaks the connection. Log with `console.error`.

## 7. A look with the Inspector

The program starts and then says nothing, which is correct. To see something you need a client.

Before you connect an AI app, look at your server with the [Inspector](https://github.com/modelcontextprotocol/inspector). No model is involved, so you see right away whether a mistake is the server's.

```bash
npx @modelcontextprotocol/inspector npx tsx src/mcp/stdio.ts
```

This opens a page in the browser where you can choose a tool, fill in the input and run it. To stay in the terminal:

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

## 8. Connecting it to Claude

The server does what it should. Now for the app it was written for.

In **Claude Code** it takes one line. Use the full path:

```bash
claude mcp add portfolio -- npx tsx /home/you/portfolio-mcp/src/mcp/stdio.ts
```

In **Claude Desktop**, open Settings → Developer → Edit Config:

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

Then quit the app completely and open it again. On Windows, write every `\` in the path twice: `C:\\Users\\…`.

Ask "Which of Rahim's projects use PostgreSQL?" Before it runs a tool, the app asks for permission and shows you the input.

If it doesn't work, check whether the path is complete, whether the app can find `npx`, and whether there's a `console.log` somewhere. It is nearly always one of those three.

## 9. On the web: Streamable HTTP

So far the server lives on your computer, and only you can use it. The recruiter from the beginning can't.

For other people to use it, you need HTTP. There is a single address, and every request is a `POST`. If you have a Next.js project, move the `src/mcp` folder into it, install `@modelcontextprotocol/server`, and add one route:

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

`createServer` stays the same. Only the door is new.

Why the two checks against `HOSTS`? `createMcpHandler` doesn't look at Host or Origin itself, while [the spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports) says that Origin must be validated. Otherwise an attack called DNS rebinding lets a website use a visitor's browser to send requests to a server running on that visitor's own computer. Put your own domain in place of `example.com`, and try it: an unknown Origin should get a `403`.

### What really goes over the wire

It becomes clear when you send a request by hand, without the SDK:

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

The answer, with line breaks added for reading:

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

There is no handshake and no session. The method and the tool name are also in the headers, so a gateway or firewall can tell what is going on without opening the JSON. If the headers and the body disagree, the server answers `400`.

Older clients still begin with `initialize`. This handler answers them too, and you don't have to do anything for it.

### Connecting a remote server

```bash
claude mcp add --transport http portfolio https://example.com/api/mcp
```

In Claude's web or desktop app, add a custom connector under Settings → Connectors and enter the address.

## 10. Using an MCP server from your own app

Your server is on the web now, and others can use it. Other people's servers are there as well.

You may need the other direction too, where your AI app uses somebody else's server. With the AI SDK:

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

This needs `pnpm add ai @ai-sdk/mcp`, and `models.ts` from [the beginner's guide](/blog/build-ai-assistant-beginner-guide). `redirect: "error"` keeps the server from quietly sending you to another address.

Don't pass on every tool of somebody else's server without looking. Pick only the ones you need from `client.tools()`.

## 11. Private data: OAuth

Everything up to here was public, so it didn't matter who called.

A list of public projects needs no login. For leads or invoices you have to know who is asking.

MCP invented nothing new here. It uses OAuth 2.1. Your server is a resource server: it doesn't log anybody in, it only checks tokens. Logging in is the job of a separate authorization server such as Auth0, Keycloak or WorkOS.

The whole route:

1. The client calls without a token.
2. The server answers `401` and says in the `WWW-Authenticate` header where to find out more.
3. At that address the client learns which authorization server to use.
4. The person logs in with the browser and gives permission.
5. The client calls again, with a token.

Checking the token:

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

This needs `pnpm add jose`. `sub` in the token is the person who logged in, and we keep it as `userId`, because a tool will need it in a moment.

Private tools get a server and an address of their own. The public one stays open to everybody:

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

Note that Host and Origin are still checked, before the token. A login doesn't replace that.

And the address from step three:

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

A call without a token now gets a `401` with this header:

```
www-authenticate: Bearer error="invalid_token", error_description="Missing Authorization header",
  scope="leads:read", resource_metadata="https://example.com/.well-known/oauth-protected-resource/api/mcp-private"
```

Don't leave out the check of `audience`. It makes sure the token was issued for **your** server. Without it, a token somebody obtained for another service opens your door as well.

Having a token doesn't mean being allowed to see everything. Each tool still has to ask whose data this is, just as you would in an ordinary API:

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

The messages are the ones from [the post on agents](/blog/ai-agents-automation-guide). There they all belonged to one person. Here several people can log in, so each row needs an owner:

```sql
alter table lead add column owner_id text;
```

The important line is the comment about where `userId` comes from. If it were a field of the input, the model would fill it in, and whoever talks the model into another id would read somebody else's messages.

## 12. Security

A login settles who may come in. It doesn't settle what can go wrong once they are inside.

### When you build a server

- **Little power.** Begin with tools that only read. Never offer one that "runs any SQL".
- **Distrust the input.** A model writes it, and models can be tricked. Validate paths, URLs and ids, and use parameters in SQL.
- **Don't pass tokens on.** Never forward the client's token to another service. Get a separate one for that service. The spec forbids passing them through.
- **Limits and logs.** Rate limits, timeouts, and a record of who called which tool with what. Tokens don't belong in the log.
- **An HTTP server on your own machine** should listen on `127.0.0.1`, not on `0.0.0.0`.

### When you use someone else's

- **A stdio server is a program running on your computer.** It can see all your files. Be as careful as with any unknown package, and pin the version.
- **Tool descriptions are text from strangers too.** They can contain hidden instructions, and they can change later.
- **The mixture is the danger.** One server reads private data, another brings in text from strangers, a third can send things out. Each is harmless alone, but not all three in the same conversation. There is more about this in [the post on agents](/blog/ai-agents-automation-guide).

## 13. When you don't need MCP

By now you know what a server costs: a door, checks, limits, updates. Is it worth that in your case?

| What you want                                               | What you need                   |
| ----------------------------------------------------------- | ------------------------------- |
| A chat on your own site that answers from your own content  | RAG and ordinary tools, not MCP |
| Letting a model call your own functions inside your own app | Ordinary tool calling           |
| Other people using your service from their AI apps          | An MCP server                   |
| The same tools in several AI apps of your own               | An MCP server                   |
| Two ordinary programs talking to each other                 | REST or GraphQL                 |

Wrap MCP around a function inside your own app and all you gain is an extra network hop and one more thing that can break.

So why build one for a portfolio? Not for the chat on the site, but as an additional door. A recruiter can search your work from their own AI app. And to be honest, a working address says more than the words "I know MCP" on a CV.

## 14. Tests

If you decided that you do need one, make sure it stays correct while you change it.

You can test the whole route without a network by putting your handler in place of the client's `fetch`:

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

This tells you that the code is right. Whether a model picks the right tool is another matter. Write down ten ordinary questions, ask them in a real app, and see which tool it calls. If it picks the wrong one, fix the description before you touch the code. [The next post](/blog/ai-evals-guide) turns that into a list you can run again after every change.

### When something is wrong

| What you see                                 | Look here first                                                                      |
| -------------------------------------------- | ------------------------------------------------------------------------------------ |
| The app doesn't show the server              | The full path, whether it finds `npx`, and whether you quit the app completely       |
| The connection breaks right away             | A `console.log` somewhere, perhaps inside a package                                  |
| It works in the Inspector but not in the app | The path and the environment variables: the app doesn't start in your project folder |
| The model never calls the tool               | The description. Does it say **when** to use it?                                     |
| `400`                                        | Headers and body disagree about the method or the tool name                          |
| `401` in spite of a login                    | `audience`: was the token issued for this very address?                              |
| `403`                                        | Your domain is missing from `HOSTS`                                                  |
| Somebody signs in and gets an empty list     | Whether `owner_id` holds the same id as `sub` in the token                           |

## 15. Common mistakes

What the tests don't show you, others have already run into.

`console.log` in a stdio server. The connection breaks, and the error doesn't tell you why.

Storing sessions because an old tutorial did. On serverless it fails at random.

A description that only says "Gets data". The model has no idea when to call it.

Returning a thousand rows. The conversation fills up and the answers get worse. Set a limit and say that there is more.

Writing `readOnlyHint` and believing that now nothing can be changed.

Leaving authentication out of an internal server because "nobody knows the address".

Taking the user's id from the input of a tool instead of from the token.

## 16. Before you publish

One last look before the address goes public.

- [ ] Each tool's description says when to call it
- [ ] Wrong input gets an answer that a model can understand
- [ ] The size of results is limited
- [ ] With stdio, only the protocol goes to standard output
- [ ] Host and Origin are checked, and an unknown Origin gets a `403`
- [ ] The token's issuer, audience and expiry are checked
- [ ] Each tool checks whether this person may see this data
- [ ] There are rate limits and timeouts
- [ ] No tokens end up in the logs
- [ ] You have tried it in the Inspector and in at least one real app

## 17. Questions and answers

Questions that come up whenever MCP does.

**What is the difference between MCP and an API?**
An API is made for a programmer who reads the documentation and writes code. An MCP server says at run time what it can do, in a form a model understands. Behind it there is usually the same API you already had.

**Is MCP only for Claude?**
No. ChatGPT, VS Code, Cursor and many other apps support it, and the standard is now under the Linux Foundation.

**Can I use Python?**
Yes. There are [official SDKs](https://modelcontextprotocol.io/docs/sdk) for Python, TypeScript, Go, C#, Java and several other languages.

**Should I build the chat on my site with MCP?**
No, build [a RAG assistant](/blog/production-rag-assistant-guide) for that. Both can share the same service later: the chat calls it from inside, and MCP is for people outside.

**If somebody calls it a lot, do I pay for the AI?**
Not unless your server calls a model itself. The model is paid for by whoever runs the app. You pay for your server and database.

**Do I have to update an old server right now?**
There's no hurry, since the older versions still work. For anything new, follow the new spec.

## 18. Glossary

The words from this post in one place.

| Word            | In one line                                                |
| --------------- | ---------------------------------------------------------- |
| Host            | The AI app a person uses                                   |
| Client          | The part of the host that talks to one server              |
| Server          | Your program, which offers tools or information            |
| Tool            | An action the model can call                               |
| Resource        | Something to read that has an address                      |
| Prompt          | A ready-made request that a person picks                   |
| JSON-RPC        | An old, simple standard for calling functions with JSON    |
| stdio           | On the same computer, through standard input and output    |
| Streamable HTTP | On the web, with `POST` to one address                     |
| Resource server | Checks tokens and returns data, but doesn't log anybody in |
| Audience        | Whom a token was issued for                                |

## Last words

There is nothing complicated inside MCP: JSON-RPC, three kinds of things, and a standard that everybody shares. The hard part is the old one. Which actions do you offer, to whom, and how far do they go?

With that, everything on [the map](/blog/ai-chatbot-rag-agent-mcp-explained) has been built once: the assistant, the search behind it, a workflow, an agent and now a door for other apps. One question has followed us through all of it. How do you know that any of this gives good answers? The next post is about that.

Previous: [AI agents and automation](/blog/ai-agents-automation-guide)

Next: [LLM evals: how to measure whether an AI's answers are right](/blog/ai-evals-guide)

Where the series begins: [Chatbot, RAG, AI agent, MCP: what each one is](/blog/ai-chatbot-rag-agent-mcp-explained)

Further reading:

- [The MCP specification, 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28)
- [What changed in this version](https://blog.modelcontextprotocol.io/posts/2026-07-28/)
- [The TypeScript SDK](https://ts.sdk.modelcontextprotocol.io/v2/)
- [MCP Inspector](https://github.com/modelcontextprotocol/inspector)
- [MCP in the AI SDK](https://ai-sdk.dev/docs/ai-sdk-core/mcp-tools)
