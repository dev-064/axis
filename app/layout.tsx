import type { Metadata, Viewport } from 'next'
import './globals.css'
import { ThemeScript } from '@/components/theme-script'
import { Runtime } from '@/components/runtime'

export const metadata: Metadata = {
  title: { default: 'Axis', template: '%s · Axis' },
  description: 'One screen. One queue. One proof gate.',
  applicationName: 'Axis',
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Axis' },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0e0c09',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>
        <div className="ambient" aria-hidden>
          <span className="ambient-orb orb-a" />
          <span className="ambient-orb orb-b" />
          <span className="ambient-orb orb-c" />
          <span className="ambient-grain" />
        </div>
        {children}
        <Runtime />
      </body>
    </html>
  )
}
