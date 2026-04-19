import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import SelectUserPage from './pages/SelectUserPage';
import SelectScenarioPage from './pages/SelectScenarioPage';
import SimulationPage from './pages/SimulationPage';
import FeedbackPage from './pages/FeedbackPage';
import DashboardPage from './pages/DashboardPage';

// ─── App: ניתוב בין המסכים ───────────────────────────────────────────────────
// BrowserRouter = מנהל את ה-URL בדפדפן
// Routes = מכיל את כל הנתיבים האפשריים
// Route = כתובת → קומפוננטה שתוצג

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<SelectUserPage />} />
        <Route path="/scenarios" element={<SelectScenarioPage />} />
        <Route path="/simulation/:scenarioId" element={<SimulationPage />} />
        <Route path="/feedback/:sessionId" element={<FeedbackPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
