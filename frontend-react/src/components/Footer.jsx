import React from 'react';
import { Github } from 'lucide-react';

const Footer = () => {
    return (
        <footer className="footer">
            <p>&copy; {new Date().getFullYear()} EcoScan AI</p>
            <p className="footer-credit">
                <span>
                    Built by{' '}
                    <a href="https://akshajvnair.vercel.app" target="_blank" rel="noopener noreferrer">
                        Akshaj V Nair
                    </a>
                </span>
                <a href="https://github.com/akx-vishnu" target="_blank" rel="noopener noreferrer"
                    aria-label="akx-vishnu on GitHub">
                    <Github size={18} aria-hidden="true" /> akx-vishnu
                </a>
            </p>
        </footer>
    );
};

export default Footer;
