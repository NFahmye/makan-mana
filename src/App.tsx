import { NavLink, Outlet } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Today' },
  { to: '/nearby', label: 'Nearby' },
  { to: '/search', label: 'Search' },
  { to: '/me', label: 'Me' },
]

export default function App() {
  return (
    <div className="app">
      <main className="screen">
        <Outlet />
      </main>
      <nav className="tabs">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'}>
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
