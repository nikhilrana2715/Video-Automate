import { RefreshCw, Activity } from 'lucide-react';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import AnimatedContent from '../components/reactbits/AnimatedContent';

export default function RunsScreen({ runs, onRefresh }) {
  const list = Array.isArray(runs) ? runs : [];

  return (
    <AnimatedContent delay={0.03}>
      <SpotlightCard className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold tracking-tight" style={{ color: 'var(--text-strong)' }}>
            Recent Cloud Runs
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

        {list.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <Activity className="w-8 h-8 mx-auto opacity-50" style={{ color: 'var(--accent-text)' }} />
            <p className="text-sm font-medium" style={{ color: 'var(--text-strong)' }}>
              No cloud runs yet
            </p>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Trigger a test preview or scheduled run from the Media tab to see logs here.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {list.map((run) => {
              const isDone = run.status === 'completed';
              const isSuccess = run.conclusion === 'success';
              const isFailed = isDone && !isSuccess;
              const pillText = isDone ? (run.conclusion || 'DONE').toUpperCase() : 'RUNNING';

              return (
                <a
                  key={run.id}
                  href={run.html_url}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-card)',
                  }}
                  className="rounded-2xl border p-3.5 flex items-center justify-between gap-3 hover:opacity-90 transition block"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-strong)' }}>
                      Run #{run.run_number || run.id} • {new Date(run.created_at).toLocaleString()}
                    </div>
                    <div className="text-[11px] mt-0.5 font-mono" style={{ color: 'var(--text-muted)' }}>
                      {run.event} • {run.name}
                    </div>
                  </div>

                  <span
                    style={
                      isSuccess
                        ? { backgroundColor: 'var(--pill-active-bg)', color: 'var(--pill-active-text)' }
                        : undefined
                    }
                    className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full ${
                      isSuccess
                        ? ''
                        : isFailed
                        ? 'bg-rose-500/15 text-rose-500'
                        : 'bg-amber-500/15 text-amber-500'
                    }`}
                  >
                    {pillText}
                  </span>
                </a>
              );
            })}
          </div>
        )}
      </SpotlightCard>
    </AnimatedContent>
  );
}
