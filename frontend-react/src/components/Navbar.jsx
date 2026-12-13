import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { logoutUser } from '../api/client';
import { Menu, X, User, LogOut, ScanLine, History } from 'lucide-react';
import ThemeToggle from './ThemeToggle';

const LINKS = [
    { to: '/scan', label: 'Scan', Icon: ScanLine },
    { to: '/history', label: 'History', Icon: History },
    { to: '/profile', label: 'Profile', Icon: User },
];

const Navbar = ({ isAuthenticated, setIsAuthenticated }) => {
    const [isOpen, setIsOpen] = useState(false);
    const navigate = useNavigate();
    const { pathname } = useLocation();

    useEffect(() => setIsOpen(false), [pathname]);

    const handleLogout = async () => {
        await logoutUser();
        setIsAuthenticated(false);
        navigate('/');
    };

    const links = (
        <>
            {isAuthenticated ? (
                <>
                    {LINKS.map(({ to, label, Icon }) => (
                        <NavLink key={to} to={to} className="nav-link">
                            <Icon size={18} /> {label}
                        </NavLink>
                    ))}
                    <button type="button" onClick={handleLogout} className="nav-link">
                        <LogOut size={18} /> Logout
                    </button>
                </>
            ) : (
                <>
                    <NavLink to="/login" className="nav-link">Log in</NavLink>
                    <NavLink to="/signup" className="nav-link">Sign up</NavLink>
                </>
            )}
        </>
    );

    return (
        <nav className="glass-panel navbar">
            <div className="navbar-content">
                <Link to="/" className="navbar-brand">
                    <img src="/logo.png" alt="" />
                    <span>EcoScan AI</span>
                </Link>

                <div className="navbar-actions">
                    <div className="navbar-menu">{links}</div>
                    <ThemeToggle />
                    <button
                        type="button"
                        className="mobile-toggle icon-btn"
                        onClick={() => setIsOpen(!isOpen)}
                        aria-label={isOpen ? 'Close menu' : 'Open menu'}
                        aria-expanded={isOpen}
                    >
                        {isOpen ? <X /> : <Menu />}
                    </button>
                </div>
            </div>

            {isOpen && <div className="mobile-menu glass-panel">{links}</div>}
        </nav>
    );
};

export default Navbar;
