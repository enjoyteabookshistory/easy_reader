import { useState } from 'react';
import { Bookmark as BookmarkIcon, List, X } from 'lucide-react';

function TocItem({ item, depth, currentHref, onSelect }) {
  const isActive = currentHref && item.href && item.href.split('#')[0] === currentHref;
  return (
    <>
      <button
        onClick={() => onSelect(item.href)}
        style={{ paddingLeft: `${12 + depth * 16}px` }}
        className={`block w-full truncate py-2 pr-3 text-left text-sm hover:bg-neutral-100 ${
          isActive ? 'font-semibold text-emerald-600' : 'text-neutral-700'
        }`}
      >
        {item.label?.trim() || '（未命名章節）'}
      </button>
      {(item.subitems || []).map((sub) => (
        <TocItem key={sub.id || sub.href} item={sub} depth={depth + 1} currentHref={currentHref} onSelect={onSelect} />
      ))}
    </>
  );
}

export default function TocPanel({ toc, bookmarks, currentHref, onSelect, onBookmarkSelect, onDeleteBookmark, onClose }) {
  const [tab, setTab] = useState('toc');

  return (
    <div className="flex h-full w-80 flex-col bg-white shadow-xl ring-1 ring-neutral-200">
      <div className="flex items-center justify-between border-b border-neutral-200 px-3 py-2">
        <div className="flex gap-1">
          <button
            onClick={() => setTab('toc')}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm ${
              tab === 'toc' ? 'bg-neutral-100 font-medium text-neutral-800' : 'text-neutral-500'
            }`}
          >
            <List size={15} /> 目錄
          </button>
          <button
            onClick={() => setTab('bookmarks')}
            className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm ${
              tab === 'bookmarks' ? 'bg-neutral-100 font-medium text-neutral-800' : 'text-neutral-500'
            }`}
          >
            <BookmarkIcon size={15} /> 書籤
          </button>
        </div>
        <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto py-1">
        {tab === 'toc' ? (
          toc.length === 0 ? (
            <p className="p-4 text-sm text-neutral-400">此書沒有目錄</p>
          ) : (
            toc.map((item) => (
              <TocItem key={item.id || item.href} item={item} depth={0} currentHref={currentHref} onSelect={onSelect} />
            ))
          )
        ) : bookmarks.length === 0 ? (
          <p className="p-4 text-sm text-neutral-400">尚無書籤，點擊頂部書籤圖示即可新增</p>
        ) : (
          bookmarks.map((bm) => (
            <div key={bm.id} className="group flex items-center hover:bg-neutral-100">
              <button
                onClick={() => onBookmarkSelect(bm.cfi)}
                className="flex-1 truncate px-3 py-2 text-left text-sm text-neutral-700"
              >
                {bm.label}
              </button>
              <button
                onClick={() => onDeleteBookmark(bm.id)}
                className="mr-2 hidden text-neutral-400 hover:text-red-500 group-hover:block"
              >
                <X size={14} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
