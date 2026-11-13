    import { Outlet } from 'react-router-dom';
    import Navbar from '../components/Navbar';

    export default function RootLayout() {
      return (
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-200 font-sans">
          <Navbar />
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <Outlet />
          </main>
          <footer className="border-t border-slate-200 dark:border-slate-800 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            ToolForge &copy; {new Date().getFullYear()} — Built with Spring Boot & React
          </footer>
        </div>
      );
    }
