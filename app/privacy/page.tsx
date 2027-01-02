import { Legal } from '../../lib/legal'

export default function Privacy() {
  return (
    <Legal
      title="Kebijakan Privasi"
      sections={[
        ['Data akun', 'Jika masuk dengan Google, kami menyimpan data profil dasar dari Google, seperti alamat email, nama, dan foto. Jika mendaftar dengan email, kami menyimpan alamat email dan password dalam bentuk hash. API key juga hanya disimpan dalam bentuk hash. Sesi masuk disimpan di browser Anda. Untuk tamu, sebuah cookie menyimpan jumlah link gratis yang sudah dipakai.'],
        ['Data link', 'Kami menyimpan URL tujuan, kode link, masa berlaku, dan laporan yang dikirim. Password link disimpan dalam bentuk hash. Link kedaluwarsa tidak lagi dialihkan, tetapi datanya masih tersimpan.'],
        ['Data klik', 'Waktu klik, domain perujuk, negara, perkiraan kota, jenis perangkat, sistem operasi, browser, dan bahasa. Pemilik link dapat melihatnya. Kota, sistem operasi, browser, dan bahasa dihapus setelah 90 hari. Alamat IP mentah tidak disimpan di database kami; untuk membatasi penyalahgunaan hanya disimpan hash-nya. Penyedia hosting dapat mencatat IP di log server.'],
        ['Pihak ketiga', 'Vercel (hosting), Supabase (database dan login), Cloudflare Turnstile (anti-bot), cdnjs (ikon), Resend (pengiriman email akun), serta Google (login dan Safe Browsing, yang menerima URL tujuan untuk diperiksa).'],
        ['Penghapusan', 'Menghapus link di dashboard juga menghapus data kliknya. Akun beserta semua link dapat dihapus dari menu Pengaturan. Akun yang memiliki link diblokir dihapus lewat permintaan email.'],
      ]}
    />
  )
}
