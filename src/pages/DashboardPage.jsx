import React from 'react';

/**
 * DashboardPage — authenticated area.
 * Full implementation is out of scope for SDP-10; this stub satisfies the
 * routing contract so successful sign-in has a valid redirect destination.
 */
export default function DashboardPage() {
  return (
    <div style={{ padding: '40px', textAlign: 'center', color: '#333' }}>
      <h1>Dashboard</h1>
      <p>Welcome to the authenticated area.</p>
    </div>
  );
}
