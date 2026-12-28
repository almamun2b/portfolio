import { Fragment } from "react";
import { LegalPage, LegalSection } from "@/components/layout/legal-page";
import { PROVIDER_INFO } from "@/lib/assistant/models";
import { LEGAL_UPDATED } from "@/lib/legal";
import { pageMetadata } from "@/lib/metadata";
import { getModelCompanies } from "@/server/modules/ai-models/ai-models.reader";
import { getProfile } from "@/server/modules/content/profile.service";

export const metadata = pageMetadata({
  title: "Privacy",
  description:
    "What this portfolio collects and why: the messages you send, the questions you ask its assistant, and no visitor accounts, analytics, or advertising trackers.",
  path: "/privacy-policy",
});

// Describe only what the site actually does. Update this page (and its date in
// lib/legal.ts) before adding analytics, email notifications, or anything that
// sets cookies. What a message stores: submitContactMessage() in
// server/modules/messages. What a question stores: ask() in
// server/modules/assistant/assistant.service.ts. Who answers it: Settings › AI
// models, read by getModelCompanies().

// Checked in dev: opening this page never waits (see (site)/layout.tsx).
export const instant = true;

export default async function PrivacyPage() {
  const [profile, companies] = await Promise.all([
    getProfile(),
    getModelCompanies(),
  ]);
  const email = <a href={`mailto:${profile.email}`}>{profile.email}</a>;
  return (
    <LegalPage
      path="privacy-policy"
      name="Privacy policy"
      title="Privacy"
      highlight="policy"
      description="This is a personal portfolio. It collects as little as it can, and this page lists all of it."
      updated={LEGAL_UPDATED["privacy-policy"]}
    >
      <LegalSection title="Who runs this site">
        <p>
          This site is the portfolio of {profile.name}, a software engineer
          based in {profile.location}. Questions about this policy go to {email}
          .
        </p>
      </LegalSection>

      <LegalSection title="What the site collects">
        <ul>
          <li>
            <strong>Messages you send.</strong> When you submit the contact
            form, the site stores your name, email address, subject, and
            message, with the date, your IP address, and your browser&apos;s
            name and version. The last two are there to stop spam.
          </li>
          <li>
            <strong>Questions to the assistant.</strong> When the site shows an
            AI assistant and you ask it something, the site stores your question
            and the answer, with the time and your thumbs up or down. Your name
            and IP address are not stored with it. More about it below.
          </li>
          <li>
            <strong>No analytics or advertising trackers.</strong> You need no
            account, and you get no cookie unless you ask the assistant
            something. Fonts and scripts are served from this site, not from
            third-party CDNs.
          </li>
          <li>
            <strong>A few preferences in your browser.</strong> Your theme
            choice (light or dark), your animation preference if you pause
            animations, and the blog language you pick are kept in your
            browser&apos;s local storage. They never leave your device; clear
            your site data to remove them.
          </li>
          <li>
            <strong>Players in blog posts.</strong> A post can show a YouTube or
            Vimeo video, or a picture from another website. Your browser then
            loads it from that site, which sees your request.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="The AI assistant">
        <p>
          Answers are written by an AI model. Your question, the last few
          questions and answers of the conversation, and matching text from this
          site are sent to{" "}
          {companies.length === 0
            ? "the company whose model answers"
            : companies.map((provider, i) => (
                <Fragment key={provider}>
                  {i === 0 ? null : i === companies.length - 1 ? " and " : ", "}
                  <a
                    href={PROVIDER_INFO[provider].policyUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {PROVIDER_INFO[provider].maker}
                  </a>
                </Fragment>
              ))}
          {companies.includes("openrouter")
            ? ", and OpenRouter passes them on to the company that runs the model"
            : null}
          . Such a company may use what it gets to improve its products, so
          please don&apos;t write anything private or confidential.
        </p>
        <p>
          Your first question sets one cookie, <code>portfolio-chat</code>. It
          holds a random key that shows your browser its own conversation again,
          and nothing else. The conversation is deleted 30 days after your last
          question, or right away with the bin button in the chat window. Until
          then I can read it, to see what the site should explain better.
        </p>
        <p>
          To stop abuse, the site counts questions under a scrambled form of
          your IP address, from which the address can&apos;t be read. The
          assistant can be wrong; what counts is what I tell you myself. It
          never sends a message for you: it can only fill in the contact form,
          which you read and send.
        </p>
      </LegalSection>

      <LegalSection title="Hosting">
        <p>
          The site is hosted on Vercel. Like any web host, Vercel processes
          standard request data, such as your IP address, browser, and the pages
          requested, to deliver the site and protect it from abuse. See{" "}
          <a
            href="https://vercel.com/legal/privacy-policy"
            target="_blank"
            rel="noreferrer"
          >
            Vercel&apos;s privacy policy
          </a>
          .
        </p>
      </LegalSection>

      <LegalSection title="When you contact me">
        <p>
          Whether you use the form, email, or WhatsApp, I use what you send only
          to reply and to discuss the role or project you wrote about. I
          don&apos;t sell it, share it, or add you to a mailing list. Messages
          from the form stay in this site&apos;s database, behind my admin
          sign-in, until I delete them.
        </p>
        <p>
          Ask at {email} and I&apos;ll send you a copy of what I have or delete
          it.
        </p>
      </LegalSection>

      <LegalSection title="Other sites">
        <p>
          Links to GitHub, LinkedIn, X, WhatsApp, and live project demos take
          you to sites with their own privacy policies. Live demos are separate
          apps; read their own notices before signing up to one.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>
          If the site starts collecting anything new, this page will say so
          first, and the date at the top will change.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
