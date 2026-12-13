import React from 'react';
import { Check, AlertCircle } from 'lucide-react';

const List = ({ title, items, Icon, color }) => (
    <>
        <h3>{title}</h3>
        <ul className="point-list">
            {items.map((text, i) => (
                <li key={i}><Icon size={18} color={color} /> <span>{text}</span></li>
            ))}
        </ul>
    </>
);

const RiskChecklist = ({ benefits = [], notes = [] }) => {
    if (!benefits.length && !notes.length) return null;

    return (
        <div className="glass-panel section">
            {notes.length > 0 && <List title="Things to note" items={notes} Icon={AlertCircle} color="var(--color-warning)" />}
            {benefits.length > 0 && <List title="Benefits" items={benefits} Icon={Check} color="var(--color-safe)" />}
        </div>
    );
};

export default RiskChecklist;
