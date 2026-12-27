---
title: "What is an MX record? How email finds the right server"
slug: mx-record-guide
language: EN
summary: "How does an email know which server to go to? A plain guide to MX records, priority and failover, subdomains, how MX differs from SPF, DKIM and DMARC, setup, migration and debugging."
categories: [Backend, Network]
tags: [mx, dns, email, smtp, backend, devops]
cover: images/mx-record-guide-cover.png
coverAlt: "A sender looks up the MX records of example.com in DNS and delivers to mx1, priority 10, with mx2, priority 20, as the backup"
seoTitle: "What is an MX record and how does it work?"
seoDescription: "MX records explained: priority and failover, root domain vs subdomain, Null MX, setup, moving mail providers, and debugging with dig, with examples."
status: PUBLISHED
---

![Looking up the MX record in DNS and delivering to the right server](images/mx-record-guide-cover.png)

# What is an MX record? How email finds the right server

An MX (Mail eXchanger) record is a DNS entry that says which server takes the email for a domain.

Look at the address `rahim@example.com`. It doesn't name a server, only a domain. The message still gets to the right place within seconds, because the sending server first looks up the MX record of `example.com` in DNS.

The record is one line long, but if it's wrong, the whole domain stops receiving email. This guide covers how MX works, how to set it up and change it, and where to look when something goes wrong. You don't need to know DNS beforehand.

## 1. DNS and its records

DNS (Domain Name System) is the phone book of the internet. People remember `example.com`, computers need an IP address, and DNS translates between the two.

A domain holds several kinds of records, each with its own job:

| Record   | What it says                                        | Where it is used                |
| -------- | --------------------------------------------------- | ------------------------------- |
| A / AAAA | The IPv4 / IPv6 address of this name                | Websites, any server            |
| CNAME    | This name is an alias of another name               | `www`, tracking subdomains      |
| **MX**   | Which server takes **incoming mail** for the domain | Google Workspace, Microsoft 365 |
| TXT      | Any text; SPF, DKIM and DMARC live here             | Mail checks, domain ownership   |
| NS       | Who runs the DNS of this domain                     | Cloudflare, Route 53, registrar |

One rule is worth memorising now, because the whole post stands on it:

> Only the part **after** the `@` decides which server gets the mail. The name before the `@` means something only to the receiving server, once the mail has arrived.

## 2. Why MX was needed

That rule wasn't always there. Email is older than DNS, and MX exists because the first way of finding the right computer stopped working.

In the 1970s ARPANET was a small network. The name and address of every computer sat in one file, `HOSTS.TXT`. It was updated by hand, and mail went straight to the computer named in the address.

That broke down as the network grew. DNS arrived in 1983 (RFC 882 and 883). Its first version had two records for mail, MD and MF. They turned out to be awkward, so in January 1986 a single record replaced both: **MX** ([RFC 973](https://www.rfc-editor.org/rfc/rfc973) and [RFC 974](https://www.rfc-editor.org/rfc/rfc974)).

It made three things possible:

- **The website and the mail can live on different servers.** The site of `example.com` can be on Vercel and its mail at Google.
- **There can be several servers**, so another one takes the mail while one is down.
- **They have an order**, so senders know which one to try first.

Forty years later the rules are almost the same. The current ones are in section 5.1 of the SMTP document, [RFC 5321](https://www.rfc-editor.org/rfc/rfc5321#section-5.1).

## 3. What is inside an MX record

So a record has to carry two things: the name of a server and its place in the order. Both fit on one line:

```
example.com.    3600    IN    MX    10    mx1.example.net.
```

From left to right:

| Part               | Meaning                                                                    |
| ------------------ | -------------------------------------------------------------------------- |
| `example.com.`     | Whose mail this is. DNS panels usually write `@` for the root domain       |
| `3600`             | TTL: how many seconds others may remember this answer                      |
| `MX`               | The type of record                                                         |
| `10`               | The priority (officially, preference). **A smaller number is tried first** |
| `mx1.example.net.` | The name of the server that takes the mail                                 |

Two strict rules apply to that last field:

1. It holds a **name**, not an IP address. `203.0.113.10` is wrong here.
2. That name needs its own A or AAAA record. It **must not be a CNAME** ([RFC 2181](https://www.rfc-editor.org/rfc/rfc2181#section-10.3), section 10.3). Some servers accept it anyway and some don't, which makes the problem hard to spot: "Mail from some people arrives, from others it doesn't."

The dot at the end (`.`) says the name is complete. Some panels add it for you, some don't. Without it, a few panels turn the name into `mx1.example.net.example.com`, so check the record after you save it.

## 4. What happens when you send an email

That is the record. To see who reads it, and when, follow a single email:

![Five steps from sending an email to the inbox](images/lookup.png)

Karim writes to `rahim@example.com`. His server then:

1. Takes the part after the `@`: `example.com`.
2. Asks DNS, "What is the MX of `example.com`?" The answer is `10 mx1.example.net` and `20 mx2.example.net`.
3. Picks the smaller number, `mx1.example.net`, and asks DNS for its IP address.
4. Connects to that IP on **port 25** and hands over the mail with SMTP.
5. `mx1` checks whether it has a `rahim`, and if so puts the mail in that mailbox.

Notice that `rahim` only mattered in the very last step. And Karim's server never went near the website of `example.com`.

See it for yourself:

```bash
dig +short MX gmail.com
```

```
5 gmail-smtp-in.l.google.com.
10 alt1.gmail-smtp-in.l.google.com.
20 alt2.gmail-smtp-in.l.google.com.
30 alt3.gmail-smtp-in.l.google.com.
40 alt4.gmail-smtp-in.l.google.com.
```

The lines may come back in any order. That's fine, because the number in front decides. On Windows, `nslookup -type=mx gmail.com` does the same.

For what the two servers say to each other over SMTP, step by step, see [the post about rcptTo](/blog/rcpt-to-email-guide).

## 5. Priority and failover

In step 3 Karim's server picked the smaller number and moved on. The other number is there for the day when `mx1` doesn't answer.

![The server with the smaller number is tried first, then the next](images/priority.png)

```
example.com.  MX  10  mx1.example.net.
example.com.  MX  20  mx2.example.net.
example.com.  MX  20  mx3.example.net.
```

- `mx1` is tried first, because 10 is the smallest.
- If `mx1` doesn't answer, `mx2` or `mx3` is next.
- `mx2` and `mx3` have the same number, so the sender picks one **at random**. That spreads the load.

The numbers mean nothing on their own. Only their order matters, so `10, 20` and `1, 5` do the same thing. Leaving gaps makes it easy to add a server in between later, which is why many people count in tens.

### What if every server is down?

The mail isn't lost. The sending server keeps it in a queue and tries again. RFC 5321 says to wait at least 30 minutes between tries in general, and to keep trying for at least 4 to 5 days. Many services give up sooner. If it never works, the sender gets a bounce.

### So do I need a backup MX?

If you run your own server, think twice:

- When your main server is down for a while, senders retry on their own. Mail still arrives without a backup, only later.
- Spammers like to go for the bigger number first, because backups often have weaker spam filters.
- A backup that doesn't know which addresses exist accepts everything, and then sends out bounces for the ones that don't.

So if you keep one, give it the same filters and the same list of addresses as the main server. With Google or Microsoft you don't have to think about any of this.

**A big mistake:** you can't build a "backup" with Google at 10 and Microsoft at 20. Their mailboxes are separate. Some mail would land on one side, some on the other, and some would bounce with "no such user". All the MX records of a domain must belong to **the same mail system**.

## 6. No MX at all, and Null MX

All of that assumes there is at least one MX. Take away the last one and something happens that few people expect.

Many people think a domain without MX can't get mail. Not quite. When there is no MX, the sending server tries **the domain's own A/AAAA address** instead. This is called the implicit MX.

In other words, someone will knock on your web server with an email. If no mail server runs there, the attempts go on, and the sender finds out days later.

If a domain should never receive mail, say so. That is what **Null MX** ([RFC 7505](https://www.rfc-editor.org/rfc/rfc7505)) is for:

```
example.com.  MX  0  .
```

The server name is a single dot, and this must be the only MX record. Senders then know at once, and so does the person who wrote the mail. `example.com` itself does this:

```bash
dig +short MX example.com
```

```
0 .
```

If the domain doesn't send mail either, add SPF and DMARC too, so nobody can send in its name:

```
example.com.         TXT  "v=spf1 -all"
_dmarc.example.com.  TXT  "v=DMARC1; p=reject"
```

## 7. Root domain vs subdomain

An MX belongs to one name, and a domain can have as many names under it as you like. That is what makes the next trick possible:

![Mail for the root domain and for a subdomain goes to different places](images/subdomain.png)

To DNS, `example.com` and `mail.example.com` are two **different names**. Each has its own MX, and neither inherits the other's. So one domain can send two kinds of mail to two places:

| Address                    | MX                        | Where the mail goes         |
| -------------------------- | ------------------------- | --------------------------- |
| `rahim@example.com`        | `smtp.google.com`         | The office Gmail inbox      |
| `support@mail.example.com` | Your inbound service's MX | Your app, through a webhook |

This is the right way to receive email in an app. The inbound services of Mailgun, MailerSend, Postmark, SendGrid and Resend all work like this: you put their MX on a subdomain, they take the mail and send it to your webhook as JSON.

### Why doesn't `mail.rahim@example.com` work?

Because the dot comes before the `@`. The domain is still `example.com`, so the MX is still the office one. The mail goes to the office server and bounces if nobody there is called `mail.rahim`.

| Address                  | Domain             | Whose MX is used  |
| ------------------------ | ------------------ | ----------------- |
| `mail.rahim@example.com` | `example.com`      | The root domain's |
| `rahim@mail.example.com` | `mail.example.com` | The subdomain's   |

### The most expensive mistake

Putting the inbound service's MX on the **root domain** by accident. The mail of the whole office then goes to your app's webhook instead of Google: all of it if you deleted the old MX, some of it if you added the new one beside it. Look twice at the Host field before you save.

## 8. MX vs SPF, DKIM, DMARC

Everything up to here was about mail that **arrives**. In your DNS panel there are three more mail records beside the MX, and their job is a different one.

This is where beginners get lost most often. Remember the direction and it clears up: **MX is for mail coming in, the other three are for mail going out.**

| Record | Direction | The question it answers                                        | Record type           |
| ------ | --------- | -------------------------------------------------------------- | --------------------- |
| MX     | In        | Where do I deliver mail for this domain?                       | MX                    |
| SPF    | Out       | Which servers may send for this domain?                        | TXT                   |
| DKIM   | Out       | Is this mail really signed, and unchanged on the way?          | TXT (sometimes CNAME) |
| DMARC  | Out       | What if neither SPF nor DKIM matches, and where do reports go? | TXT, under `_dmarc`   |

The DKIM record in DNS isn't the signature. It is the **public key** that checks it. The signature is in the header of each email.

Two things follow:

- Broken SPF or DKIM doesn't stop mail from **reaching** you. It hurts the mail you **send**, which goes to spam or bounces.
- When you change MX to a new provider, SPF and DKIM don't change with it. You set those up separately.

SPF can also say `mx` (`v=spf1 mx -all`), meaning "the servers that take my mail may send it too". That suits your own server. For Google or Microsoft use the `include:` they give you, because they send and receive on different servers.

## 9. Where you need MX, and where you don't

Once you know the direction, you can also tell when MX has anything to do with your problem.

You need MX when mail is going to **arrive** at your domain. If you want `support@example.com`, you need it. If your app receives email, say a reply that opens a ticket or an order that comes in by mail, you need it. And when you move email from one provider to another, this record is where the real switch happens.

The confusion is mostly about where you don't need it:

- **Sending** doesn't use your MX. When you send a receipt or a one-time code, it's the recipient's MX that gets looked up. What you need is SPF, DKIM and DMARC. Do think about where a reply to that mail should go, though.
- Neither does a website. That's the job of A, AAAA and CNAME.
- Folders, filters, aliases and passwords are settings inside the mail service.
- Adding an account to the Gmail or Outlook app on your phone asks for the IMAP and SMTP server names. Putting the MX there won't work.

## 10. Setting up MX, step by step

If you do need one, here is how to set it up without surprises.

**1. Find out where your DNS is.** The company you bought the domain from and the one that runs its DNS can be different. The record has to go wherever this command points:

```bash
dig +short NS example.com
```

**2. Write down what is there now**, so you can go back:

```bash
dig +short MX example.com
```

**3. Enter exactly what your provider gives you.** For Google Workspace on the root domain:

| Field       | Value             |
| ----------- | ----------------- |
| Type        | MX                |
| Name / Host | `@`               |
| Priority    | `1`               |
| Value       | `smtp.google.com` |
| TTL         | Leave as it is    |

Since 2023 Google gives just this one record. Older accounts have five, such as `aspmx.l.google.com`, and those still work. For Microsoft 365 the value depends on your domain, so copy it from the admin centre.

For an inbound service on a subdomain:

| Field       | Value                                       |
| ----------- | ------------------------------------------- |
| Type        | MX                                          |
| Name / Host | `mail` (in some panels, `mail.example.com`) |
| Priority    | What the service says, usually `10`         |
| Value       | The server name the service gives you       |

**4. Delete the old provider's MX on that same name.** Otherwise some mail keeps going to the old place.

**5. Wait, then check.** It usually takes minutes to a few hours. Google says up to 72 hours. Records don't really "spread" anywhere. Others keep the old answer until its TTL runs out, and then ask again.

### On Cloudflare

If the MX points to your own server, turn the **orange cloud (proxy) off** for that server's A record, so it says "DNS only". Cloudflare's normal proxy is for the web, and SMTP doesn't pass through it.

## 11. Moving live email to another provider

For a new domain those steps are enough. When people already get their mail there, the order of the steps matters as much as the values.

Changing the MX of a working office is a little scary. In this order no mail gets lost:

1. **Create every mailbox and alias in the new place first.** Mail for a forgotten address will bounce.
2. **Lower the TTL a day or two ahead**, for example to `300`. The change then takes effect quickly, and so does going back.
3. **Add the new provider to SPF** and keep the old one for now. Set up DKIM too. Keep a single SPF record: two separate ones cancel each other.
4. **Change the MX** at a quiet time.
5. **Keep the old account open for a few days.** Some servers hold on to the old answer and still deliver there.
6. Send test mail from two or three outside addresses.
7. When all is well, copy the old mail over, take the old provider out of SPF, and raise the TTL again.

Remember that a new MX only moves **new** mail. Old mail doesn't move by itself.

## 12. Checking MX in your app

So far you typed the record in yourself. In an app your users do it, and sooner or later one of them makes the expensive mistake from section 7.

If users can add their own domain to receive mail in your app, look at the MX before you save it. Otherwise someone will enter their root domain one day and cut off a whole office. In Node.js this is enough:

```ts
import { resolveMx } from "node:dns/promises";

/** Servers that mean people's mailboxes live here. */
const MAILBOX_HOSTS = [
  "google.com",
  "googlemail.com",
  "outlook.com",
  "mx.microsoft",
];

const under = (host: string, parent: string) =>
  host === parent || host.endsWith(`.${parent}`);

export async function checkInboundDomain(domain: string, ourHost: string) {
  let records;
  try {
    records = await resolveMx(domain);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    // No record: normal for a new subdomain.
    if (code === "ENODATA" || code === "ENOTFOUND") return "missing";
    throw error; // DNS didn't answer, which is not the same as "no record".
  }
  const hosts = records.map((r) => r.exchange.toLowerCase());
  if (hosts.some((host) => MAILBOX_HOSTS.some((p) => under(host, p))))
    return "in-use"; // An office gets its mail here. Hands off.
  if (hosts.length > 0 && hosts.every((host) => host === ourHost))
    return "ready";
  return "other"; // It goes somewhere else, so ask the user.
}
```

On `in-use`, refuse to save rather than show a warning people will click past, and suggest a subdomain. Note that "DNS didn't answer" and "there is no record" are different things. For the first, try again a little later.

Checking once isn't the end of it either. If someone changes the MX six months from now, mail stops without a sound, and without an error. A daily check that tells the admin saves a lot of trouble.

Some sign-up forms also use MX to catch typos such as `gmial.con`. That's a good idea, but an MX only proves that the domain takes mail, not that the person exists. The one real check is a confirmation email.

## 13. Security

That check protects people from their own mistakes. Now for the mistakes others are waiting for.

The big one first: whoever can change your MX can take all your mail. That isn't only letters, it's the password reset link of every other account you have. So turn on two-factor wherever your DNS lives.

For the same reason, don't let the domain expire. If someone else buys it and sets their own MX, mail for your old addresses goes to them. And when you leave a service, delete the subdomain MX that points to it. Otherwise another customer of that service may be able to claim your subdomain.

Then there is the trip itself. With plain SMTP, someone in the middle can switch the encryption off. **MTA-STS** ([RFC 8461](https://www.rfc-editor.org/rfc/rfc8461)) lets you say in advance: these are my MX servers, and don't deliver to them without TLS. **DANE** ([RFC 7672](https://www.rfc-editor.org/rfc/rfc7672)) does the same on top of DNSSEC.

If you use MTA-STS, remember one thing: the new server has to be in the policy file before you change MX. Otherwise mail gets stuck.

## 14. Testing and debugging

When mail doesn't arrive, there is no need to guess. Every claim in this post can be looked up with a command.

Ask an outside resolver, to get around what your own computer remembers:

```bash
dig +short MX example.com @1.1.1.1
```

To see how many seconds of TTL are left (the number in the second column):

```bash
dig +noall +answer MX example.com
```

To ask the domain's own DNS server directly, put a name from the first command into the second:

```bash
dig +short NS example.com
```

```bash
dig +short MX example.com @ns1.example.net
```

If this shows the new record and `1.1.1.1` still shows the old one, all is well. You are only waiting for the TTL.

To see whether the server really takes mail:

```bash
nc -vz gmail-smtp-in.l.google.com 25
```

Home internet and most cloud servers block port 25, so no answer here doesn't prove that the server is down.

If you prefer a browser, there is [Dig in the Google Admin Toolbox](https://toolbox.googleapps.com/apps/dig/#MX/).

### Common problems

| What you see                                    | Likely cause                                                    |
| ----------------------------------------------- | --------------------------------------------------------------- |
| No mail arrives at all                          | No MX, wrong Host field, or the wrong DNS panel                 |
| Some mail arrives, some doesn't                 | An old provider's MX is still there, or an MX points to a CNAME |
| `dig` shows the domain twice in the name        | The dot at the end is missing in the panel                      |
| The sender gets "Host or domain name not found" | The MX name has no A/AAAA record, or a typo                     |
| `550 5.1.1`                                     | The MX is fine, but there is no such mailbox                    |
| `550 5.7.1` or "relay access denied"            | The server behind the MX doesn't know your domain               |
| `556 5.1.10`                                    | The recipient's domain has a Null MX: it takes no mail          |
| Mail arrives, but what you send goes to spam    | Not an MX problem. Look at SPF, DKIM and DMARC                  |

## 15. Checklist, questions, glossary

The same things once more, short enough to keep beside you while you work.

### Before you change MX

- [ ] You are sure whether it is the root domain or a subdomain
- [ ] The current MX, SPF, DKIM and DMARC are written down
- [ ] Every mailbox and alias exists in the new place
- [ ] The TTL was lowered a day or two ago
- [ ] There is one SPF record, and it includes the new provider
- [ ] If you use MTA-STS, the policy file is updated

### After you change it

- [ ] `dig +short MX` shows only the new servers
- [ ] Every MX name has an A/AAAA record, and none is a CNAME
- [ ] Mail arrives from several outside addresses
- [ ] A reply goes out and doesn't land in spam
- [ ] The old account stays open for a few days

### Questions you may have

**Can I put an IP address in an MX record?**
No. Give `mx1.example.com` an A record with the IP, then use that name in the MX.

**Will my email stop if I move the website to another host?**
Not if you only change the A or CNAME record. Be careful if the new host asks you to change the **nameservers**. That moves your whole DNS, and you have to add MX, SPF and DKIM there again.

**If a subdomain has no MX, is the root domain's used?**
No. Every name stands alone. Without its own MX, the subdomain's own A/AAAA record is tried.

**Can I set an MX on `*.example.com`?**
Yes, that's a wildcard. But it doesn't apply to a subdomain that has any record of its own. Avoid it unless you need it.

**Can some addresses of a domain be at Google and others somewhere else?**
Not with MX, because MX never looks at the name before the `@`. All mail goes to one place first, and is forwarded or split (split delivery) from there.

### Small glossary

| Word                  | In one line                                        |
| --------------------- | -------------------------------------------------- |
| MX                    | Which server takes a domain's mail                 |
| Priority / Preference | Which one to try first; the smaller number wins    |
| Failover              | Going to the next server when one doesn't answer   |
| TTL                   | How long a DNS answer may be remembered            |
| Implicit MX           | Without an MX, the A/AAAA address is tried         |
| Null MX               | "This domain takes no mail"                        |
| Inbound route         | Incoming mail passed to your app through a webhook |
| Resolver              | The server that looks up DNS answers for you       |
| MTA-STS               | "Deliver to my MX with TLS only"                   |

## Closing

The whole post in one line: **MX says which door the mail goes to, and only the part after the `@` decides it.**

Keep that in mind and the rest falls into place. A smaller number is tried first. A subdomain has its own door. Trouble with the mail you send isn't about MX. And before you touch the MX of a working office, write the old one down.

If you spot a mistake or have something to add, let me know.

Next: [What is rcptTo? The full story of an email](/blog/rcpt-to-email-guide)

---

**Further reading:** [RFC 5321 (SMTP, section 5.1)](https://www.rfc-editor.org/rfc/rfc5321#section-5.1), [RFC 7505 (Null MX)](https://www.rfc-editor.org/rfc/rfc7505), [RFC 2181 (DNS clarifications)](https://www.rfc-editor.org/rfc/rfc2181), [MX setup for Google Workspace](https://support.google.com/a/answer/174125), [Cloudflare's guide to email issues](https://developers.cloudflare.com/dns/troubleshooting/email-issues/)
