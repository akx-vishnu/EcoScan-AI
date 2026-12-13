import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { signupUser } from '../api/client';
import AnimatedCard from '../components/AnimatedCard';
import PasswordField from '../components/PasswordField';

const Signup = ({ setIsAuthenticated }) => {
    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const result = await signupUser(username, email, password);
        setLoading(false);

        if (result.success) {
            setIsAuthenticated(true);
            // New accounts set allergies and diet first, so the first scan is personal.
            navigate('/profile');
        } else {
            setError(result.message);
        }
    };

    return (
        <div className="auth-container">
            <AnimatedCard title="Create account">
                <form onSubmit={handleSubmit}>
                    {error && <div className="error-message" role="alert">{error}</div>}

                    <div className="form-group">
                        <label htmlFor="username">Username</label>
                        <input
                            id="username" type="text" className="input-field" autoComplete="username"
                            autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} required
                        />
                    </div>
                    <div className="form-group">
                        <label htmlFor="email">Email</label>
                        <input
                            id="email" type="email" className="input-field" autoComplete="email"
                            value={email} onChange={(e) => setEmail(e.target.value)} required
                        />
                    </div>
                    <PasswordField
                        autoComplete="new-password" minLength={8} hint="At least 8 characters"
                        value={password} onChange={(e) => setPassword(e.target.value)}
                    />

                    <button type="submit" className="btn-primary full-width" disabled={loading}>
                        {loading ? 'Creating account...' : 'Sign up'}
                    </button>
                </form>

                <p className="auth-link">
                    Already have an account? <Link to="/login">Log in</Link>
                </p>
            </AnimatedCard>
        </div>
    );
};

export default Signup;
