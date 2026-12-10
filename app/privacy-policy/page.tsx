import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy | OneClick Social Studio",
  description:
    "Privacy Policy and data handling details for OneClick Social Studio.",
};

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans">
      <header className="border-b border-zinc-800/80 bg-zinc-950/90">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="text-sm font-semibold text-zinc-100 hover:text-indigo-400 transition"
          >
            ← Back to OneClick Social Studio
          </Link>
          <span className="text-xs text-zinc-500">Last updated: December 10, 2026</span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-8">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
            Privacy Policy
          </h1>
          <p className="text-sm text-zinc-400">
            OneClick Social Studio (&ldquo;the App&rdquo;) lets you authenticate your
            Instagram, Facebook, and X (Twitter) accounts and publish content directly
            to those platforms. This policy explains what information is processed and
            how you can remove it at any time.
          </p>
        </div>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 space-y-3">
          <h2 className="text-base font-semibold text-zinc-100">
            1. Information We Process
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-zinc-300">
            <li>
              <strong>Connected Social Account Data:</strong> When you log in via
              Meta (Facebook / Instagram) or X OAuth 2.0, or verify an access token,
              the App receives your platform account ID, display name, username/handle,
              profile picture URL, and OAuth access/refresh tokens.
            </li>
            <li>
              <strong>Post Content &amp; Media:</strong> Text captions, images, and
              videos you compose or upload are sent directly to the official platform
              APIs you select when you click Post.
            </li>
            <li>
              <strong>Optional AI Provider Keys:</strong> If you add an OpenAI or
              Google Gemini API key in AI Keys settings, it is saved only in your
              browser&apos;s <code className="text-indigo-300">localStorage</code> and
              forwarded only when you request AI text or image generation.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 space-y-3">
          <h2 className="text-base font-semibold text-zinc-100">
            2. How Data Is Stored &amp; Used
          </h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-zinc-300">
            <li>
              Social OAuth tokens and optional OAuth App credentials are stored in
              AES-256-GCM encrypted, <code className="text-indigo-300">httpOnly</code>{" "}
              cookies in your own browser session—not in an external third-party
              database.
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

        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 space-y-3">
          <h2 className="text-base font-semibold text-zinc-100">
            3. Temporary Media Hosting
          </h2>
          <p className="text-sm text-zinc-300">
            When the App is hosted on a public HTTPS origin and you publish an
            uploaded or AI-generated image to Instagram, the image may be held
            temporarily in server memory for up to 15 minutes so Meta&apos;s servers
            can fetch the <code className="text-indigo-300">image_url</code>, after
            which it expires automatically.
          </p>
        </section>

        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 space-y-3">
          <h2 className="text-base font-semibold text-zinc-100">
            4. Data Deletion &amp; Revoking Access
          </h2>
          <p className="text-sm text-zinc-300">
            You can disconnect any platform and delete its stored session token at
            any time by clicking <strong>Log out</strong> in the{" "}
            <strong>Account Login Pane</strong>, or by clearing cookies and site data
            in your browser. You may also revoke app permissions directly from your
            Facebook, Instagram, or X account security settings.
          </p>
        </section>
      </main>
    </div>
  );
}
