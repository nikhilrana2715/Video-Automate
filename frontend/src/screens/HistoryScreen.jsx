import { useState } from 'react';
import { ExternalLink, Trash2, RefreshCw, Film, Loader2 } from 'lucide-react';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import AnimatedContent from '../components/reactbits/AnimatedContent';
import PlatformIcon from '../components/PlatformIcon';

export default function HistoryScreen({ history, onRefresh, onDeleteVideo }) {
  const [filter, setFilter] = useState('all');
  const [deletingId, setDeletingId] = useState('');

  const items = Array.isArray(history) ? history : [];
  const filtered =
    filter === 'all' ? items : items.filter((item) => (item.platform || '').toLowerCase() === filter);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayCount = items.filter((i) => (i.uploaded_at || i.date || '').startsWith(todayStr)).length;

  const handleDelete = async (item) => {
    const id = item.video_id || item.id || item.url;
    setDeletingId(id);
    try {
      await onDeleteVideo(item);
    } finally {
      setDeletingId('');
    }
  };

  return (
    <AnimatedContent delay={0.03}>
      <SpotlightCard className="p-5 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight" style={{ color: 'var(--text-strong)' }}>
            Upload History
          </h2>
          <button
            onClick={onRefresh}
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-card)',
              color: 'var(--text-main)',
            }}
            className="inline-flex items-center gap-1.5 border text-xs font-medium px-3 py-1.5 rounded-xl cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        {/* 3-Stat Grid */}
        <div className="grid grid-cols-3 gap-2.5">
          {[
            { value: items.length, label: 'TOTAL' },
            { value: todayCount, label: 'TODAY' },
            { value: filtered.length, label: 'SHOWN' },
          ].map((stat) => (
            <div
              key={stat.label}
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-card)',
              }}
              className="rounded-xl border py-3 px-2 text-center"
            >
              <div className="text-lg font-bold" style={{ color: 'var(--accent-text)' }}>
                {stat.value}
              </div>
              <div className="text-[10px] font-semibold tracking-wider mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* Platform Filter */}
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-card)',
            color: 'var(--text-main)',
          }}
          className="w-full border rounded-xl px-3.5 py-2.5 text-xs font-medium"
        >
          <option value="all">Platform: All Platforms</option>
          <option value="youtube">Platform: YouTube</option>
          <option value="facebook">Platform: Facebook</option>
          <option value="instagram">Platform: Instagram</option>
        </select>

        {filtered.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <Film className="w-8 h-8 mx-auto opacity-50" style={{ color: 'var(--accent-text)' }} />
            <p className="text-sm font-medium" style={{ color: 'var(--text-strong)' }}>
              No uploaded videos yet
            </p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Connect YouTube and run a test or scheduled upload to see videos here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((item, idx) => {
              const id = item.video_id || item.id || String(idx);
              const isDeleting = deletingId === id;
              const platformId = (item.platform || 'youtube').toLowerCase();
              return (
                <div
                  key={id}
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-card)',
                  }}
                  className="rounded-2xl border p-4 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <PlatformIcon id={platformId} size={36} />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold leading-snug" style={{ color: 'var(--text-strong)' }}>
                        {item.title || 'Untitled Video'}
                      </h3>
                      <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {item.platform || 'YouTube'} • {item.uploaded_at || item.date || ''}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {item.url && (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-main)',
                        }}
                        className="inline-flex items-center justify-center gap-1.5 border text-xs font-medium py-2 rounded-xl"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open</span>
                      </a>
                    )}
                    {item.video_id && (
                      <button
                        onClick={() => handleDelete(item)}
                        disabled={isDeleting}
                        className="inline-flex items-center justify-center gap-1.5 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-xs font-medium py-2 rounded-xl text-rose-500 cursor-pointer disabled:opacity-50"
                      >
                        {isDeleting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SpotlightCard>
    </AnimatedContent>
  );
}
