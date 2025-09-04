import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { useTheme } from '../context/ThemeContext';
import { Moon, Sun } from 'lucide-react';

const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { setUser } = useUser();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/v1/users/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password })
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.message || 'Login failed');
      }
      const u = payload?.data?.user;
      if (!u) throw new Error('Invalid response');
      const appUser = {
        id: u._id,
        email: u.email,
        name: u.name,
        role: u.role,
      } as const;
      setUser(appUser as any);
      navigate(appUser.role === 'admin' ? '/admin/dashboard' : '/customer/dashboard');
    } catch (err: any) {
      alert(err?.message || 'Unable to login');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4 sm:p-6">
      <div className="border border-green-200 dark:border-gray-600 rounded-lg p-4 sm:p-6 lg:p-8 bg-white dark:bg-gray-800 w-full max-w-md shadow-xl">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 sm:mb-8 space-y-3 sm:space-y-0">
          <h1 className="text-green-700 dark:text-green-400 text-lg sm:text-xl font-medium">Rental Management</h1>
          <div className="flex items-center space-x-2 w-full sm:w-auto">
            <button onClick={toggle} className="p-2 rounded-lg text-green-700 hover:bg-green-100 dark:text-green-400 dark:hover:bg-gray-700" title="Toggle theme">{theme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button>
            <button onClick={() => navigate('/customer/dashboard')} className="px-3 sm:px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm sm:text-base">Home</button>
          </div>
        </div>

        <form onSubmit={handleLogin} className="space-y-4 sm:space-y-6">
          <div className="space-y-2">
            <label htmlFor="email" className="block text-gray-700 dark:text-gray-100 text-sm sm:text-base font-medium">Email</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full px-3 sm:px-4 py-2 sm:py-3 bg-white border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-200 dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:placeholder-gray-400 dark:focus:border-green-400 dark:focus:ring-green-900 text-sm sm:text-base"
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="block text-gray-700 dark:text-gray-100 text-sm sm:text-base font-medium">Password</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3 sm:px-4 py-2 sm:py-3 bg-white border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-200 dark:bg-gray-700 dark:border-gray-600 dark:text-white dark:placeholder-gray-400 dark:focus:border-green-400 dark:focus:ring-green-900 text-sm sm:text-base"
              required
            />
          </div>

          <button
            type="submit"
            className="w-full py-2 sm:py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium text-sm sm:text-base shadow-md hover:shadow-lg"
          >
            SIGN IN
          </button>
        </form>

        <div className="mt-4 sm:mt-6 text-center space-y-2">
          <p className="text-gray-600 dark:text-gray-300 text-sm sm:text-base">
            Don't have account? <Link to="/signup" className="text-green-600 dark:text-green-400 hover:underline font-medium">Register here</Link>
          </p>
          <p className="text-green-600 dark:text-green-400 hover:underline cursor-pointer text-sm sm:text-base font-medium">Forgot username / password</p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;