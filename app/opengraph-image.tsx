import { ImageResponse } from 'next/og'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'PixyURL - Pendekkan Link'

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 96, background: '#2457f5', color: '#fff' }}>
        <div style={{ fontSize: 44 }}>PixyURL</div>
        <div style={{ fontSize: 96, marginTop: 24 }}>Link panjang?</div>
        <div style={{ fontSize: 96, color: '#c8f53c' }}>Jadi ringkas.</div>
      </div>
    ),
    size,
  )
}
