import { Navigate, Route, Routes } from 'react-router-dom';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { AdminScreen } from './components/AdminScreen';
import { CalendarScreen } from './components/CalendarScreen';
import { MembersScreen } from './components/MembersScreen';
import { ExampleShell, LoadingColumn, RemoteShell, StatusPage } from './components/Shell';
import { WeekScreen } from './components/WeekScreen';
import { UIShowcase } from './components/UIShowcase';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { NewTontinePage } from './pages/NewTontinePage';
import { supabaseConfigured } from './lib/supabase';
import { useLocation } from 'react-router-dom';
function RequireAuth({ children }) {
    const { user, ready } = useAuth();
    const location = useLocation();
    if (!supabaseConfigured)
        return <HomePage />;
    if (!ready)
        return <LoadingColumn />;
    if (!user)
        return <Navigate to={`/connexion?next=${encodeURIComponent(location.pathname)}`} replace/>;
    return children;
}
export function App() {
    return (<AuthProvider>
        <BrowserRouter>
          <Routes>
            {import.meta.env.DEV ? <Route path="/ui" element={<UIShowcase/>}/> : null}
            {import.meta.env.DEV ? <Route path="/__responsive/nouvelle" element={<NewTontinePage/>}/> : null}
            <Route path="/" element={<HomePage />}/>
            <Route path="/connexion" element={<LoginPage />}/>
            <Route path="/nouvelle" element={<RequireAuth>
                  <NewTontinePage />
                </RequireAuth>}/>
            <Route path="/t/:slug" element={<RemoteShell />}>
              <Route index element={<Navigate to="semaine" replace/>}/>
              <Route path="semaine" element={<WeekScreen />}/>
              <Route path="calendrier" element={<CalendarScreen />}/>
              <Route path="membres" element={<MembersScreen />}/>
              <Route path="admin" element={<AdminScreen />}/>
            </Route>
            {import.meta.env.DEV ? (<Route path="/exemple" element={<ExampleShell />}>
                <Route index element={<Navigate to="semaine" replace/>}/>
                <Route path="semaine" element={<WeekScreen />}/>
                <Route path="calendrier" element={<CalendarScreen />}/>
                <Route path="membres" element={<MembersScreen />}/>
                <Route path="admin" element={<AdminScreen />}/>
              </Route>) : null}
            <Route path="*" element={<StatusPage title="Page introuvable" text="Ce chemin ne mène nulle part."/>}/>
          </Routes>
        </BrowserRouter>
      </AuthProvider>);
}
