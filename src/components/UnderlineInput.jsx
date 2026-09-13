import React from 'react';

/**
 * UnderlineInput — a text/password input with underline-only styling.
 *
 * Props:
 *   id           {string}        – for label association
 *   type         {string}        – 'text' | 'password' (default 'text')
 *   placeholder  {string}
 *   value        {string}
 *   onChange     {function}
 *   prefixIcon   {ReactNode}     – icon rendered to the left of the input
 *   errorMessage {string}        – when non-empty, shown beneath the underline
 *   autoComplete {string}        – forwarded to the <input>
 */
export default function UnderlineInput({
  id,
  type = 'text',
  placeholder,
  value,
  onChange,
  prefixIcon,
  errorMessage,
  autoComplete,
}) {
  return (
    <div style={styles.wrapper}>
      <div style={styles.inputRow}>
        {prefixIcon && (
          <span style={styles.iconWrapper} aria-hidden="true">
            {prefixIcon}
          </span>
        )}
        <input
          id={id}
          type={type}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-invalid={!!errorMessage}
          aria-describedby={errorMessage ? `${id}-error` : undefined}
          style={styles.input}
        />
      </div>
      {errorMessage && (
        <span id={`${id}-error`} role="alert" style={styles.error}>
          {errorMessage}
        </span>
      )}
    </div>
  );
}

const styles = {
  wrapper: {
    marginBottom: '20px',
    width: '100%',
  },
  inputRow: {
    display: 'flex',
    alignItems: 'center',
    borderBottom: '1px solid rgba(255,255,255,0.8)',
    paddingBottom: '6px',
  },
  iconWrapper: {
    display: 'flex',
    alignItems: 'center',
    marginRight: '10px',
    color: '#ffffff',
    flexShrink: 0,
  },
  input: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: '#ffffff',
    fontSize: '15px',
    padding: '4px 0',
    caretColor: '#ffffff',
  },
  error: {
    display: 'block',
    marginTop: '4px',
    fontSize: '12px',
    color: '#ffe0e0',
  },
};
