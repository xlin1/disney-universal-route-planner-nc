import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, Geist } from 'next/font/google'
import './globals.css'

const heading = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-heading' })
const body = Geist({ subsets: ['latin'], variable: '--font-body' })

export const metadata: Metadata = {
  title: 'Queue Compass | Live wait times and ride routes for Universal and Disney',
  description:
    'Live theme park wait times for Universal and Disneyland. Check off the rides you want and get the fastest order to ride them.',
}

export const viewport: Viewport = {
  themeColor: '#fffaec',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable} bg-background`}>
      <body className="font-sans antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
