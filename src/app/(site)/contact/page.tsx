import { cn } from "cn";
import { Clock, Mail, MapPin, Phone, Share2 } from "lucide-react";
import type { ReactNode } from "react";
import { ContactCard } from "@/components/contact/contact-form";
import { SocialIcon } from "@/components/icons/social-icon";
import { Container } from "@/components/layout/container";
import { PageHero } from "@/components/layout/page-hero";
import { FaqList } from "@/components/sections/faq-list";
import { StatusPill } from "@/components/ui/badge";
import { pageMetadata } from "@/lib/metadata";
import {
  getFaq,
  getProfile,
  getSocials,
} from "@/server/modules/content/profile.service";

export const metadata = pageMetadata({
  title: "Contact",
  description:
    "Get in touch with Md Abdul Mamun about a full-time role or contract work: email, phone, or the contact form.",
  path: "/contact",
});

/** One way to reach me, in its own box: icon, label, value. */
function Method({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    // dt/dd must be the group's only children, so the icon sits inside the
    // dt, positioned into the left gutter.
    <div className="relative flex min-h-19 min-w-0 flex-col justify-center gap-0.5 rounded-2xl border border-border-strong bg-card py-3.5 pr-4 pl-19">
      <dt className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        <span
          aria-hidden="true"
          className="absolute top-1/2 left-4 grid size-11 -translate-y-1/2 place-items-center rounded-2xl bg-gradient-tile text-primary-strong"
        >
          {icon}
        </span>
        {label}
      </dt>
      <dd className="break-words text-foreground">{children}</dd>
    </div>
  );
}

const link =
  "inline-flex min-h-6 items-center rounded-sm font-medium hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

// Checked in dev: opening this page never waits (see (site)/layout.tsx).
export const instant = true;

export default async function ContactPage() {
  const [profile, socials, faq] = await Promise.all([
    getProfile(),
    getSocials(),
    getFaq(),
  ]);
  return (
    <>
      <PageHero
        path="contact"
        name="Contact"
        title="Let's build something"
        highlight="together"
        description="Tell me about the role or the project, and the best way to reach you."
      >
        {profile.availability.open ? (
          <StatusPill tone="success" className="self-start">
            {profile.availability.label}
          </StatusPill>
        ) : null}
      </PageHero>
      <Container className="grid grid-cols-1 gap-8 pb-12 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        {/* Both cards are grid items of one row, so they are always equally tall. */}
        <section
          aria-labelledby="form-title"
          className="flex flex-col rounded-3xl border border-border glass p-6 sm:p-8"
        >
          <ContactCard />
        </section>
        <section
          aria-labelledby="direct-title"
          className="flex flex-col rounded-3xl border border-border glass p-6 sm:p-8"
        >
          <h2
            id="direct-title"
            className="mb-6 font-display text-xl font-semibold"
          >
            Or reach me directly
          </h2>
          <dl className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <Method icon={<Mail className="size-5" />} label="Email">
              <a href={`mailto:${profile.email}`} className={link}>
                {profile.email}
              </a>
            </Method>
            <Method icon={<Phone className="size-5" />} label="Phone">
              <a href={profile.phone.href} className={link}>
                {profile.phone.display}
              </a>
            </Method>
            <Method icon={<MapPin className="size-5" />} label="Location">
              {profile.location}
            </Method>
            <Method icon={<Clock className="size-5" />} label="Timezone">
              {profile.timezone}
            </Method>
            <Method icon={<Share2 className="size-5" />} label="Social">
              <ul
                className="-ml-1 flex flex-wrap gap-x-3"
                aria-label="Social profiles"
              >
                {socials.map((social) => (
                  <li key={social.id}>
                    <a
                      href={social.href}
                      target="_blank"
                      rel="noreferrer"
                      className={cn(link, "gap-1.5 px-1 py-0.5")}
                    >
                      <SocialIcon id={social.id} />
                      {social.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </Method>
          </dl>
        </section>
        <div className="lg:col-span-2">
          <FaqList items={faq} titleId="faq-title" />
        </div>
      </Container>
    </>
  );
}
