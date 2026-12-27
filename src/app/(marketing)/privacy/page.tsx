export default function PrivacyPage() {
  return (
    <section className="mx-auto max-w-3xl px-4 sm:px-6 py-16 space-y-6">
      <div className="eyebrow">Legal · LostGit Solutions</div>
      <h1 className="headline text-4xl">Privacy Policy</h1>
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
        Draft Policy — Requires legal counsel review before general public commercial availability.
      </div>
      <p className="text-sm text-muted-foreground leading-relaxed">
        LostGit Native Studio separates platform workspace storage from customer-owned mobile application backends.
        In local/sandbox deployments, schemas and drafts persist in browser IndexedDB/localStorage without external telemetry.
      </p>
      <div className="rounded-2xl border border-border bg-card p-6 space-y-3 text-sm text-muted-foreground">
        <h2 className="text-base font-semibold text-foreground">Data isolation &amp; handling principles</h2>
        <p>1. Authentication sessions use Supabase Auth cookies or isolated local workspace profiles; plaintext passwords are never stored in browser storage.</p>
        <p>2. Customer backend credentials, AI keys, and webhook signing secrets are restricted to server/Edge routes and scrubbed from project snapshots and logs.</p>
        <p>3. Workspace projects, versions, collaboration records, and build artifacts enforce Row Level Security and private storage bucket policies.</p>
      </div>
    </section>
  );
}
