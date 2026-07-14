import { Link } from 'react-router-dom';
export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center text-center px-4">
      <p className="text-8xl mb-4">😕</p>
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Page not found</h1>
      <p className="text-gray-500 mb-8">This page does not exist or you don't have access.</p>
      <Link to="/" className="bg-orange-500 text-white font-bold px-8 py-3 rounded-2xl">Go Home</Link>
    </div>
  );
}
