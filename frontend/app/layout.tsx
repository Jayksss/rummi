import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'Rummikub Club · 나만의 게임 테이블', description: '가볍게 시작하는 루미큐브, AI와 함께하는 나만의 게임 테이블' };
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) { return <html lang="ko"><body>{children}</body></html>; }
