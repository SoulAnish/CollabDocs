import { useState, lazy, Suspense } from 'react';
import { logoutUser } from './api/authApi';

// Lazy load application pages
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));

function App() {

    const [user, setUser] = useState(() => {
        const savedUser = localStorage.getItem('user');
        return savedUser ? JSON.parse(savedUser) : null;
    });

    const [showRegister, setShowRegister] = useState(false);

    // Logout function
    const handleLogout = async () => {
        try {
            await logoutUser();

            localStorage.removeItem('token');
            localStorage.removeItem('user');

            setUser(null);

        } catch (error) {
            console.error('Logout failed:', error);
            alert('Unable to logout. Please try again.');
        }
    };

    return (
        <Suspense
            fallback={
                <div className="flex min-h-screen items-center justify-center bg-slate-50">
                    <p className="text-lg font-medium text-indigo-600">
                        Loading CollabDocs...
                    </p>
                </div>
            }
        >

            {!user ? (
                showRegister ? (
                    <Register
                        onSwitchToLogin={() => setShowRegister(false)}
                    />
                ) : (
                    <Login
                        onLogin={(loggedInUser) => {
                            localStorage.setItem(
                                'user',
                                JSON.stringify(loggedInUser)
                            );
                            setUser(loggedInUser);
                        }}
                        onSwitchToRegister={() => setShowRegister(true)}
                    />
                )
            ) : (
                <Dashboard
                    user={user}
                    onLogout={handleLogout}
                />
            )}

        </Suspense>
    );
}

export default App;