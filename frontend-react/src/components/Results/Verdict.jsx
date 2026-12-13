import React, { useEffect, useState } from 'react';
import { Leaf, Heart, AlertTriangle, CheckCircle, Info } from 'lucide-react';

const scoreColor = (score) =>
    score >= 70 ? 'var(--color-safe)' : score >= 40 ? 'var(--color-warning)' : 'var(--color-danger)';

const CircularScore = ({ score, icon: Icon, label }) => {
    const radius = 38;
    const circumference = 2 * Math.PI * radius;
    const [offset, setOffset] = useState(circumference);

    useEffect(() => {
        const progress = Math.min(Math.max(score, 0), 100) / 100;
        const timer = setTimeout(() => setOffset(circumference * (1 - progress)), 100);
        return () => clearTimeout(timer);
    }, [score, circumference]);

    return (
        <div role="img" aria-label={`${label}: ${score} out of 100`}>
            <svg width="110" height="110" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--color-border)" strokeWidth="8" />
                <circle
                    cx="50" cy="50" r={radius} fill="none" stroke={scoreColor(score)} strokeWidth="8"
                    strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset}
                    transform="rotate(-90 50 50)" style={{ transition: 'stroke-dashoffset 1.2s ease' }}
                />
                <text x="50" y="52" textAnchor="middle" fontSize="24" fontWeight="800" fill="var(--color-text-main)">{score}</text>
                <text x="50" y="66" textAnchor="middle" fontSize="10" fill="var(--color-text-secondary)">/100</text>
            </svg>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px', color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
                <Icon size={14} /> {label}
            </div>
        </div>
    );
};

const Verdict = ({ verdict, healthScore, ecoScore, note }) => {
    // The stricter of the model's verdict and the health score wins.
    let level = healthScore >= 70 ? 0 : healthScore >= 40 ? 1 : 2;
    level = Math.max(level, { warning: 1, avoid: 2 }[verdict] || 0);
    const { text, color, Icon } = [
        { text: 'Safe to consume', color: 'var(--color-safe)', Icon: CheckCircle },
        { text: 'Consume with caution', color: 'var(--color-warning)', Icon: AlertTriangle },
        { text: 'Avoid / limit', color: 'var(--color-danger)', Icon: AlertTriangle },
    ][level];

    return (
        <div className="glass-panel verdict">
            <div className="verdict-banner" style={{ color }}>
                <Icon size={24} /> {text}
            </div>
            <div className="verdict-scores">
                <CircularScore score={healthScore} icon={Heart} label="Health Score" />
                <CircularScore score={ecoScore} icon={Leaf} label="Eco Score" />
            </div>
            {note && (
                <div className="verdict-note">
                    <Info size={18} style={{ flexShrink: 0, marginTop: '3px' }} />
                    <span>{note}</span>
                </div>
            )}
        </div>
    );
};

export default Verdict;
