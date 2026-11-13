    import { Link } from 'react-router-dom';

    export default function HomePage() {
      const tools = [
        { title: 'JSON Formatter', desc: 'Format, minify, and validate JSON payloads with syntax error reporting.', path: '/json', badge: 'P1' },
        { title: 'Base64 & Image', desc: 'Encode and decode text and images with magic-byte file validation.', path: '/base64', badge: 'P2' },
        { title: 'Diff Checker', desc: 'Compare side-by-side text diffs and structural JSON differences.', path: '/diff', badge: 'P3' },
      ];

      return (
        <div className="space-y-8">
          <div className="text-center max-w-2xl mx-auto pt-6">
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl text-slate-900 dark:text-white">
              Developer Utilities, <span className="text-blue-600 dark:text-blue-400">Forged for Speed</span>
            </h1>
            <p className="mt-4 text-lg text-slate-600 dark:text-slate-400">
              Clean, fast, and secure developer tools with instant client-side preview and robust backend processing.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
            {tools.map((tool) => (
              <Link
                key={tool.path}
                to={tool.path}
                className="group block p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:shadow-md hover:border-blue-500 dark:hover:border-blue-500 transition-all"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300">
                    {tool.badge}
                  </span>
                  <span className="text-slate-400 group-hover:translate-x-1 group-hover:text-blue-600 transition-transform">
                    &rarr;
                  </span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">{tool.title}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">{tool.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      );
    }
