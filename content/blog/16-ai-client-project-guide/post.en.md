---
title: "A client's AI project, from the first call to the handover"
slug: ai-client-project-guide
language: EN
summary: 'How "we want something with AI" becomes a project with a price and an end: the questions for the first call, looking at the client''s messages, a small demo, the monthly cost in three versions, scope, data agreement, keys, rollout in steps, handover and upkeep. With a complete proposal for a made-up shop.'
categories: [AI, Backend]
tags:
  [
    ai,
    freelancing,
    clients,
    proposal,
    project-management,
    pricing,
    gdpr,
    evals,
    rollout,
    typescript,
  ]
cover: images/ai-client-project-guide-cover.png
coverAlt: "A tangled line that slowly straightens out and ends in an orange key"
seoTitle: "A client's AI project, from first call to handover"
seoDescription: "How to run an AI project for a client: first-call questions, demo, monthly cost, scope and price, data agreement, rollout, handover, and a complete sample proposal."
status: PUBLISHED
---

![A tangled line that straightens out and ends in a key](images/ai-client-project-guide-cover.png)

# A client's AI project, from the first call to the handover

"We'd like something with AI. What would that cost?"

There is no honest answer to that yet, and most projects that go wrong go wrong right here, because somebody gives one anyway. This post is about the way from that sentence to a system that runs in the client's name, with a price both sides understood and a day on which you were finished.

The other posts of this series build things. This one is about everything around the building. There is only a little code in it: one script that estimates the monthly bill, and one that prepares messages so that you can read them. The example is a made-up clothing shop. It has three people who answer customers on WhatsApp, and at the end of the post it gets a complete proposal you can copy.

I'm a developer, not a lawyer. Where contracts and data are concerned I tell you what to ask about, and somebody who knows the law of your country should read what you sign.

## 1. What is different from an ordinary project

If a client orders a booking page, you can write down when it is done. The button books the appointment, or it doesn't.

With AI, three things change.

**It is never right every time.** An assistant that answers 90 of 100 questions well may be a very good one. A client who expected 100 sees ten mistakes. So "done" has to be a number, and the number has to be agreed on before you build.

**You can't know in advance how good it gets.** That depends on the client's texts, on the questions people really ask, and on the model. After two days with real messages you know far more than after five meetings.

**It costs money every month, and it ages.** Models are switched off, prices change, the shop changes its return policy. A website can be left alone for a year. This can't.

The rest of the post follows from these three. We look before we promise, we agree on numbers, and we plan for the time after.

## 2. The first call

You want to find out one thing in this call: which work should become less, and whose. The word AI doesn't have to come up. These questions get you there, roughly in this order:

1. What happened that made you write to me now?
2. Who does this work today? Can I talk to that person?
3. How often does it happen, in a day or in a week?
4. How long does one take?
5. What does a good answer look like? What would be a bad mistake?
6. Which programs are involved, and who has the logins?
7. What have you tried already?
8. If this works, how will you notice in three months?
9. Who decides, and what budget do you have in mind?

The second one is the most useful. The owner tells you how the work should be done. The person who does it knows about the notebook next to the keyboard.

The fifth decides how careful you have to be. If a wrong answer means that somebody writes again, you can start soon. If it means a wrong dose or a wrong contract, a person has to look at every answer, and the project is a different one.

Ask for the budget, even if it feels awkward. Someone with 500 dollars and someone with 20,000 need different advice, and both deserve it on the first day.

And listen for what I'd call the television sentence: "I saw that AI can do all of that now." Don't argue. Say that you'd like to look at fifty real messages together, and then you'll both know.

At the end, write a short email with what you understood: the problem, the numbers they gave you, what is still open, the next step. If something in it is wrong, you find out for the price of one email.

## 3. Does it need AI at all?

You can earn trust here that no demo will give you. For every kind of work the client describes, go through this from the top, and stop at the first yes:

| Question                                                        | Then                                                                               |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Would the work disappear if something were clearer or earlier?  | A sentence on the page, an email, a link                                           |
| Is it always the same steps, with clear rules?                  | Ordinary automation, [n8n for example](/blog/n8n-ai-automation-guide)              |
| Is there a finished product that does it?                       | Set that up. It is less work for you and cheaper for them                          |
| Must somebody understand free text, a picture or speech?        | AI, with code around it                                                            |
| Must something decide its own next step, differently each time? | [An agent](/blog/ai-agents-automation-guide), after everything above was ruled out |

Take our shop. The owner wants a chatbot. The most frequent message is "where is my order?", and the reason is simple: the shop sends no message when a parcel leaves. A template with the tracking link makes most of these questions disappear, without any AI, and in two days.

Will that cost you a project? Now and then a smaller one, yes. In return you get a client who believes you the next time you say that something does need AI. Which kind of AI fits which task is in [the first post on this](/blog/ai-chatbot-rag-agent-mcp-explained).

## 4. How the work is done today

Before you build a replacement for something, watch it. Half a day beside the person who answers, or a shared screen for two hours. Don't help, don't suggest, just write down:

- What comes in, and where?
- What do they open to answer it? In which order?
- What do they know that isn't written anywhere?
- When do they ask a colleague?
- What do they do when they are wrong?

The third question gives you the real work. "If somebody writes from the islands, delivery takes four days longer." It isn't on the website. Nobody would have told you, because to them it is obvious. An assistant without that sentence will be wrong, politely, every time.

Take the time as well, with a clock and not from memory. People are bad at guessing how long their own work takes, in both directions. In our shop it is 1,500 conversations a month and five minutes each, so 125 hours. This number comes back in the proposal, and in three months it is what you'll be measured against.

## 5. Looking at the client's data

Now read what customers really write. Two hundred messages are enough to see what is going on, if they are picked at random. Never take the last two hundred, they are all from the week with the strike. And never let the client choose them, because people choose the interesting ones.

They contain names, numbers and addresses, so this is personal data from the first line on. Three rules before you ask for the file: you have a written agreement on what you may do with it (section 9), it comes through a shared folder with access for you alone and not by email, and you take out what you don't need.

This much a program can do:

```ts
// src/client/mask.ts
/** Takes out what can be recognised by its form. Names and addresses stay: a person has to look. */
export const mask = (text: string) =>
  text
    .replace(/https?:\/\/\S+/gi, "[link]")
    .replace(/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu, "[email]")
    // Seven digits or more, in any script, also with spaces, dashes and brackets between them.
    .replace(/\+?\p{Nd}(?:[\s().-]{0,2}\p{Nd}){6,}/gu, "[number]");

/** A fair sample: every line has the same chance. */
export function sample<T>(all: T[], count: number) {
  const pool = [...all];
  const taken: T[] = [];
  while (taken.length < count && pool.length)
    taken.push(...pool.splice(Math.floor(Math.random() * pool.length), 1));
  return taken;
}
```

It finds what can be recognised by its form. "Rahim from the blue house behind the school" goes straight through it. So the result is less risky, not anonymous, and it stays on your computer. Don't paste it into a chat window to have it sorted.

The second script picks the messages and makes a table out of them:

```ts
// scripts/sample-messages.mts
import { readFileSync } from "node:fs";
import { mask, sample } from "../src/client/mask";

const [file, count = "200"] = process.argv.slice(2);
if (!file) throw new Error("Which file? One message per line.");

const lines = readFileSync(file, "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter(Boolean);

const cell = (text: string) => `"${text.replaceAll('"', '""')}"`;
console.log("message,what it is about,could code answer it,what the shop said");
for (const line of sample(lines, Number(count)))
  // A cell that begins with = + - or @ would run as a formula in a spreadsheet.
  console.log(`${cell(mask(line).replace(/^(?=[=+@-])/, "'"))},,,`);
```

```bash
pnpm tsx scripts/sample-messages.mts messages.txt 200 > sample.csv
```

Then you sit down with the person who answers and fill the three empty columns together. It takes two hours, and I wouldn't do a project without it. For our shop, this comes out:

| What it is about          | Of 200 | What helps                                          |
| ------------------------- | ------ | --------------------------------------------------- |
| Where is my order?        | 74     | A message with a link when the parcel leaves. No AI |
| Delivery and returns      | 52     | An assistant that knows the pages                   |
| Size and stock            | 34     | The same, once it may look into the shop            |
| Broken, wrong, money back | 26     | A person, quickly                                   |
| Everything else           | 14     | A person                                            |

![Two hundred messages sorted by what would help, only some of them need AI](images/need.png)

Now you have a project. It isn't "a chatbot" any more. It is one automatic message, an assistant for one quarter of the questions and later for another sixth, and a fast way to a person for the rest.

You also have your test cases. Fifty of these messages, together with the answer the shop would have given, are the ruler for everything that follows. How to build one from them is in [the post on evals](/blog/ai-evals-guide).

If the data is bad, you see that now too. No written return policy, three pages that contradict each other: then the first part of the project is that somebody writes down what is true. It is the client's job, and it has to be in the plan.

## 6. A small demo

A demo should answer one question: does this work with **your** messages? It isn't the first version of the product.

So keep it small. The shop's five most important pages, twenty of the real messages, a plain page with an input. No login, no WhatsApp, no design. With what you have from [the beginner's post](/blog/build-ai-assistant-beginner-guide) that is one or two days.

Show it live, and let the client type. Then show the ones it gets wrong, yourself, before they find them. "Out of these twenty it had sixteen right. These two failed because the page doesn't say it. These two because I haven't built that part." A demo without mistakes makes the client expect a system without mistakes, and you will be paying for that all through the project.

Say one sentence at the end, every time: "This is a tenth of the work." What is missing is invisible. Limits, tests, what happens when the vendor is down, handing over to a person, deleting data. If you don't say it, the client will wonder why the rest takes six weeks when this took two days.

Should you be paid for it? A look at the messages plus a demo is worth money, whether or not a project follows. I'd offer it as a small first job with a fixed price, and take it off the project's price if you like. It also shows you both how you work together, while it is still easy to part.

## 7. What it costs every month

Clients rarely ask this, and they are annoyed later that you didn't bring it up. There are four parts:

- **The model.** Paid by tokens, in and out.
- **The channel.** WhatsApp, phone minutes, text messages.
- **What runs all the time.** Server, database, helpdesk, error reports.
- **People.** The conversations that a person still takes. The largest part by far, and usually missing from the list.

One number wouldn't be honest, because nobody knows how busy it will get. So give three: a quiet month, an expected one, and a bad one.

```ts
// src/client/cost.ts
/** Dollars per million tokens, from the vendor's price page. */
export type Prices = { input: number; cached: number; output: number };

export type Month = {
  conversations: number;
  /** How many answers the assistant gives in one conversation. */
  answers: number;
  /** Two when it looks something up first: once to ask for the tool, once to answer. */
  callsPerAnswer: number;
  /** Rules and tool descriptions. The same every time, so the vendor may discount them. */
  ruleTokens: number;
  /** How often the discount really applies, from 0 to 1. */
  cacheHits: number;
  /** What the search brings along. */
  foundTokens: number;
  /** One question with its answer, as it goes along in the history. */
  exchangeTokens: number;
  /** An answer, and what the model thinks before it. */
  outputTokens: number;
  /** What WhatsApp or another channel takes for an answer, and how many are free. */
  answerFee: number;
  freeAnswers: number;
  /** Share of conversations that a person takes over, from 0 to 1. */
  toPeople: number;
  minutesEach: number;
  /** Dollars a month, however much is going on. */
  fixed: Record<string, number>;
};

const HISTORY = 4; // exchanges that are sent along at most

export function monthlyCost(month: Month, prices: Prices) {
  let input = 0;
  for (let answer = 0; answer < month.answers; answer++)
    input +=
      month.foundTokens + Math.min(answer, HISTORY) * month.exchangeTokens;

  const calls = month.conversations * month.callsPerAnswer;
  const rules = calls * month.answers * month.ruleTokens;
  const model =
    (calls * input * prices.input +
      rules * month.cacheHits * prices.cached +
      rules * (1 - month.cacheHits) * prices.input +
      calls * month.answers * month.outputTokens * prices.output) /
    1_000_000;

  const answers = month.conversations * month.answers;
  const channel = Math.max(0, answers - month.freeAnswers) * month.answerFee;
  const fixed = Object.values(month.fixed).reduce((a, b) => a + b, 0);
  return {
    model,
    channel,
    fixed,
    total: model + channel + fixed,
    hoursOfPeople:
      (month.conversations * month.toPeople * month.minutesEach) / 60,
  };
}
```

Two lines in there surprise people. A question that needs a lookup costs two calls, not one. And the history is sent along again with each answer, so a conversation twice as long costs more than twice as much.

Now the shop's numbers:

```ts
// scripts/monthly-cost.mts
import { monthlyCost, type Month, type Prices } from "../src/client/cost";

const prices: Prices = { input: 1, cached: 0.1, output: 5 };

const expected: Month = {
  conversations: 1500,
  answers: 3,
  callsPerAnswer: 2,
  ruleTokens: 1800,
  cacheHits: 0.5,
  foundTokens: 2000,
  exchangeTokens: 250,
  outputTokens: 300,
  answerFee: 0.0068,
  freeAnswers: 1000,
  toPeople: 0.4,
  minutesEach: 5,
  fixed: { server: 25, helpdesk: 60, "error reports": 25 },
};

const months: Record<string, Month> = {
  "a quiet month": {
    ...expected,
    conversations: 800,
    answers: 2,
    toPeople: 0.3,
  },
  expected,
  // December, longer conversations, and somebody who plays with it.
  "a bad month": {
    ...expected,
    conversations: 4500,
    answers: 6,
    cacheHits: 0,
    outputTokens: 700,
    toPeople: 0.6,
  },
};

const dollars = (n: number) => `$${n.toFixed(0)}`;
for (const [name, month] of Object.entries(months)) {
  const cost = monthlyCost(month, prices);
  console.log(
    name.padEnd(14),
    `model ${dollars(cost.model)}, channel ${dollars(cost.channel)},`,
    `fixed ${dollars(cost.fixed)}, total ${dollars(cost.total)},`,
    `${Math.round(cost.hoursOfPeople)} hours of people`,
  );
}
```

```
a quiet month  model $15, channel $4, fixed $110, total $129, 20 hours of people
expected       model $43, channel $24, fixed $110, total $176, 50 hours of people
a bad month    model $426, channel $177, fixed $110, total $713, 225 hours of people
```

![Model, channel and fixed costs in a quiet, an expected and a bad month](images/cost.png)

All the inputs are assumptions about a made-up shop. The model's prices are those of a mid-range one in December 2026, the fee is what an answer on WhatsApp costs in Brazil after the first 1,000 of a month. Look yours up at the vendor's: [OpenAI](https://developers.openai.com/api/docs/pricing), [Anthropic](https://platform.claude.com/docs/en/about-claude/pricing), [Google](https://ai.google.dev/gemini-api/docs/pricing), and [Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) for WhatsApp.

What does the table say? In an ordinary month the model isn't the problem, the fixed costs are higher. In a bad month it costs ten times as much, and most of that is not from more customers but from longer conversations and more thinking. So there is a limit per customer, and a cap at the vendor that holds even if your code has a mistake. Both go into the proposal.

And the last column is the one the owner looks at. Today it is 125 hours. In the expected month it is 50. If it isn't at least that clear on paper, don't build it. The calculation doesn't get better in reality.

After the first month, put the real numbers next to the estimate and send both. Do it without being asked, also when you were wrong.

## 8. Scope and price

A scope for an AI project has five parts. The third and the fifth are the ones that are usually missing.

**What it does.** By topics, not by technology. "Answers questions about delivery and returns, in Bengali and English, on WhatsApp."

**What it doesn't do.** Written out. It takes no orders, promises no refunds, gives no discounts, reads no pictures. Each of these sentences saves you a discussion in week five.

**When it is good enough.** For example: of the 50 agreed test questions at least 45 are answered correctly, and all of the 10 that must never go wrong are right. "Correctly" is judged by the shop, not by you, on an ordinary list. Say what such a number means, too. With 45 of 50, the true rate is somewhere between 79 and 96 percent. More questions make that narrower.

**What the client brings.** Access by a certain day, the return policy in writing, one person who decides, two hours a week for looking at answers. If that comes late, the date moves by as many days. Put this in, kindly, and use it kindly.

**How changes work.** New wishes are normal and usually good. They go on a list, each gets a price, and the client picks. Nothing goes in on the side.

Now the price. By the hour, the client carries the risk that you are slow. For a fixed price, you carry the risk that nobody knows how good it gets. With AI, the second risk is real, so split it:

| Part          | What it is                                | How I'd price it                                |
| ------------- | ----------------------------------------- | ----------------------------------------------- |
| 1. Look       | Messages, demo, estimate, proposal        | Fixed, small                                    |
| 2. Build      | The scope above, up to the agreed numbers | Fixed, because after part 1 you know what it is |
| 3. Try        | The rollout in section 10                 | Fixed, with a number of weeks                   |
| 4. Look after | Section 12                                | Monthly                                         |

After each part, the client can stop and keep what there is. That sounds risky for you, and it's the reason people sign.

For the estimate, give each piece three numbers: if all goes well, normally, if it goes badly. Don't offer the sum of the first column. Whoever builds with AI for the first time forgets three things nearly always: collecting test cases, waiting for access, and the week after launch.

Take part of the money before you begin, and part on the day it goes live. Two things I'd stay away from: a price for "savings", because nobody can measure them so that both agree, and paying the model's bill yourself. It belongs in the client's name, with the client's card.

## 9. Data, access and keys

Do this before the first real message is on your computer.

**Who is who.** In the EU, and in many laws modelled on it, the shop decides what happens with its customers' data and is responsible for it: the controller. You work with it on the shop's behalf: a processor. The model's vendor works for you or for the shop, and is one more in that chain. [Article 28 of the GDPR](https://gdpr-info.eu/art-28-gdpr/) wants a contract for this, and it wants the shop to agree in writing before another processor is brought in. Most vendors have a ready-made agreement for their side. Between you and the client there has to be one as well.

These questions should have an answer in it:

- Which data goes to whom? One list, with the name of every service.
- In which country is it processed?
- Does the vendor train with it? Look at the terms for the paid API, not those of the chat app. OpenAI for example [writes](https://developers.openai.com/api/docs/guides/your-data) that API data isn't used for training unless you agree to it, and that logs for finding misuse are kept for up to 30 days. A free tier often has other rules.
- When is it deleted, at yours, at the vendor's, in the helpdesk?
- What happens to it when you stop working together?
- Who calls whom if something leaks, and how fast?

**People have to know it is an AI.** In the EU that has been law since August 2026 ([Article 50](https://artificialintelligenceact.eu/article/50/)), unless it is obvious. One sentence in the greeting is enough, so there's no reason to leave it out elsewhere.

**Every account belongs to the client.** Model, server, WhatsApp, domain, helpdesk. They open it and pay for it, and invite you with your own login. It takes a tedious afternoon at the beginning. The other way round, one day you are the one who holds a shop's phone number, and whoever takes over from you has to ask you for it.

**Keys.** One for each project and environment, with a spending cap. They don't go through email or chat, but through a password manager, or the client types them into the server's settings while you watch. They never go into the repository. You keep a list of which there are, because on the last day each of them is replaced.

**Only the rights it needs.** Read, if it only reads. If the shop system knows only "everything", put a small service of your own in between that can do three things. The reasons are in [the post on agents](/blog/ai-agents-automation-guide).

**Tests with made-up data.** Your test database contains no real customers. Not even "only for a moment".

## 10. Rolling it out in steps

A launch day is a bad idea for something that is right nine times out of ten. Let it take over a little at a time instead, with a condition before each step:

![Four steps from silent drafts to answering alone, with a condition before each](images/steps.png)

1. **Silent.** It writes an answer to every message, and only the team sees it. Customers notice nothing. After a week you have a few hundred answers to real questions, and the team has told you what is wrong with them.
2. **With a click.** The draft is in the helpdesk, and a person sends it, changes it or throws it away. Count these three. If most are sent unchanged, you can go on.
3. **Alone, on one topic.** Delivery and returns, during office hours, while somebody is there. All the rest still goes to the team.
4. **Alone, always.** Evenings, weekends, all agreed topics. With the way to a person that [the WhatsApp post](/blog/whatsapp-support-bot-guide) describes.

Every step needs a way back. That is one switch, and the client can reach it: off means that all messages go to the team, as before. Try it out together once, on an ordinary Tuesday. If nobody has ever pressed it, you have no switch, you have a hope.

The team is part of this too. Somebody there is asking themselves whether they are about to be replaced, and whoever thinks that won't tell you about the mistakes. Talk about it at the start, with the owner in the room, and don't promise what isn't yours to promise. Let the team decide which topics go first. They'll pick the boring ones, and they are right.

## 11. The handover

It is finished when the client can do without you. So you hand over more than code:

- **A page for the people who use it.** What it answers, what it doesn't, how to take over, how to switch it off, whom to call. One page, with pictures.
- **A page for whoever maintains it.** How to start it, where the settings are, what runs at night, what to do when something is red. If a stranger can get it running in an hour, it is good.
- **The list of accounts.** Service, owner, what it costs, when it renews.
- **The test cases,** with the results of the last run and the sentence on how to run them.
- **The known mistakes.** The ones you know about, honestly. They come out anyway.
- **The repository,** in the client's account.

Then an hour together in which you don't touch the keyboard. The client changes a text on a page and sees the new answer. The client takes over a conversation. The client switches it off and on again. Whatever they get stuck on goes into the first page.

And on the last day: your logins are removed, all keys replaced, and the data on your computer deleted. Write a short email that says so. If you go on looking after it, you keep one login of your own, and that is in the contract.

## 12. The time after

A finished assistant gets worse without anyone touching it. The shop adds a delivery company, customers ask about something new, and the vendor retires the model.

The last of these isn't rare. On 14 October 2026 OpenAI [announced](https://developers.openai.com/api/docs/deprecations) that a whole series of older models, GPT-4.1 among them, would be switched off on 14 January 2027. That is three months. Anthropic [promises](https://platform.claude.com/docs/en/about-claude/model-deprecations) at least 60 days. Whoever has test cases needs an afternoon for the change: enter the new name, run them, compare. Without test cases you're guessing, with real customers.

So offer a monthly fee, and write down what it contains:

| How often         | What                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------- |
| All the time      | A message to you when it fails, or when the day's cost is above the limit             |
| Every week        | Read 30 conversations, best those that went to a person                               |
| Every month       | Run the test cases, compare the cost with the estimate, one page to the client        |
| Every 3 months    | Updates, a look at newer models and prices, delete old data and check that it is gone |
| When it is needed | Replace a retired model, new topics at a price of their own                           |

Write down as well what it doesn't contain, and how fast you answer. "Within one working day" is honest for one person. Don't promise nights and weekends if you are alone. The switch from section 10 exists for exactly that.

If the client doesn't want this, that is fine. Then the pages from section 11 have to be good, and you say in writing what will happen if nobody does it.

## 13. The whole proposal

This is what the made-up shop gets. Two pages, no jargon, and the first paragraph is about the shop and not about you. The square brackets are for you to fill in, since prices depend on where you live and what you've done before.

> **Fewer repeated questions on WhatsApp**
>
> For Example Shop, 27 December 2026. Valid for 30 days.
>
> **What this is about**
>
> Your team of three answers around 1,500 conversations a month, five minutes each. That is 125 hours. In a random sample of 200 messages, 74 people asked where their order is, and 52 asked about delivery and returns. These are the same answers again and again, while people with a broken parcel wait.
>
> **What I suggest**
>
> 1. Every customer gets a message with the tracking link when the parcel leaves. No AI is needed for this. It alone should make many of the 74 unnecessary.
> 2. An AI assistant answers questions about delivery and returns on WhatsApp, in Bengali and English, from the texts on your website.
> 3. Everything else goes to your team in one shared inbox, with a short note on what it is about.
>
> **What it won't do**
>
> It takes no orders, promises no refunds, gives no discounts and doesn't read pictures. Questions about size and stock are a good next step, but not part of this.
>
> **When it is good enough**
>
> We choose 50 questions from your messages together. At least 45 are answered correctly, and you are the judge. Ten more must never go wrong, for example a promised refund. All ten have to be right. It will make mistakes. That is why your team can take over any conversation at any time, and switch the assistant off with one click.
>
> **How we do it**
>
> - Week 1: the tracking message, and collecting the questions.
> - Weeks 2 to 4: I build the assistant and the inbox.
> - Week 5: it writes drafts that only your team sees.
> - Week 6: your team sends the drafts with a click.
> - Weeks 7 and 8: it answers alone, first in office hours, then always.
>
> We go one step further only when you say so.
>
> **What I need from you**
>
> Your return policy in writing by the end of week 1. Access to the shop and to WhatsApp, in accounts of your own. One person who decides. Two hours a week for looking at answers. If something comes later, the dates move by the same number of days.
>
> **What it costs**
>
> Tracking message: [price]. Assistant and inbox: [price]. Trial in weeks 5 to 8: [price]. A third at the start, a third when the drafts begin, a third when it answers alone. You can stop after each part and keep what is there.
>
> **What it costs every month**
>
> I expect about 180 dollars for the model, WhatsApp, server and inbox, and 130 in a quiet month. Without a limit, a very bad month could reach 700. So we set a cap of 150 for the model, which is more than three times what I expect. If it is ever reached, the assistant stops and your team answers, as today. You pay the services directly. Your team should then need around 50 hours instead of 125. After the first month I send you the real numbers.
>
> **Your customers' data**
>
> The messages go to [model vendor], [helpdesk] and Meta. According to its terms, [model vendor] doesn't train with them. Conversations are deleted after 90 days. We sign an agreement on data processing before I see the first message. Customers are told that they are writing with an AI.
>
> **Afterwards**
>
> You get the code, two pages of instructions and an hour of training. If you like, I look after it for [price] a month: I read conversations every week, test it every month and replace the model when the vendor retires it. You can cancel this every month.
>
> **Next step**
>
> If this fits, write back "yes" and I'll send the contract. If something doesn't, let's talk for 20 minutes.

Notice what is missing. The name of the model, "state of the art", a diagram, the word RAG. If the owner wants to know, tell them. In the proposal it would only stand between them and the sentence with the 125 hours.

And look at how the cap is written. It says what the bad case would cost, what prevents it, and what happens to the customers when the limit is reached. An owner who has read that doesn't lie awake over the bill.

## 14. Common mistakes

- **Giving a price in the first call.** It is the only number the client will remember.
- **Building what was ordered, not what is needed.** "A chatbot" is a guess at the solution.
- **A demo with chosen questions.** It convinces everybody, you included.
- **"It learns by itself."** It doesn't. Somebody reads the conversations and improves it, and that is work with a price.
- **No number for "good enough".** Then it is never good enough.
- **The accounts in your name.** Convenient for a week, a burden for years.
- **Everything at once on a Friday.** Go step by step, on a Tuesday.
- **The team hears about it last.** They have the knowledge you need.
- **No word about the monthly cost.** The first bill is then your fault.
- **Never finished.** Without a last day, you give free support until you stop answering the phone.

### When something is wrong

| What you see                                      | Look here first                                                                     |
| ------------------------------------------------- | ----------------------------------------------------------------------------------- |
| "It keeps giving wrong answers"                   | Ask for three examples. Often the page itself is wrong or out of date               |
| The client has a new wish every week              | The list with prices from section 8. Is somebody keeping it?                        |
| The project is standing still                     | What is missing from the client? Write to the one person who decides, with the date |
| The team doesn't use the drafts                   | Sit beside them for an hour. Usually it is one click too many                       |
| The bill is twice the estimate                    | Answers per conversation, then thinking tokens, then a single very busy visitor     |
| It was good and got worse                         | Run the test cases. Has a page, a prompt or the model changed?                      |
| "Can't it just do that as well?"                  | "Yes. It costs this much. Shall I put it on the list?"                              |
| Nobody at the client's feels responsible any more | Stop building, call the owner. A project without an owner doesn't get finished      |

## 15. Checklist

Before the proposal:

- [ ] I talked to the person who does the work
- [ ] I counted how often, and measured how long
- [ ] I read 200 messages, picked at random
- [ ] For each kind of message it is clear whether it needs AI
- [ ] The demo ran with the client's own questions, mistakes included
- [ ] The monthly cost is there for a quiet, an expected and a bad month

Before I build:

- [ ] What it doesn't do is written down
- [ ] "Good enough" is a number, and the client judges
- [ ] The agreement on data is signed, and lists every service
- [ ] All accounts belong to the client, and have a cap
- [ ] The first payment has arrived

Before customers see it:

- [ ] It ran silently for a week
- [ ] The client has used the off switch once
- [ ] It says that it is an AI
- [ ] A person can be reached, and knows about it

On the last day:

- [ ] Both pages are written, and a stranger got it running with them
- [ ] The client did everything once without me
- [ ] Keys replaced, my logins removed, my copies deleted
- [ ] It is agreed who looks after it from now on

## 16. Questions and answers

**I have no client yet. How do I show that I can do this?**
Build one of the systems of this series for a made-up shop, all the way: with test cases, costs and the two pages. Put it online with a limit. Most people only show a chat window. Hardly anyone shows the table with the mistakes, and that's the part a careful client is looking for.

**The client wants a fixed price right away, without the first part.**
Then offer a fixed price for something very small whose end you can see, such as the tracking message. If they still want a number for everything, it has to be high enough for the bad case, and you say that openly.

**What if the numbers aren't reached?**
That's what the trial is for, so you find out before customers do. Agree beforehand: you improve it for an agreed time, and after that the client chooses between a smaller scope and stopping. What they've paid for up to then, they keep.

**Which model do I write into the contract?**
None. Write "a suitable model from a vendor that meets the conditions on data", and list the one you begin with in the appendix. You will change it.

**Who is liable if it says something wrong?**
Towards the customer it is usually the shop, since it speaks in the shop's name. Between the shop and you, it is what the contract says. So there should be a limit in it, and a lawyer should have read it. Technically you protect both sides by having code decide everything that costs money.

**The client wants everything on their own server, with no vendor.**
It works with open models, and it costs a computer with a strong graphics card, more work and often some quality. Ask for the reason first. Often it's enough to have a vendor that processes the data in the right country.

**Can I use the same code for the next client?**
Agree on it beforehand. Common is: the client may use everything without limits, and you keep the right to your general building blocks. Texts, data and test cases always belong to the client.

**How many projects can I look after at the same time?**
Fewer than you think. Every one of them wants its 30 conversations a week. Count those hours before you take on the next one.

## 17. Glossary

| Word                      | In short                                                    |
| ------------------------- | ----------------------------------------------------------- |
| Scope                     | What belongs to the project, and what doesn't               |
| Proposal                  | Problem, solution, limits, price and dates on two pages     |
| Acceptance criteria       | What has to be true for it to count as finished             |
| Test cases                | Real questions with the right answer, to measure with       |
| Controller                | Who decides what happens with personal data. Here the shop  |
| Processor                 | Who works with it on their behalf. You, and the services    |
| Data processing agreement | The contract between the two                                |
| Spending cap              | A limit at the vendor after which nothing more is billed    |
| Silent run                | It works along, but only the team sees the result           |
| Rollout                   | Taking over step by step                                    |
| Handover                  | The client gets everything needed to do without you         |
| Deprecation               | The vendor says that a model will be switched off, and when |

## Last words

Most of this post would be true without AI. Listen, count, write down, promise little and keep it. AI only makes it more expensive to skip.

If you do just one thing differently after reading this, let it be the two hours with two hundred messages. They turn an idea into a project, they give you the test cases, and they show you the sentence your proposal begins with.

That is the end of this series. It began with the question of what the difference between a chatbot and an agent is. By now you can build both, measure them, connect them to the world, let them talk on the phone, and hand them over to somebody who relies on them. What comes next isn't in any post. Go and find somebody with a pile of repeated work, and ask them how long it takes.

Previous: [An AI shopping agent for Shopify: search, sizing, stock and cart](/blog/shopify-ai-shopping-agent-guide)

Where the series begins: [Chatbot, RAG, AI agent, MCP: what each one is](/blog/ai-chatbot-rag-agent-mcp-explained)

Further reading:

- [Article 28 GDPR: Processor](https://gdpr-info.eu/art-28-gdpr/), the text of the law
- [Article 50 AI Act: Transparency](https://artificialintelligenceact.eu/article/50/), the text of the law
- [Your data](https://developers.openai.com/api/docs/guides/your-data), OpenAI
- [Model deprecations](https://platform.claude.com/docs/en/about-claude/model-deprecations), Anthropic
