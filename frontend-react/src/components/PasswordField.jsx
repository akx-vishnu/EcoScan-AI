import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

const PasswordField = ({ hint, ...props }) => {
    const [show, setShow] = useState(false);

    return (
        <div className="form-group">
            <label htmlFor="password">Password</label>
            <div className="password-field">
                <input id="password" type={show ? 'text' : 'password'} className="input-field" required {...props} />
                <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
            </div>
            {hint && <span className="hint">{hint}</span>}
        </div>
    );
};

export default PasswordField;
