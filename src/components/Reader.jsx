import { useEffect, useRef, useState } from 'react';
import ePub from 'epubjs';
import { ArrowLeft, Bookmark, ChevronLeft, ChevronRight, List, Settings } from 'lucide-react';
import { addBookmark, deleteBookmark, getBook, getBookmarks, getProgress, saveProgress } from '../db/library';
import { useStore } from '../store/useStore';
import TocPanel from './TocPanel';
import SettingsPanel from './SettingsPanel';

const THEMES = {
  light: { body: { color: '#222 !important', background: '#ffffff !important' } },
  sepia: { body: { color: '#5b4636 !important', background: '#f5ecd9 !important' } },
  dark: { body: { color: '#d6d6d6 !important', background: '#141414 !important' } },
};

const CHROME = {
  light: 'bg-white text-neutral-800',
  sepia: 'bg-[#f5ecd9] text-[#5b4636]',
  dark: 'bg-[#141414] text-neutral-300',
};

export default function Reader({ bookId }) {
  const viewerRef = useRef(null);
  const bookRef = useRef(null);
  const renditionRef = useRef(null);
  const tocRef = useRef([]);
  const [title, setTitle] = useState('');
  const [toc, setToc] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [currentCfi, setCurrentCfi] = useState(null);
  const [currentHref, setCurrentHref] = useState(null);
  const [percentage, setPercentage] = useState(0);
  const [showToc, setShowToc] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const percentageRef = useRef(0);
  const { theme, fontSize, setCurrentBook } = useStore();

  function flattenToc(items, acc = []) {
    for (const item of items) {
      acc.push(item);
      if (item.subitems) flattenToc(item.subitems, acc);
    }
    return acc;
  }

  useEffect(() => {
    let cancelled = false;
    let book = null;
    let rendition = null;
    let resizeObserver = null;

    async function init() {
      try {
        const record = await getBook(bookId);
        if (!record || cancelled) return;

        book = ePub(record.data);
        bookRef.current = book;

        const { clientWidth, clientHeight } = viewerRef.current;
        rendition = book.renderTo(viewerRef.current, {
          width: clientWidth,
          height: clientHeight,
          flow: 'paginated',
          spread: 'none',
        });
        renditionRef.current = rendition;

        let lastWidth = clientWidth;
        let lastHeight = clientHeight;
        resizeObserver = new ResizeObserver((entries) => {
          const { width, height } = entries[0].contentRect;
          const sizeChanged = Math.round(width) !== lastWidth || Math.round(height) !== lastHeight;
          if (!sizeChanged || width <= 0 || height <= 0 || !rendition.manager) return;
          lastWidth = Math.round(width);
          lastHeight = Math.round(height);
          rendition.resize(width, height);
        });
        resizeObserver.observe(viewerRef.current);

        Object.entries(THEMES).forEach(([name, rules]) => rendition.themes.register(name, rules));
        const { theme: t, fontSize: fs } = useStore.getState();
        rendition.themes.select(t);
        rendition.themes.fontSize(`${fs}%`);

        rendition.on('keydown', (e) => {
          if (e.key === 'ArrowLeft') rendition.prev();
          if (e.key === 'ArrowRight') rendition.next();
        });

        rendition.on('relocated', async (location) => {
          setCurrentCfi(location.start.cfi);
          setCurrentHref(location.start.href);
          let pct = percentageRef.current;
          try {
            if (book.locations.length()) {
              pct = Math.round(book.locations.percentageFromCfi(location.start.cfi) * 100);
            } else {
              const section = book.spine.get(location.start.href);
              if (section && book.spine.items.length) {
                pct = Math.round(((section.index + 1) / book.spine.items.length) * 100);
              }
            }
          } catch {
            /* progress estimate unavailable */
          }
          percentageRef.current = pct;
          setPercentage(pct);
          await saveProgress(bookId, location.start.cfi, pct);
        });

        const progress = await getProgress(bookId);
        if (progress?.percentage) {
          percentageRef.current = progress.percentage;
          setPercentage(progress.percentage);
        }
        if (cancelled) return;
        await rendition.display(progress?.cfi || undefined);
        if (cancelled) return;

        const [nav, meta, bms] = await Promise.all([
          book.loaded.navigation,
          book.loaded.metadata,
          getBookmarks(bookId),
        ]);
        if (cancelled) return;
        tocRef.current = flattenToc(nav.toc);
        setToc(nav.toc);
        setTitle(meta.title || record.title);
        setBookmarks(bms);

        book.locations.generate(1024).then(() => {
          const loc = rendition.currentLocation();
          if (loc?.start && !cancelled) {
            try {
              const pct = Math.round(book.locations.percentageFromCfi(loc.start.cfi) * 100);
              percentageRef.current = pct;
              setPercentage(pct);
              saveProgress(bookId, loc.start.cfi, pct);
            } catch {
              /* locations not ready */
            }
          }
        });
      } catch (err) {
        console.error('[EasyReader] 載入書籍失敗:', err);
        if (!cancelled) alert(`載入書籍失敗：${err?.message || err}`);
      }
    }

    init();
    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      renditionRef.current = null;
      bookRef.current = null;
      try {
        rendition?.destroy();
      } catch {
        /* already detached */
      }
      try {
        book?.destroy();
      } catch {
        /* already destroyed */
      }
    };
  }, [bookId]);

  useEffect(() => {
    renditionRef.current?.themes.select(theme);
  }, [theme]);

  useEffect(() => {
    renditionRef.current?.themes.fontSize(`${fontSize}%`);
  }, [fontSize]);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'ArrowLeft') renditionRef.current?.prev();
      if (e.key === 'ArrowRight') renditionRef.current?.next();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  function goTo(href) {
    renditionRef.current?.display(href);
  }

  async function toggleBookmark() {
    if (!currentCfi) return;
    const existing = bookmarks.find((b) => b.cfi === currentCfi);
    if (existing) {
      await deleteBookmark(existing.id);
      setBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
      return;
    }
    const chapter = tocRef.current.find(
      (item) => item.href && item.href.split('#')[0] === currentHref
    );
    const label = chapter?.label?.trim() || `第 ${percentage}% 處`;
    const bm = { bookId, cfi: currentCfi, label, createdAt: Date.now() };
    const id = await addBookmark(bm);
    setBookmarks((prev) => [...prev, { ...bm, id }]);
  }

  async function handleDeleteBookmark(id) {
    await deleteBookmark(id);
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  }

  const chrome = CHROME[theme] || CHROME.light;
  const isBookmarked = bookmarks.some((b) => b.cfi === currentCfi);

  return (
    <div className={`flex h-full flex-col ${chrome}`}>
      <header className="flex items-center gap-2 border-b border-black/10 px-4 py-2.5">
        <button
          onClick={() => setCurrentBook(null)}
          className="rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100"
          title="返回書庫"
        >
          <ArrowLeft size={18} />
        </button>
        <h1 className="flex-1 truncate text-sm font-medium">{title}</h1>
        <button
          onClick={() => {
            setShowToc((v) => !v);
            setShowSettings(false);
          }}
          className="rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100"
          title="目錄 / 書籤"
        >
          <List size={18} />
        </button>
        <button
          onClick={toggleBookmark}
          className={`rounded-md p-1.5 hover:bg-black/10 ${isBookmarked ? 'text-emerald-500 opacity-100' : 'opacity-70 hover:opacity-100'}`}
          title={isBookmarked ? '移除書籤' : '新增書籤'}
        >
          <Bookmark size={18} fill={isBookmarked ? 'currentColor' : 'none'} />
        </button>
        <button
          onClick={() => {
            setShowSettings((v) => !v);
            setShowToc(false);
          }}
          className="rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100"
          title="閱讀設定"
        >
          <Settings size={18} />
        </button>
      </header>

      <main className="relative flex flex-1 overflow-hidden">
        <div className="relative flex-1">
          <div ref={viewerRef} className="h-full" />
          <button
            onClick={() => renditionRef.current?.prev()}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/5 p-2 opacity-40 hover:opacity-90"
            title="上一頁"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            onClick={() => renditionRef.current?.next()}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/5 p-2 opacity-40 hover:opacity-90"
            title="下一頁"
          >
            <ChevronRight size={20} />
          </button>
          {showSettings && (
            <div className="absolute right-4 top-2 z-10">
              <SettingsPanel onClose={() => setShowSettings(false)} />
            </div>
          )}
        </div>
        {showToc && (
          <TocPanel
            toc={toc}
            bookmarks={bookmarks}
            currentHref={currentHref}
            onSelect={goTo}
            onBookmarkSelect={goTo}
            onDeleteBookmark={handleDeleteBookmark}
            onClose={() => setShowToc(false)}
          />
        )}
      </main>

      <footer className="border-t border-black/10 px-4 py-2">
        <div className="h-1 w-full overflow-hidden rounded-full bg-black/10">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${percentage}%` }} />
        </div>
        <p className="mt-1 text-right text-xs opacity-60">{percentage}%</p>
      </footer>
    </div>
  );
}
