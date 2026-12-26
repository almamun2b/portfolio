import { LegalPage, LegalSection } from "@/components/layout/legal-page";
import { LEGAL_UPDATED } from "@/lib/legal";
import { pageMetadata } from "@/lib/metadata";
import { getProfile } from "@/server/modules/content/profile.service";

export const metadata = pageMetadata({
  title: "Privacy",
  description:
    "What this portfolio collects and why: the messages you send through the contact form, and no visitor accounts, analytics, or advertising trackers.",
  path: "/privacy-policy",
});

// Describe only what the site actually does. Update this page (and its date in
// lib/legal.ts) before adding analytics, email notifications, or anything that
// sets cookies. What a message stores: submitContactMessage() in
// server/modules/messages.

// Checked in dev: opening this page never waits (see (site)/layout.tsx).
export const instant = true;

export default async function PrivacyPage() {
  const profile = await getProfile();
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
            <strong>No analytics or advertising trackers.</strong> Visitors get
            no cookies and need no account. Fonts and scripts are served from
            this site, not from third-party CDNs.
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
