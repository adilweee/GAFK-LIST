'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import ThemeToggle from '@/components/ThemeToggle';
import { canAccessAdmin } from '@/lib/permissions';

type NavProfile = { username: string; role: string; permissions?: string[] } | null;

export default function Nav({ profile }: { profile: NavProfile }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const primary = [['List', '/'], ['Leaderboard', '/leaderboard'], ['Search', '/search']];
  const extras = [
    ['Compare levels', '/compare'], ['List% records', '/list-percent'], ['Announcements', '/announcements'],
    ['Rules', '/rules'], ['Time Machine', '/time-machine'], ['Changelog', '/changelog'], ['Reports', '/report'], ['Legacy', '/legacy'],
    ...(canAccessAdmin(profile) ? [['Admin panel', '/admin']] : []),
    ...(profile ? [[`Profile · ${profile.username}`, `/users/${encodeURIComponent(profile.username)}`]] : [['Log in', '/login'], ['Register', '/register']]),
  ];
  return <header className="nav">
    <div className="navin">
      <Link className="logo" href="/"><b>GAFK LIST</b><small>Geometry Dash levels</small></Link>
      <nav className="links" aria-label="Main navigation">
        {primary.map(([label, href]) => <Link key={href} className={`nav__tab ${pathname === href ? 'active' : ''}`} href={href}>{label}</Link>)}
      </nav>
      <div className="nav__actions">
        <ThemeToggle />
        <Link className="nav__cta" href="/submit">Submit Record</Link>
        <button type="button" className="menu-toggle" aria-label="More navigation" aria-expanded={open} onClick={() => setOpen(!open)}><span/><span/><span/></button>
        <div className={`menu-popover ${open ? 'open' : ''}`}>{extras.map(([label, href]) => <Link href={href} key={href} onClick={() => setOpen(false)}>{label}</Link>)}</div>
      </div>
    </div>
  </header>;
}
