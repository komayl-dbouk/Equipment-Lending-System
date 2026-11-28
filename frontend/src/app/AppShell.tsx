import { NavLink, Outlet, useLocation } from 'react-router';
import { useEffect, useRef } from 'react';

const navigation = [
  { to: '/overview', label: 'Overview', icon: '⌂' },
  { to: '/equipment', label: 'Equipment', icon: '▣' },
  { to: '/students', label: 'Students', icon: '◉' },
  { to: '/loans', label: 'Loans', icon: '↗' }
];

function Navigation({ className }: { className: string }) {
  return <nav className={className} aria-label="Primary navigation">
    {navigation.map((item) => <NavLink key={item.to} to={item.to} className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
      <span aria-hidden="true">{item.icon}</span><span>{item.label}</span>
    </NavLink>)}
  </nav>;
}

export function AppShell() {
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => { mainRef.current?.focus(); }, [location.pathname]);
  return <div className="app-shell">
    <aside className="sidebar"><a className="brand" href="/overview">Equipment<br />Lending</a><Navigation className="sidebar-nav" /><p className="sidebar-note">Staff workspace<br />Foundation in progress</p></aside>
    <main ref={mainRef} className="page-content" tabIndex={-1}><a className="skip-link" href="#content">Skip to content</a><div id="content"><Outlet /></div></main>
    <Navigation className="bottom-nav" />
  </div>;
}
