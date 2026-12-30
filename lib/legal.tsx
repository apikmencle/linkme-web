export function Legal({ title, sections }: { title: string; sections: [string, string][] }) {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 px-5 py-10">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="text-xs opacity-60">Berlaku sejak 30 Desember 2026</p>
      {sections.map(([heading, text]) => (
        <section key={heading}>
          <h2 className="font-semibold">{heading}</h2>
          <p className="text-sm opacity-80">{text}</p>
        </section>
      ))}
      <section>
        <h2 className="font-semibold">Kontak</h2>
        <p className="text-sm opacity-80">
          {email ? <a href={`mailto:${email}`} className="underline">{email}</a> : 'Email kontak belum diatur.'}
        </p>
      </section>
      <a href="/" className="text-sm underline">Kembali ke beranda</a>
    </main>
  )
}
