---
title: "Chatbot, RAG, AI agent, MCP: what each one is, and which one you need"
slug: ai-chatbot-rag-agent-mcp-explained
language: EN
summary: "Rule-based bots, LLMs, RAG, tools, AI agents, workflows, fine-tuning and MCP: what each one does, why it appeared, how each answers the same question, and how to pick."
categories: [AI, Backend]
tags: [ai, llm, rag, ai-agent, mcp, chatbot, backend]
cover: images/cover.png
coverAlt: "A metro map: a line runs from Rules to LLM, branches to RAG, Tools and Agent, and the MCP line crosses them all"
seoTitle: "Chatbot vs RAG vs AI agent vs MCP, explained simply"
seoDescription: "The difference between an LLM, RAG, tool calling, AI agents, workflows, fine-tuning and MCP, with one example throughout and a table to help you choose."
status: PUBLISHED
---

![The kinds of AI systems drawn as a metro map](images/cover.png)

# Chatbot, RAG, AI agent, MCP: what each one is, and which one you need

"Let's put an AI on the site" can mean five different things. One person pictures a bot with canned answers. Another wants something that reads the company's documents before it speaks. A third expects it to send the email by itself. The names don't help: chatbot, RAG, agent, automation, MCP.

They aren't competing products. Most of them stack on top of each other, and once you see which part sits where, the rest follows. You will also notice when somebody tries to sell you a bigger one than you need.

There is no code in this post. It covers where these ideas came from, what each one does, how each would answer the same question, and how to choose.

## 1. Sixty years in one page

![Timeline from ELIZA in 1966 to MCP in 2024](images/timeline.png)

In 1966 Joseph Weizenbaum at MIT wrote [ELIZA](https://en.wikipedia.org/wiki/ELIZA). Its best-known script played a therapist: you typed "I am sad", it asked how long you had been sad. There was no understanding inside, only rules that matched words and filled in templates. People confided in it anyway. We still make that mistake.

For the next fifty years a chatbot meant more rules. A.L.I.C.E., from 1995, had a great many of them. So does the "press 1 for billing" bot on your bank's website.

The turn came in 2017, when a group at Google published [Attention Is All You Need](https://arxiv.org/abs/1706.03762) and described a design called the Transformer. GPT, Claude and Gemini all descend from it. These are the large language models, or LLMs.

After that things moved quickly, and each step fixed a weakness of the one before:

- [RAG](https://arxiv.org/abs/2005.11401), 2020. Models get facts wrong from memory, so let them look things up first.
- [ReAct](https://arxiv.org/abs/2210.03629), October 2022. Models can only write, so let them alternate between thinking and acting.
- [ChatGPT](https://openai.com/index/chatgpt/), November 2022. Suddenly everybody had one.
- [MCP](https://www.anthropic.com/news/model-context-protocol), November 2024. Every app was being wired to every tool by hand, so the wiring got a standard.

Forget the dates if you like. The order is what matters: first machines learned to **write**, then to **look up**, then to **act**, then to **connect**.

## 2. Five words you need first

An **LLM** is a program that has read an enormous amount of text and learned what tends to come next. Give it a question and it predicts the next piece of an answer, then the next, until it is done. It doesn't open a database.

A **token** is one of those pieces. Short English words are one token, longer ones are several, and Bengali usually needs more tokens than English for the same sentence. It matters because you pay per token.

The **prompt** is everything you send: the rules, the facts, the conversation so far and the new question.

The **context window** is how much fits in one go. A model has no memory of its own. When a chat seems to remember what you said, that is because the whole conversation is sent again every time.

A **hallucination** is a confident mistake. The model's job is to produce text that fits, not text that is true. True things often fit, so it is often right. Ask about something it doesn't know, and a falsehood that fits comes out in exactly the same tone.

That last one explains the rest of this post. Nearly everything below exists to deal with it.

## 3. The kinds, one at a time

![RAG and tools attach to the LLM, and the agent is a loop around all of it](images/layers.png)

### Rule-based bots

Press this button, get that answer. There is no AI in it, which is its best quality: it never invents anything, costs nothing to run and replies at once.

If you get the same dozen questions over and over, this is enough. Often you don't need a bot at all, only a decent FAQ page.

### LLM chatbots

This is ChatGPT and its relatives. You can ask in any language and any wording. They are good at shortening, translating, drafting and explaining code.

They know nothing about you, though. Not your prices, not your projects, not what changed last week. Ask, and you get either "I don't know" or something made up.

### RAG

It stands for retrieval-augmented generation, and it is simpler than it sounds. Before the model writes, your code finds the relevant parts of your documents and puts them in the prompt. The instruction is: answer from this and nothing else.

Think of an open-book exam. Same student, but now the book is on the desk. If the book doesn't say, the student can tell you so, and can point to the page when it does.

When a fact changes you don't retrain anything. Edit the document and the next answer changes with it. If you want people to ask questions about your site, your help centre or your internal documents, this is almost always what you are looking for.

### Tool calling

A model can only produce text. Tools give it hands. You hand it a list, such as `searchCalendar`, `createTicket` and `getOrder`, and when it thinks one would help it writes "run `getOrder` with order number 1042".

People often get this next part wrong. **The model doesn't run anything. It asks.** Your code does the running, so your code can check permissions, apply limits, or refuse. The whole security story rests on that one fact.

### Workflows (automation)

A fixed series of steps, one or two of which use AI. A form comes in, a model decides whether it is a real enquiry or spam, a model drafts a reply if it is real, and you get a message.

Your code decides what follows what. The model only does its own step. That makes the result predictable, and when something goes wrong you can see where. Most of what businesses call "AI automation" is this, and should be.

### AI agents

With an agent nobody writes the steps down. You give it a goal and some tools. It takes a step, looks at the result, picks the next one, and carries on until it is finished. Anthropic's [post on the subject](https://www.anthropic.com/engineering/building-effective-agents) puts the difference well: in a workflow the path is written in code, while an agent directs its own.

Coding agents are the good example. You can't say in advance which file has the bug, so you can't write the steps in advance either.

There is a price. One request may mean ten model calls, it takes longer, and the same task may go two different ways on two days. Use an agent when the steps really can't be known beforehand.

### MCP

The Model Context Protocol isn't an AI at all. It is a standard for the plug, like USB. Build your tools once as an MCP server, and any app that speaks MCP can use them: Claude, ChatGPT, a code editor, your own bot.

Notice when you need it: when **somebody else's app** should use your tools. A bot on your own site calling your own functions doesn't need MCP. That is ordinary tool calling.

### Fine-tuning

Training a finished model a little further on your own examples. What it picks up is a manner: always this tone, always this format.

The classic beginner's mistake is using it to teach **facts**. Change a price and you have to train again, it can still get the number wrong, and it can't show you where it got it. Facts belong in RAG, manner in fine-tuning. Even for manner, write a careful prompt first. That usually settles it.

## 4. One question, five answers

Someone visits the site of a developer called Rahim and asks, "Is Rahim free in March?"

![How a rule-based bot, an LLM, RAG, a tool and an agent answer the same question](images/one-question.png)

The rule-based bot gives up, because no rule mentions March. Annoying, but honest.

The plain LLM says yes. It has no idea, but yes is what fits a question like that. It is the dangerous one of the five precisely because it looks the best.

RAG searches Rahim's notes, finds nothing about March, says so and offers a way to reach him. The model with a tool checks his calendar and gives the real date. The agent checks the date, writes an email to Rahim, and asks before sending it.

Which one is best? Wrong question. If Rahim's calendar isn't online, the RAG answer is the correct answer.

## 5. How to choose

![Go down the list and add only the parts that get a yes](images/choose.png)

Work your way down and add only what gets a "yes".

| What you want                                    | What you need                   | What you can skip      |
| ------------------------------------------------ | ------------------------------- | ---------------------- |
| Answers to ten fixed questions                   | An FAQ page                     | Any AI                 |
| Questions about your own work, on your portfolio | An LLM with your facts, or RAG  | Agents, fine-tuning    |
| Search across a 500-page help centre             | RAG                             | Agents                 |
| "Where is my order?"                             | RAG and one tool                | Fine-tuning            |
| Sorting new leads and drafting replies           | A workflow                      | An agent               |
| "Find this bug and fix it"                       | An agent                        | Fine-tuning            |
| Letting Claude or ChatGPT use my data            | An MCP server                   | Another chat widget    |
| Everything written in our brand's voice          | A good prompt and a few samples | Fine-tuning on day one |

Take the simplest one that does the job. Every step up adds cost, delay and places to go wrong. Run the simple version, see where it falls short, then add the next part. Hardly anyone does it the other way round and simplifies later.

## 6. So what is a portfolio assistant?

Say your site has a chat. Visitors ask what you have built, what you know and how to reach you, and it can open the contact form for them.

The accurate name is a **RAG-based AI assistant** with one tool. It isn't rule-based, since questions arrive in any wording. It isn't an agent, since the steps are fixed: search, then answer. It isn't an MCP server either, because your own site is using your own data.

With very little content you can even drop the search and send all your facts every time. When to do which is the subject of the next post, with working code.

## 7. Mistakes people make

**Adding AI for the sake of it.** First find out what visitors struggle with today. If a good search box solves it, build the search box.

**Starting with an agent.** The word gets stuck on everything now. If you can write the steps on a piece of paper, you don't need one.

**Treating the prompt as a lock.** Write "never reveal this" and the model will usually obey, but not always. If it mustn't be said, don't put it in the prompt. The attack is called prompt injection, and it is number one on [OWASP's list of LLM risks](https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/).

**Calling it good without measuring.** It is easy to try five questions and be pleased. Collect twenty that real people asked, and run them after every change.

**Leaving the spending open.** Anybody can send questions to a public chat all night long. Set a daily limit and a monthly budget before the first visitor arrives.

## 8. A sensible order to learn it

1. Call an LLM from code, and show the answer as it is being written.
2. Write clear rules, and get it to say "I don't know".
3. Put your own facts in the prompt, then learn embeddings and search. That is RAG.
4. Add one tool.
5. Limits, security and tests. Don't go public without them.
6. Workflows, and agents if you still need them.
7. MCP, when other apps should use your tools.

The next four posts follow this order. You don't need to know anything about AI beforehand, though being able to read JavaScript or TypeScript will help.

## 9. Questions and answers

**Is the assistant on my site the same thing as ChatGPT?**
The model inside may well be the same. The difference is that yours gets your facts, follows your rules and lives on your site.

**Does the model learn my data?**
Not with RAG. The facts travel with each question and that is the end of it. Whether the provider may use that text for its own purposes is a separate matter, so read the terms. Google's [pricing page](https://ai.google.dev/gemini-api/docs/pricing), for one, says content sent on the free tier of the Gemini API is used to improve its products, and content on the paid tier isn't (checked in December 2026).

**Does RAG stop it from being wrong?**
It makes it wrong far less often. If the search brings back the wrong passage, the answer will be wrong too, which is why you show sources and keep testing.

**Should I run a model myself?**
Think about it if your data can't leave your building. Otherwise running the servers usually costs more trouble and money than an API. Start with an API.

**Are agents and automation the same?**
Automation is the wider word: things happening without someone doing them. It can have no AI in it, a workflow with some AI, or an agent.

**Do I need maths for this?**
Not to use it. To build the models themselves, yes.

## 10. Glossary

| Word           | In one line                                                 |
| -------------- | ----------------------------------------------------------- |
| LLM            | A model that writes by predicting the next piece of text    |
| Token          | A piece of text, and the unit you pay for                   |
| Prompt         | Everything sent to the model                                |
| Context window | The most you can send at once                               |
| Hallucination  | Something made up and said with confidence                  |
| Embedding      | The meaning of a text as a list of numbers, used for search |
| RAG            | Look it up first, then answer                               |
| Tool           | A function the model may ask for and your code runs         |
| Workflow       | The steps are fixed in code                                 |
| Agent          | The model picks the steps, in a loop                        |
| MCP            | The standard plug between AI apps and tools                 |
| Fine-tuning    | Changing a model's manner with examples                     |
| Eval           | A test that measures how good the answers are               |

## Last words

An LLM writes. RAG lets it know things, tools let it do things, an agent lets it decide, and MCP connects it to other people's apps. Before you add any of them, ask whether you can manage without. For most small sites the answer comes before the third step.

Now for building one. The next post starts from nothing and ends with a visitor getting a real answer.

Next: [Build your own AI assistant from zero](/blog/build-ai-assistant-beginner-guide)

Further reading:

- [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents), on workflows and agents
- [Attention Is All You Need](https://arxiv.org/abs/1706.03762), the Transformer paper
- [The original RAG paper](https://arxiv.org/abs/2005.11401)
- [OWASP Top 10 for LLM applications 2026](https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/)
- [The official MCP site](https://modelcontextprotocol.io)
