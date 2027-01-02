import { Legal } from '../../lib/legal'

export default function Terms() {
  return (
    <Legal
      title="Ketentuan Layanan"
      sections={[
        ['Layanan', 'PixyURL adalah layanan pemendek link gratis dan non-komersial. Dengan memakainya, Anda menyetujui ketentuan ini.'],
        ['Yang dilarang', 'Phishing, penipuan, malware, spam, konten ilegal, konten pornografi atau dewasa, umpan grup atau video viral yang menipu, eksploitasi anak, ujaran kebencian, pelanggaran hak cipta, dan menyamarkan tujuan link untuk mengelabui orang.'],
        ['Tindakan kami', 'Link atau akun yang melanggar dapat diblokir atau dihapus tanpa pemberitahuan.'],
        ['Tanggung jawab', 'Anda bertanggung jawab atas link yang Anda buat. Tujuan link adalah situs pihak lain di luar kendali kami.'],
        ['Jaminan', 'Layanan disediakan apa adanya, dapat berubah atau berhenti. Pemeriksaan keamanan memakai Google Safe Browsing dan tidak menjamin setiap link aman.'],
      ]}
    />
  )
}
