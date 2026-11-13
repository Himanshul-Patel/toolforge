import { createBrowserRouter } from 'react-router-dom';
import RootLayout from './layouts/RootLayout';
import HomePage from './pages/HomePage';
import JsonPage from './pages/JsonPage';
import Base64Page from './pages/Base64Page';
import DiffPage from './pages/DiffPage';
import NotFoundPage from './pages/NotFoundPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'json', element: <JsonPage /> },
      { path: 'base64', element: <Base64Page /> },
      { path: 'diff', element: <DiffPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
