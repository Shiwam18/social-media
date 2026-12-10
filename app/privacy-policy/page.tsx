import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | Onepost",
  description: "Privacy Policy and data handling details for Onepost.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#F5F3EE] text-[#141413] font-sans">
      <header className="border-b border-[#E6E2D8] bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#141413] hover:text-[#6D08DF] transition"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#6D08DF]">
              <span className="h-2 w-2 rounded-full bg-white" />
            </span>
            <span>← Back to Onepost</span>
          </Link>
          <span className="text-xs text-[#6E6B64]">Last updated: December 10, 2026</span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-[#141413]">
            Privacy Policy
          </h1>
          <p className="text-sm text-[#64625D]">
            Onepost (&ldquo;the App&rdquo;) lets you authenticate your Instagram,
            Facebook, and X accounts and publish content directly to those
            platforms. This policy explains what information is processed and how
            you can remove it at any time.
          </p>
        </div>

        <section className="rounded-2xl border border-[#E6E2D8] bg-white p-6 space-y-3 shadow-[0_1px_3px_rgba(20,20,19,0.04)]">
          <h2 className="text-base font-bold text-[#141413]">
            1. Information We Process
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-[#52504B]">
            <li>
              <strong className="text-[#141413]">Connected Social Account Data:</strong>{" "}
              When you log in via Meta (Facebook / Instagram) or X OAuth 2.0, or
              verify an access token, the App receives your platform account ID,
              display name, username/handle, profile picture URL, and OAuth
              access/refresh tokens.
            </li>
            <li>
              <strong className="text-[#141413]">Post Content &amp; Media:</strong>{" "}
              Text captions, images, and videos you compose or upload are sent
              directly to the official platform APIs you select when you publish.
            </li>
            <li>
              <strong className="text-[#141413]">Optional AI Provider Keys:</strong>{" "}
              If you add an OpenAI or Google Gemini API key in AI Keys settings, it
              is saved only in your browser&apos;s{" "}
              <code className="text-[#6D08DF] font-mono text-xs">localStorage</code>{" "}
              and forwarded only when you request AI text or image generation.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-[#E6E2D8] bg-white p-6 space-y-3 shadow-[0_1px_3px_rgba(20,20,19,0.04)]">
          <h2 className="text-base font-bold text-[#141413]">
            2. How Data Is Stored &amp; Used
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-[#52504B]">
            <li>
              Social OAuth tokens are encrypted with AES-256-GCM and scoped to
              your <code className="text-[#6D08DF] font-mono text-xs">httpOnly</code>{" "}
              session (stored in Neon PostgreSQL when configured, or in encrypted
              session cookies).
            </li>
            <li>
              Your credentials and post payloads are used solely to verify your
              connected accounts and publish the posts you explicitly submit to
              Instagram Graph API, Facebook Graph API, and X API v2.
            </li>
            <li>
              We do not sell, rent, or share your account data or tokens with
              advertisers or data brokers.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-[#E6E2D8] bg-white p-6 space-y-3 shadow-[0_1px_3px_rgba(20,20,19,0.04)]">
          <h2 className="text-base font-bold text-[#141413]">
            3. Temporary Media Hosting
          </h2>
          <p className="text-sm text-[#52504B]">
            When the App is hosted on a public HTTPS origin and you publish an
            uploaded or AI-generated image to Instagram, the image may be held
            temporarily (for up to 60 minutes) so Meta&apos;s servers can fetch the{" "}
            <code className="text-[#6D08DF] font-mono text-xs">image_url</code>,
            after which it expires automatically.
          </p>
        </section>

        <section className="rounded-2xl border border-[#E6E2D8] bg-white p-6 space-y-3 shadow-[0_1px_3px_rgba(20,20,19,0.04)]">
          <h2 className="text-base font-bold text-[#141413]">
            4. Data Deletion &amp; Revoking Access
          </h2>
          <p className="text-sm text-[#52504B]">
            You can disconnect any platform and delete its stored session token at
            any time by clicking <strong className="text-[#141413]">Log out</strong>{" "}
            in the <strong className="text-[#141413]">Connected accounts</strong>{" "}
            pane, or by clearing cookies and site data in your browser. You may
            also revoke app permissions directly from your Facebook, Instagram, or X
            account security settings.
          </p>
        </section>
      </main>
    </div>
  );
}
