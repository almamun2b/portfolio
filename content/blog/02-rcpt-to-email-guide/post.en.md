---
title: "What is rcptTo? The full story of an email, from envelope to inbox"
slug: rcpt-to-email-guide
language: EN
summary: "Where does an email go after you press Send? A plain guide to SMTP, the envelope, RCPT TO, DNS, SPF, DKIM, DMARC, and sending and receiving mail from your own app."
categories: [Backend, Network]
tags: [email, smtp, backend, dns, webdev]
cover: images/rcpt-to-email-guide-cover.png
coverAlt: "An envelope addressed RCPT TO: rahim@example.net, with a letter sticking out that says To: team@example.com"
seoTitle: "What is rcptTo? How email reaches the inbox"
seoDescription: "rcptTo explained: the SMTP envelope vs the header, MX, SPF, DKIM, DMARC, bounces, and how to send and receive email from your own app."
status: PUBLISHED
---

![An email envelope and the letter inside it](images/rcpt-to-email-guide-cover.png)

# What is rcptTo? The full story of an email, from envelope to inbox

`rcptTo` is the recipient's address on the envelope of an email. It decides who the message is actually delivered to. The `To` you see when you open an email does not.

Everyone knows `to`, `cc` and `bcc`, because they are right there when you write a message. `rcptTo` stays out of sight until you write code that handles mail, open a server log, or read the webhook of an email service. If you mix the two up, some people get the same email twice, and Bcc recipients get nothing at all.

This guide follows an email from the moment you press Send until it lands in the inbox. Along the way it shows how the envelope differs from the letter, and what it takes to send and receive mail from your own app. You don't need to know anything beforehand.

## 1. A little history

In 1971 a programmer named Ray Tomlinson sent the first message from a user on one networked computer to a user on another. To separate the person from the machine he picked the `@` sign. That `user@host` format is still with us.

**SMTP** (Simple Mail Transfer Protocol) arrived in 1982. It is the set of rules for moving mail from one server to another, and its current version is [RFC 5321](https://www.rfc-editor.org/rfc/rfc5321). The format of the message itself (From, To, Subject, and so on) lives in a different document, [RFC 5322](https://www.rfc-editor.org/rfc/rfc5322).

Two documents, because there are two jobs: one is about **delivering** the mail, the other about **how the mail is written**. Keep that split in mind, because `rcptTo` belongs to the first one.

## 2. Who handles an email on its way

`rcptTo` is about delivery, so start with the ones who do the delivering. It's easier if you picture a post office.

| Name                   | What it does                                 | At the post office | Examples                               |
| ---------------------- | -------------------------------------------- | ------------------ | -------------------------------------- |
| MUA (Mail User Agent)  | Where you write and read mail                | Your writing desk  | Gmail's web page, Outlook, Thunderbird |
| MSA (Submission Agent) | Accepts mail from you and checks who you are | The counter        | `smtp.gmail.com`                       |
| MTA (Transfer Agent)   | Carries mail from server to server           | The mail truck     | Postfix, Exim                          |
| MDA (Delivery Agent)   | Puts it in the mailbox at the end            | The mail carrier   | Dovecot                                |

To read mail from a mailbox there is **IMAP** ([RFC 9051](https://www.rfc-editor.org/rfc/rfc9051)) and the older **POP3**. An easy way to remember it: **SMTP sends, IMAP and POP3 read.**

The whole route looks roughly like this:

```
You → MSA → your MTA → (address lookup in DNS) → recipient's MTA → MDA → inbox
```

## 3. Addresses and DNS MX records

One stop on that route is in brackets: the address lookup. Without it your server wouldn't know which door to knock on.

The address `rahim@example.com` has two parts:

- `rahim` is the **local part**. Only the recipient's server knows what it means.
- `example.com` is the **domain**. It decides which server the mail goes to.

A fun detail: on many services, mail sent to `rahim+shop@example.com` still reaches `rahim`. That's handy for finding out which site leaked your address.

But how does the sending server know where mail for `example.com` should go? It asks DNS, "What is the **MX record** of this domain?" You can look for yourself:

```bash
dig +short MX gmail.com
```

You'll get a few lines like these:

```
5 gmail-smtp-in.l.google.com.
10 alt1.gmail-smtp-in.l.google.com.
20 alt2.gmail-smtp-in.l.google.com.
```

The number in front is the priority. **The smaller the number, the earlier it is tried.** If the first server doesn't answer, the next one is tried.

There is more about MX, including how to change it safely, in [the previous post](/blog/mx-record-guide).

One warning: if a domain already runs the office mail (Google Workspace or Microsoft 365), changing its MX records shuts down everyone's inbox. Always give your app a separate subdomain, such as `mail.example.com`.

## 4. What an email looks like inside

The sending server now knows where to go. Before it sets off, look at what it is carrying.

An email is plain text. The **headers** come first, then an empty line, then the **body**.

```
From: Karim <karim@example.com>
To: rahim@example.net
Cc: sumi@example.org
Subject: Meeting tomorrow
Date: Thu, 24 Dec 2026 10:00:00 +0600
Message-ID: <a1b2c3@example.com>

Hi Rahim, we're meeting tomorrow at 10.
```

`Message-ID` is the identity card of each email. When someone replies, their message carries this ID in its `In-Reply-To` and `References` headers, and that is how mail apps build threads.

Email began with English letters only. Other alphabets, HTML, images, and files became possible with **MIME** ([RFC 2045](https://www.rfc-editor.org/rfc/rfc2045)). It splits a message into parts: one plain text, one HTML, and one for each attachment.

Attachments travel as **base64**, which makes them about a third bigger. A 20 MB file is about 27 MB on the road. People often forget this when they set a size limit on a server.

## 5. SMTP: two servers talking

We have an address and a message. What's missing is the handover, and that is what SMTP does.

SMTP is really a polite conversation. One side gives a command, the other answers with a three-digit code. Below, `C` is the sending side and `S` is the receiving server:

```
S: 220 mx.example.net ready
C: EHLO mail.example.com
S: 250 mx.example.net
C: MAIL FROM:<karim@example.com>
S: 250 OK
C: RCPT TO:<rahim@example.net>
S: 250 OK
C: DATA
S: 354 Start mail input; end with <CRLF>.<CRLF>
C: From: Karim <karim@example.com>
C: To: rahim@example.net
C: Subject: Meeting tomorrow
C:
C: Hi Rahim, we're meeting tomorrow at 10.
C: .
S: 250 OK: queued
C: QUIT
S: 221 Bye
```

Notice that the addresses appear in **two places**: once in `MAIL FROM` and `RCPT TO`, and again inside `DATA` as `From:` and `To:`. That is the subject of the next section.

Once you can read the **response codes**, half the debugging is done:

| Code  | Meaning                                            | What to do              |
| ----- | -------------------------------------------------- | ----------------------- |
| `2xx` | Success                                            | Nothing                 |
| `4xx` | Temporary problem (such as `421`, `450`)           | Try again later         |
| `5xx` | Permanent failure (such as `550`, no such address) | Trying again won't help |

One kind of `4xx` surprises people: **greylisting**. Some servers turn away a sender they don't know the first time, because a real mail server comes back a few minutes later and many spam programs don't. So the first email to a new address can be late without anything being broken.

**Ports** cause a lot of confusion:

- **25**: server to server. Most cloud providers and ISPs block it.
- **587**: for submitting mail from your app, with `STARTTLS`.
- **465**: for submitting mail over a connection that is encrypted from the start.

## 6. Envelope and letter: what `RCPT TO` really is

Now for the main point.

Think of a handwritten letter. The address on the envelope is what the mail carrier looks at. In the letter inside you can write "Dear Rahim and Sumi", and the mail carrier never reads it.

Email works exactly the same way.

![How the envelope differs from the header](images/envelope.png)

|           | Envelope            | Letter (header) |
| --------- | ------------------- | --------------- |
| Sender    | `MAIL FROM`         | `From:`         |
| Recipient | `RCPT TO`           | `To:`, `Cc:`    |
| Used by   | Servers, to deliver | People, to read |

**`RCPT TO` means "recipient to": who this message is actually being delivered to right now.** In code and JSON it is usually written `rcptTo`.

Most of the time the envelope and the letter carry the same addresses, so you never notice the difference. They differ in these cases:

**Bcc.** A Bcc recipient is not named in the headers (if they were, everyone would see them). They only get one extra `RCPT TO`. So Bcc isn't magic: the name is on the envelope and not in the letter.

**Mailing lists.** You receive a message that says `To: team@example.com`, but the envelope has your own address.

**Forwarding.** `To:` shows the old address, while the mail is delivered to the new one.

**Several recipients.** When a message goes to several people on the same server, one connection can carry several `RCPT TO` commands in a row. The standard says a server must be able to accept at least 100.

```
C: RCPT TO:<anna@example.net>
S: 250 OK
C: RCPT TO:<bob@example.net>
S: 250 OK
C: RCPT TO:<nobody@example.net>
S: 550 No such user
```

One missing person doesn't hold up the mail for the other two. Every recipient gets a separate answer.

## 7. Sending email from your app

Enough theory. When your own app sends mail, a library writes the envelope, and you can watch it do so.

You can run your own mail server, but looking after IP reputation, blocklists, and configuration is a lot of work. That's why most apps use a service such as MailerSend, Amazon SES, Postmark, SendGrid, or Mailgun. You can talk to them in two ways: over **SMTP** or through an **HTTP API**.

Here is an example with Nodemailer in Node.js, because it lets you see the envelope separately:

```js
import nodemailer from "nodemailer";

const transport = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: 587,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

const info = await transport.sendMail({
  from: "Shop <no-reply@mail.example.com>",
  to: "rahim@example.net",
  bcc: "records@example.com",
  subject: "Your order has shipped",
  text: "Thank you! We sent your order today.",
});

console.log(info.envelope);
// { from: 'no-reply@mail.example.com',
//   to: [ 'rahim@example.net', 'records@example.com' ] }
```

The Bcc address is in `envelope.to` too. The library builds the envelope from the headers for you.

In production, don't send mail inside the request. Put it in a queue and let a worker send it, so that a slow service doesn't leave your user waiting.

When the API answers `202`, it has only taken the job. Whether the message arrived, bounced, or was reported as spam comes later, through the service's **webhooks**.

Retry on temporary problems but not on permanent errors, and make sure the same email can't go out twice. Keep API keys out of the code, in environment variables or a secret store.

## 8. Receiving email, and the `rcptTo` trap

Say your app should receive mail as well. The easiest way is the inbound feature of your email service:

```
Sender → MX record → service → your webhook (JSON) → queue → user's inbox
```

The service takes the email apart, turns it into JSON, and POSTs it to your URL. It usually includes both the envelope and the headers. In a simplified form:

```json
{
  "recipients": {
    "to": [
      { "email": "anna@mail.example.com" },
      { "email": "bob@mail.example.com" }
    ],
    "rcptTo": [{ "email": "anna@mail.example.com" }]
  },
  "subject": "Meeting"
}
```

The question is: whose inbox does this email go into?

A common first idea is, "I'll collect every address I can find and put it in everyone's inbox." That's where the trouble starts. One email sent to Anna and Bob can reach you as **two separate deliveries**:

| Delivery | `rcptTo` | `To` in the header |
| -------- | -------- | ------------------ |
| 1st      | Anna     | Anna, Bob          |
| 2nd      | Bob      | Anna, Bob          |

If you go by `To` both times, both of them get the email twice. And if you only look at `To` and `Cc`, a Bcc recipient gets nothing at all.

So the rule is simple: **deliver by the envelope, display by the header.**

```js
function deliveryTargets(recipients) {
  const envelope = recipients.rcptTo ?? [];
  // Trust the header only when there is no envelope
  const source = envelope.length
    ? envelope
    : [...(recipients.to ?? []), ...(recipients.cc ?? [])];

  return [...new Set(source.map((r) => r.email.toLowerCase()))];
}
```

As an extra safety net, block duplicates in each mailbox by `Message-ID` or by the message ID your service gives you.

The envelope field has a different name in each service:

| Service                | Where to look        |
| ---------------------- | -------------------- |
| MailerSend             | `recipients.rcptTo`  |
| SendGrid Inbound Parse | `envelope`           |
| Mailgun                | `recipient`          |
| Postmark               | `OriginalRecipient`  |
| Amazon SES             | `receipt.recipients` |

Check the fields against the service's own documentation before you start.

In the webhook itself, verify the signature first. Otherwise anyone can send fake "emails" to your URL. Many services sign the request body with a secret only the two of you know, and you do the same sum again:

```js
import { createHmac, timingSafeEqual } from "node:crypto";

export function isFromService(rawBody, signature, secret) {
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  const received = Buffer.from(signature ?? "", "hex");
  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  );
}
```

Two details matter. Use the body exactly as it arrived, before `JSON.parse`, because one changed space gives another signature. And compare with `timingSafeEqual`, since an ordinary `===` stops at the first difference and its timing gives hints. The header's name and format differ between services, so check their documentation.

Then answer `2xx` quickly and do the heavy work later, in a queue.

Check the size limit too. If your reverse proxy allows only small requests (`client_max_body_size` in nginx, for example), emails with attachments can hit a `413` and get lost. And the same delivery can arrive twice, so write your code to expect it.

## 9. Bounces and Return-Path

Sending works and receiving works. That leaves the mail that never arrives.

When an email can't be delivered, who hears about it? Not the `From:` address but **`MAIL FROM`**. The last server writes that address at the top of the message as `Return-Path:`.

That's why email services put an address of their own, or one on a special subdomain of yours, in `MAIL FROM`. Bounces go back to them and they can keep count.

There are two kinds of bounce:

- **Soft bounce:** the mailbox is full or the server is down for a while. You can try again later.
- **Hard bounce:** the address doesn't exist. Remove it from your list.

If you keep sending to addresses that don't exist, your domain's reputation suffers. Services keep such addresses on a **suppression list**. When an email "just won't go out", check that list first.

## 10. SPF, DKIM, DMARC

`Return-Path` and `From:` may name two different people, and in the whole SMTP conversation nobody checked either of them.

When SMTP was designed, the internet was small and everyone trusted everyone. So anyone can write anything in `From:`. Three things were added later to close that gap, and all three work through DNS records.

### SPF: "which servers may send for me"

```
example.com.  TXT  "v=spf1 include:_spf.example-provider.com -all"
```

Note that SPF checks the domain on the **envelope** (`MAIL FROM`), not the one in the `From:` header. Also, a domain has **only one** SPF record. If you use two services, put both `include`s in the same record.

### DKIM: "this email carries my signature"

When it sends a message, the server signs some headers and the body with a private key. The recipient gets the public key from DNS and checks the signature. If the text was changed on the way, the signature no longer matches.

```
selector1._domainkey.example.com.  CNAME  selector1.dkim.example-provider.com.
```

### DMARC: "what to do when it doesn't match"

Passing SPF or DKIM isn't enough. DMARC checks whether the domain that passed **matches the `From:` the user sees**. This is called alignment. It's enough for one of the two, SPF or DKIM, to pass and match.

```
_dmarc.example.com.  TXT  "v=DMARC1; p=none; rua=mailto:dmarc@example.com"
```

`p=` has three values: `none` (just watch), `quarantine` (put it in spam), and `reject` (turn it away). Start with `none`, read the reports until you're sure, then tighten it step by step.

In May 2026 the new DMARC standard, [RFC 9989](https://www.rfc-editor.org/rfc/rfc9989), was published and replaced the old RFC 7489. If you see the `pct=` tag in an older tutorial, know that the new document has dropped it.

### What happens when mail is forwarded

Say Rahim forwards everything from his old address to a new one. The second server now receives your mail from the forwarding server, which isn't in your SPF record, so SPF fails or no longer matches your `From:`. DKIM travels inside the message, so it survives as long as nobody changes the text. That is why DMARC accepts either of the two, and why you shouldn't rely on SPF alone.

Mailing lists are harder, because many add a footer or change the subject, and that breaks DKIM too.

## 11. Staying out of the spam folder

Those three records prove who you are. They don't prove that people want your mail, and inbox providers look at both.

According to Gmail's [sender guidelines](https://support.google.com/mail/answer/81126), every sender needs:

- SPF or DKIM
- A sending IP whose name and address match in DNS both ways (a PTR record)
- TLS on the connection
- A spam report rate below 0.3%, and ideally below 0.1%

If you send more than about 5,000 messages a day, these come on top:

- All three of SPF, DKIM, and DMARC, with the `From:` domain matching one of the first two
- One-click unsubscribe in promotional mail ([RFC 8058](https://www.rfc-editor.org/rfc/rfc8058))

An email service takes care of the PTR record and TLS for you. If you run your own server, they are your job, and the company you rent the IP from sets the PTR.

Yahoo and Microsoft have set similar rules for large senders.

Beyond that, some common sense:

- Don't send thousands of emails from a new domain on the first day. Build up slowly.
- Don't write to people who didn't ask for it. Stay away from bought lists.
- Don't send the whole email as one big image. Include a plain text part.
- Keep app mail (password resets, receipts) and marketing mail on separate subdomains.
- Think about whether you need open and click tracking before you turn it on. Click tracking rewrites your links.

## 12. Security

Spam filters protect the person at the other end. Your own app needs protecting too, in both directions.

Don't trust incoming HTML. Sanitize it and show it in a sandboxed `iframe`. Don't load remote images automatically either, because the moment one loads, the sender knows the email was opened. Keep attachments out of public folders, clean up the file names, and let only the owner download them.

Sending needs care too. If user input goes straight into a header, someone can slip in a new line and add their own `Bcc:`. That is **header injection**. And if anyone can send through your server without proving who they are, you're running an **open relay**, and you'll be on blocklists within hours. Put a rate limit on any form that sends email.

A name in `From:` proves nothing. That's how phishing works.

There's also a common misunderstanding about encryption: TLS only covers **the road from one server to the next**. The servers at both ends can read the mail. If you want it private from start to finish, you need PGP or S/MIME.

## 13. Hands-on testing and debugging

You don't have to take my word for any of this. All of it can be tried on your own computer.

Instead of sending test emails to a real inbox, run [Mailpit](https://mailpit.axllent.org/) on your own computer. It's a fake SMTP server. Set your app's `SMTP_HOST` to `localhost` and the port to `1025`, then see every message in the browser at `http://localhost:8025`.

```bash
docker run --rm -p 1025:1025 -p 8025:8025 axllent/mailpit
```

To see the difference between envelope and letter with your own eyes, send a message to that local server with [swaks](https://www.jetmore.org/john/code/swaks/):

```bash
swaks --server localhost:1025 --from me@example.com --to secret@example.com --header "To: everyone@example.com"
```

Mailpit will show `To:` as `everyone@example.com`, although the message actually went to `secret@example.com` (Mailpit shows that address as Bcc). Run this one command and everything above falls into place.

To check your DNS:

```bash
dig +short MX mail.example.com
```

```bash
dig +short TXT example.com
```

```bash
dig +short TXT _dmarc.example.com
```

To check whether a server offers `STARTTLS`:

```bash
openssl s_client -starttls smtp -connect smtp.example.com:587
```

And in Gmail, open any email and choose **Show original**. You'll find whether SPF, DKIM, and DMARC passed, what the `Return-Path` is, and which servers the message went through. Read the `Received:` lines **from bottom to top**.

### Common problems

| What you see                   | Likely cause                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------ |
| No mail arrives at all         | The MX record is missing or wrong, or the old one's TTL hasn't run out yet     |
| The first mail is minutes late | Probably greylisting; it comes with the next try                               |
| It goes to spam                | SPF, DKIM, or DMARC fails, the domain is new, or there are too many complaints |
| `550`                          | The address doesn't exist, or you've been blocked                              |
| `535`                          | Wrong username or password                                                     |
| No connection at all           | Port 25 is blocked, use 587                                                    |
| Inbound webhook returns `413`  | The size limit on the proxy is too small                                       |
| The same email twice           | You deliver by the header, or you don't handle retries                         |
| The Bcc recipient got nothing  | You look at `To` and `Cc` and ignore `rcptTo`                                  |

## 14. Checklist, questions, glossary

Go through this list once before real people get your mail.

### Before you go live

- [ ] You use a separate subdomain and left the main domain's MX alone
- [ ] SPF, DKIM, and DMARC are set up and verified
- [ ] Mail goes through a queue and the worker is running
- [ ] You handle bounce and complaint webhooks
- [ ] The inbound webhook verifies signatures
- [ ] Delivery goes by `rcptTo`
- [ ] You tested with a large attachment
- [ ] You know the daily and monthly limits of your plan
- [ ] You know when the API key expires
- [ ] The attachment folder is in your backups

### Questions you may have

**Is it suspicious when `rcptTo` and `To` differ?**
No. It's normal with Bcc, mailing lists, and forwarding.

**What happens when a Bcc recipient hits Reply all?**
The others find out that they got the email. So be careful.

**Can I put any address in `From:`?**
Technically SMTP won't stop you. But services only accept domains you've verified, and if the domain has a strict DMARC policy, the recipient's server will put the message in spam or reject it.

**It says "Sent", but the recipient says nothing came.**
Check the service's activity log first, then the suppression list, then the recipient's spam folder.

### A short glossary

| Term        | In one line                                           |
| ----------- | ----------------------------------------------------- |
| SMTP        | The rules for sending mail                            |
| IMAP        | The rules for reading mail that stays on the server   |
| MX          | Which server takes mail for a domain                  |
| Envelope    | The real addresses used for delivery                  |
| RCPT TO     | The recipient on the envelope                         |
| Return-Path | Where bounces go                                      |
| SPF         | Who may send                                          |
| DKIM        | A digital signature on the email                      |
| DMARC       | What happens when the checks fail                     |
| MIME        | The format for sending anything other than plain text |

## In short

In one line: **an email goes to the address on the envelope, and we see the address inside.**

Once that sticks, the rest makes sense together: how Bcc works, why your name isn't on mailing list messages, how spammers send mail in other people's names, and why DMARC became necessary.

If you spot a mistake or want to add something, let me know.

Previous: [What is an MX record?](/blog/mx-record-guide)

---

**Read more:** [RFC 5321 (SMTP)](https://www.rfc-editor.org/rfc/rfc5321), [RFC 5322 (message format)](https://www.rfc-editor.org/rfc/rfc5322), [RFC 7208 (SPF)](https://www.rfc-editor.org/rfc/rfc7208), [RFC 6376 (DKIM)](https://www.rfc-editor.org/rfc/rfc6376), [RFC 9989 (DMARC)](https://www.rfc-editor.org/rfc/rfc9989)
