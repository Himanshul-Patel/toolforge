import { NavLink } from 'react-router-dom';

export default function Navbar() {
  return (
    <nav style={{ display: 'flex', gap: '1rem', padding: '1rem', borderBottom: '1px solid #ccc' }}>
      <strong>Tool Forge</strong>
      <NavLink to="/" end>Home</NavLink>
      <NavLink to="/json">JSON Formatter</NavLink>
      <NavLink to="/base64">Base64</NavLink>
      <NavLink to="/diff">Diff Checker</NavLink>
    </nav>
  );
}
