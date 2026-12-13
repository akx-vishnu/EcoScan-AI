import React, { useState, useEffect } from 'react';
import { getProfile, updateProfile } from '../api/client';
import AnimatedCard from '../components/AnimatedCard';
import Loader from '../components/Loader';
import { User, Heart, AlertTriangle, Utensils, Ban } from 'lucide-react';

const Profile = () => {
    const [loading, setLoading] = useState(true);
    const [username, setUsername] = useState('');
    const [formData, setFormData] = useState({
        healthConditions: '',
        allergies: '',
        dietType: 'general',
        ingredientsToAvoid: ''
    });
    const [message, setMessage] = useState('');

    useEffect(() => {
        const fetchProfile = async () => {
            const data = await getProfile();
            if (data) {
                // Ensure no null values are set in formData
                setFormData({
                    healthConditions: data.healthConditions || '',
                    allergies: data.allergies || '',
                    dietType: data.dietType || 'general',
                    ingredientsToAvoid: data.ingredientsToAvoid || ''
                });
                if (data.username) {
                    setUsername(data.username);
                }
            }
            setLoading(false);
        };
        fetchProfile();
    }, []);

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        // formData only contains the editable fields now
        const result = await updateProfile(formData);
        setLoading(false);
        setMessage(result.message);

        setTimeout(() => setMessage(''), 3000);
    };

    if (loading && !username) return <Loader text="Loading Profile..." />;

    return (
        <div className="profile-container">
            <div className="profile-header">
                <div className="profile-icon">
                    <User size={32} />
                </div>
                <div>
                    <h1>Hello, {username || 'User'}</h1>
                    <p>Set these to personalize your scans. Separate items with commas.</p>
                </div>
            </div>

            <form onSubmit={handleSubmit}>
                <div className="profile-grid">
                    <AnimatedCard delay={0.1} title="Health Conditions">
                        <div className="field-icon">
                            <Heart size={20} />
                            <label htmlFor="healthConditions">Conditions</label>
                        </div>
                        <textarea
                            name="healthConditions"
                            id="healthConditions"
                            className="input-field"
                            value={formData.healthConditions}
                            onChange={handleChange}
                            placeholder="e.g., diabetes, hypertension"
                            rows={3}
                        />
                    </AnimatedCard>

                    <AnimatedCard delay={0.2} title="Allergies">
                        <div className="field-icon">
                            <AlertTriangle size={20} />
                            <label htmlFor="allergies">Allergens</label>
                        </div>
                        <input
                            type="text"
                            name="allergies"
                            id="allergies"
                            className="input-field"
                            value={formData.allergies}
                            onChange={handleChange}
                            placeholder="e.g., nuts, dairy"
                        />
                    </AnimatedCard>

                    <AnimatedCard delay={0.3} title="Dietary Preferences">
                        <div className="field-icon">
                            <Utensils size={20} />
                            <label htmlFor="dietType">Diet Type</label>
                        </div>
                        <select
                            name="dietType"
                            id="dietType"
                            className="input-field"
                            value={formData.dietType}
                            onChange={handleChange}
                        >
                            <option value="general">General</option>
                            <option value="vegan">Vegan</option>
                            <option value="vegetarian">Vegetarian</option>
                            <option value="keto">Keto</option>
                        </select>
                    </AnimatedCard>

                    <AnimatedCard delay={0.4} title="Avoidance List">
                        <div className="field-icon">
                            <Ban size={20} />
                            <label htmlFor="ingredientsToAvoid">Ingredients to Avoid</label>
                        </div>
                        <input
                            type="text"
                            name="ingredientsToAvoid"
                            id="ingredientsToAvoid"
                            className="input-field"
                            value={formData.ingredientsToAvoid}
                            onChange={handleChange}
                            placeholder="e.g., sugar, gluten"
                        />
                    </AnimatedCard>
                </div>

                <div className="profile-actions">
                    <span className="success-message" role="status" style={{ marginRight: '12px' }}>{message}</span>
                    <button type="submit" className="btn-primary" disabled={loading}>
                        {loading ? 'Saving...' : 'Save Preferences'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default Profile;