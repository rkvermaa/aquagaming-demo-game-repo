import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { SignInPage } from './pages/SignInPage';

function Dashboard() {
  return <main><h1>Dashboard</h1></main>;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="*" element={<Navigate to="/sign-in" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
