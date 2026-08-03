import { useStore } from './store/useStore';
import Library from './components/Library';
import Reader from './components/Reader';

export default function App() {
  const currentBookId = useStore((s) => s.currentBookId);
  return currentBookId ? <Reader bookId={currentBookId} /> : <Library />;
}
