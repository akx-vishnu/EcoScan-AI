import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getHistory, clearHistory } from '../api/client';
import { Calendar, Leaf, Heart, Trash2, ScanLine, ChevronRight } from 'lucide-react';
import Loader from '../components/Loader';

const scoreColor = (score) =>
    score >= 70 ? 'var(--color-safe)' : score >= 40 ? 'var(--color-warning)' : 'var(--color-danger)';

const History = () => {
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        getHistory().then(result => {
            if (result.success) setHistory(result.data);
            else setError('Could not load your history. Please refresh.');
            setLoading(false);
        });
    }, []);

    const handleClearHistory = async () => {
        if (!window.confirm('Clear your entire scan history? This cannot be undone.')) return;
        const result = await clearHistory();
        if (result.success) setHistory([]);
        else setError('Could not clear the history. Please try again.');
    };

    if (loading) return <Loader text="Loading history..." />;

    return (
        <div className="results-container">
            <div className="flex-between mb-3" style={{ flexWrap: 'wrap', gap: '12px' }}>
                <h1 style={{ margin: 0 }}>Scan History</h1>
                {history.length > 0 && (
                    <button type="button" onClick={handleClearHistory} className="btn-secondary btn-danger">
                        <Trash2 size={16} /> Clear
                    </button>
                )}
            </div>

            {error && <div className="error-message" role="alert">{error}</div>}

            {!error && history.length === 0 ? (
                <div className="glass-panel section text-center">
                    <p>You haven't scanned any products yet.</p>
                    <Link to="/scan" className="btn-primary"><ScanLine size={18} /> Scan your first product</Link>
                </div>
            ) : (
                <div className="flex-column gap-4">
                    {history.map((item) => (
                        <Link key={item.id} to={`/results/${item.id}`} className="glass-panel history-card">
                            <img src={item.image} alt="" loading="lazy" />
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <h3>{item.productName}</h3>
                                <div className="history-meta">
                                    <span><Heart size={15} color={scoreColor(item.healthScore)} /> Health {item.healthScore}</span>
                                    <span><Leaf size={15} color={scoreColor(item.ecoScore)} /> Eco {item.ecoScore}</span>
                                    <span className="hint" style={{ margin: 0 }}>
                                        <Calendar size={13} /> {new Date(item.timestamp).toLocaleDateString()}
                                    </span>
                                </div>
                            </div>
                            <ChevronRight size={20} />
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
};

export default History;
