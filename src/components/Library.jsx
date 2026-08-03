import { useEffect, useRef, useState } from 'react';
import ePub from 'epubjs';
import { BookOpen, Plus, Trash2, Upload } from 'lucide-react';
import { addBook, deleteBook, getAllBooks, getAllProgress } from '../db/library';
import { useStore } from '../store/useStore';

function BookCard({ book, progress, onOpen, onDelete }) {
  const [coverUrl, setCoverUrl] = useState(null);

  useEffect(() => {
    if (!book.cover) return;
    const url = URL.createObjectURL(book.cover);
    setCoverUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [book.cover]);

  return (
    <div className="group relative flex flex-col rounded-lg bg-white shadow-sm ring-1 ring-neutral-200 transition hover:shadow-md">
      <button onClick={() => onOpen(book.id)} className="flex flex-1 flex-col text-left">
        <div className="flex h-56 items-center justify-center overflow-hidden rounded-t-lg bg-neutral-100">
          {coverUrl ? (
            <img src={coverUrl} alt={book.title} className="h-full w-full object-cover" />
          ) : (
            <BookOpen size={48} className="text-neutral-300" />
          )}
        </div>
        <div className="flex-1 p-3">
          <p className="line-clamp-2 text-sm font-medium text-neutral-800">{book.title}</p>
          <p className="mt-1 truncate text-xs text-neutral-500">{book.author}</p>
        </div>
      </button>
      <div className="px-3 pb-3">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
          <div className="h-full rounded-full bg-emerald-500" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-1 text-right text-xs text-neutral-400">{progress}%</p>
      </div>
      <button
        onClick={() => onDelete(book.id)}
        className="absolute right-2 top-2 hidden rounded-md bg-white/90 p-1.5 text-neutral-500 shadow ring-1 ring-neutral-200 hover:text-red-500 group-hover:block"
        title="刪除書籍"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}

export default function Library() {
  const [books, setBooks] = useState([]);
  const [progressMap, setProgressMap] = useState({});
  const [importing, setImporting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);
  const setCurrentBook = useStore((s) => s.setCurrentBook);

  async function refresh() {
    const [allBooks, allProgress] = await Promise.all([getAllBooks(), getAllProgress()]);
    setBooks(allBooks);
    setProgressMap(Object.fromEntries(allProgress.map((p) => [p.id, p.percentage || 0])));
  }

  useEffect(() => {
    refresh();
  }, []);

  async function importFiles(files) {
    const epubFiles = [...files].filter((f) => f.name.toLowerCase().endsWith('.epub'));
    if (epubFiles.length === 0) return;
    setImporting(true);
    try {
      for (const file of epubFiles) {
        try {
          const data = await file.arrayBuffer();
          const book = ePub(data);
          await Promise.race([
            book.ready,
            new Promise((_, reject) => setTimeout(() => reject(new Error('解析逾時')), 15000)),
          ]);
          const meta = await book.loaded.metadata;
          let cover = null;
          const coverUrl = await book.coverUrl();
          if (coverUrl) cover = await (await fetch(coverUrl)).blob();
          await addBook({
            id: crypto.randomUUID(),
            title: meta.title || file.name.replace(/\.epub$/i, ''),
            author: meta.creator || '未知作者',
            cover,
            data,
            addedAt: Date.now(),
          });
          book.destroy();
        } catch (err) {
          console.error('[EasyReader] 匯入失敗:', file.name, err);
          alert(`匯入「${file.name}」失敗：${err?.message || err}`);
        }
      }
    } finally {
      setImporting(false);
      await refresh();
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('確定要刪除這本書嗎？閱讀進度與書籤也會一併刪除。')) return;
    await deleteBook(id);
    await refresh();
  }

  return (
    <div
      className={`min-h-full bg-neutral-50 ${dragOver ? 'outline-dashed outline-4 outline-emerald-400 -outline-offset-8' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        importFiles(e.dataTransfer.files);
      }}
    >
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-neutral-200 bg-white/80 px-6 py-4 backdrop-blur">
        <div className="flex items-center gap-2">
          <BookOpen className="text-emerald-600" size={24} />
          <h1 className="text-lg font-semibold text-neutral-800">Easy Reader</h1>
        </div>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={importing}
          className="flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Plus size={16} />
          {importing ? '匯入中…' : '匯入 EPUB'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".epub"
          multiple
          className="hidden"
          onChange={(e) => {
            importFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </header>

      <main className="mx-auto max-w-6xl p-6">
        {books.length === 0 ? (
          <div className="mt-24 flex flex-col items-center gap-4 text-neutral-400">
            <Upload size={48} />
            <p className="text-sm">拖放 .epub 檔案到這裡，或點擊右上角「匯入 EPUB」</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {books.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                progress={progressMap[book.id] || 0}
                onOpen={setCurrentBook}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
