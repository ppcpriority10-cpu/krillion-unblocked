import type { Metadata } from "next";
import { ContactForm } from "./ContactForm";
import { P } from "@/components/site/Copy";
import { SITE } from "@/lib/site";

const TITLE = "Contact — Krillion Unblocked";
const DESCRIPTION = "Contact the Krillion Unblocked team: feedback, prompt ideas, estimation questions, bug reports and advertising enquiries.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/contact" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: `${SITE.url}/contact`,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.jpg"],
  }
};

export default function ContactPage() {
  return (
    <div className="ku-page-enter mx-auto max-w-5xl px-4 py-10">
      <header className="max-w-3xl">
        <p className="ku-eyebrow">
          Contact
        </p>
        <h1 className="mt-3 ku-h1">
          Get in touch
        </h1>
        <P>
          Prompt ideas, estimation questions, bug reports, kind words — all welcome, and
          all read by a person, not a queue. The fastest route is email at{" "}
          <a className="font-semibold text-steel hover:underline" href={`mailto:${SITE.email}`}>
            {SITE.email}
          </a>
          , or use the form below. If your message is about the official Krillion game at
          krillion.io — its account, its $5 Unlimited unlock, or a score there — we
          cannot help with that: this site is independent, and we have no access to it.
        </P>
      </header>

      <div className="mt-8 max-w-2xl">
        <ContactForm email={SITE.email} />
      </div>

      <div className="mt-10 max-w-2xl rounded-xl border border-border bg-muted/40 p-6 shadow-sm">
        <h2 className="font-serif text-lg font-bold text-foreground">Before you write</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>
            Prompt ideas: include the prompt and 5–10 example answers, roughly ordered from
            most to least popular — that ordering is what lets us grade the prompt into
            tiers without a round of follow-up questions.
          </li>
          <li>
            Missing answers: send the exact prompt as it appeared, the answer you typed,
            and one line on why it fits. A correct answer is graded into a tier and added
            to the bank; a common misconception is not added, even if it feels right.
          </li>
          <li>
            Bug reports: which game, which device and browser, and what you expected to
            happen. A screenshot of the exact screen helps more than a long description.
          </li>
          <li>
            Score disputes: the tier table on each game page explains the call — and yes,
            &ldquo;Too Clever&rdquo; hurts us too.
          </li>
          <li>
            Advertising enquiries: say where you found the site and what you would like
            to place; the advertising slots on the site are clearly labelled.
          </li>
        </ul>
      </div>
    </div>
  );
}
