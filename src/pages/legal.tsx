import { Link } from "react-router";

import { ThemeToggle } from "@/components/theme-toggle";
import { usePageTitle } from "@/lib/page-title";

function LegalLayout({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  usePageTitle(title);
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-2">
          <Link to="/login" className="text-sm font-medium underline-offset-4 hover:underline">
            ← Back to sign in
          </Link>
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-10 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_p]:leading-relaxed [&_section]:space-y-2">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Last updated {updated}</p>
        </div>
        {children}
      </main>
    </div>
  );
}

export function PrivacyPage() {
  return (
    <LegalLayout title="Privacy notice" updated="2 December 2026">
      <p>
        This is a laundromat management system: an attendant records wash and dry jobs, takes
        payment and reads daily reports. This page says what it keeps and why.
      </p>
      <section>
        <h2>What is stored</h2>
        <ul>
          <li>Staff accounts: email address, display name and role (attendant or admin).</li>
          <li>
            Customers on a ticket: a name and a phone number, so a finished job can be matched to
            its owner.
          </li>
          <li>
            Jobs and payments: machine, price, time, payment method and reference number, who
            recorded it.
          </li>
          <li>
            An audit trail of changes such as voids, halts and machine outages, with who made them.
          </li>
        </ul>
      </section>
      <section>
        <h2>What is not stored</h2>
        <p>
          No card numbers, no advertising or tracking cookies and no third-party analytics. Your
          browser keeps a sign-in session and your light or dark choice in its local storage, which
          the app needs to work. Nothing is sent to advertisers.
        </p>
      </section>
      <section>
        <h2>Where it lives and who sees it</h2>
        <p>
          Data sits in a Supabase (Postgres) database. Attendants see jobs on the floor and today's
          list; only admins see reports, prices, users and settings. Access rules are enforced by
          the database itself.
        </p>
      </section>
      <section>
        <h2>The public demo</h2>
        <p>
          The demo instance holds invented customers, phone numbers and sales. Please do not enter
          real personal data into it.
        </p>
      </section>
      <section>
        <h2>For a real shop</h2>
        <p>
          A business that runs its own copy owns its database and is the party responsible for the
          data in it. It should replace this notice with its own details, including how customers
          can ask to see or delete their information, in line with the law where it operates (in the
          Philippines, the Data Privacy Act of 2012). This notice is a plain description of the
          software, not legal advice.
        </p>
      </section>
    </LegalLayout>
  );
}

export function TermsPage() {
  return (
    <LegalLayout title="Terms of use" updated="2 December 2026">
      <p>These terms cover use of this application, including the public demo.</p>
      <section>
        <h2>Accounts</h2>
        <p>
          Accounts are created by an admin. Keep your password to yourself; actions taken with your
          account are recorded under your name.
        </p>
      </section>
      <section>
        <h2>Use</h2>
        <ul>
          <li>Use the app only for running the shop it is set up for, or to look at the demo.</li>
          <li>
            Do not try to bypass access rules, overload the service or read data you are not given
            access to.
          </li>
          <li>Voids, halts and machine overrides require an admin's approval and are logged.</li>
        </ul>
      </section>
      <section>
        <h2>The demo</h2>
        <p>
          Demo data is fictional and may be reset or removed at any time without notice. Nothing in
          it is a real sale, price or customer.
        </p>
      </section>
      <section>
        <h2>No warranty</h2>
        <p>
          The software is provided as is. Daily figures, utility costs and margins are estimates to
          help run a shop, not accounting or tax records. The people running a deployment are
          responsible for checking them.
        </p>
      </section>
      <section>
        <h2>Changes</h2>
        <p>These terms may be updated; the date at the top shows the latest version.</p>
      </section>
    </LegalLayout>
  );
}
