import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import AnimatedCard from '../components/AnimatedCard';
import PasswordField from '../components/PasswordField';

const Login = ({ setIsAuthenticated, handleLogin }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const result = await handleLogin(username, password);
        setLoading(false);

        if (result.success) {
            setIsAuthenticated(true);
            navigate('/scan');
        } else {
            setError(result.message);
        }
    };

    return (
        <div className="auth-container">
            <AnimatedCard title="Welcome back">
                <form onSubmit={handleSubmit}>
                    {error && <div className="error-message" role="alert">{error}</div>}

                    <div className="form-group">
                        <label htmlFor="username">Username</label>
                        <input
                            id="username" type="text" className="input-field" autoComplete="username"
                            autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} required
                        />
                    </div>
                    <PasswordField autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />

                    <button type="submit" className="btn-primary full-width" disabled={loading}>
                        {loading ? 'Logging in...' : 'Log in'}
                    </button>
                </form>

                <p className="auth-link">
                    Don't have an account? <Link to="/signup">Sign up</Link>
                </p>
            </AnimatedCard>
        </div>
    );
};

export default Login;
