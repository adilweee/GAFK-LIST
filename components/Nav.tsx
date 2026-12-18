import Link from 'next/link';
import ThemeToggle from '@/components/ThemeToggle';

type NavProfile = { username: string; role: string } | null;

export default function Nav({ profile }: { profile: NavProfile }) {
  return <nav className="nav"><div className="navin">
    <Link className="logo" href="/">GAFK LIST</Link>
    <div className="spacer" />
    <div className="links">
      <Link href="/">List</Link>
      <Link href="/leaderboard">Leaderboard</Link>
      <Link href="/submit">Submit</Link>
      <Link href="/legacy">Legacy</Link>
      {profile ? <>
        <Link href={`/users/${encodeURIComponent(profile.username)}`}>Profile</Link>
        {['owner', 'moderator'].includes(profile.role) && <Link href="/admin">Admin</Link>}
      </> : <>
        <Link href="/login">Login</Link>
        <Link href="/register">Register</Link>
      </>}
      <ThemeToggle />
    </div>
  </div></nav>;
}
