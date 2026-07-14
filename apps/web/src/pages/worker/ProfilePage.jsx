import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
export default function WorkerProfile() {
  const nav = useNavigate();
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-orange-500 text-white px-4 pt-12 pb-6">
        <button onClick={() => nav(-1)} className="text-white/80 text-xl mb-4">←</button>
        <h1 className="text-2xl font-bold">WorkerProfile</h1>
      </div>
      <div className="p-4 text-center py-12 text-gray-500">
        <p>Loading WorkerProfile...</p>
        <Link to="/worker/home" className="text-orange-600 underline block mt-4">Go back</Link>
      </div>
    </div>
  );
}
