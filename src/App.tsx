import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import { gql, TypedDocumentNode } from '@apollo/client';
import type { GetViewerPlanData, GetViewerPlanVars } from './types';
import {
  client,
  getWatchCount,
  ensureCacheInstrumented,
  writeTallyChannel,
  resetWriteTally,
  getWriteTally,
  type WriteTally,
} from './apollo';
import { setSubscriberCount, getSubscriberCount } from './schema';

const VIEWER_ID = 'viewer-1';

const GetViewerPlan: TypedDocumentNode<GetViewerPlanData, GetViewerPlanVars> = gql`
  query GetViewerPlan($viewerId: ID!) {
    viewer(id: $viewerId) {
      __typename
      id
      name
      subscription {
        __typename
        tier
        subscribers {
          __typename
          id
        }
      }
    }
  }
`;

ensureCacheInstrumented();

export const App: React.FC = () => {
  const [subscriberCount, setSubscriberCountState] = useState<number>(5000);
  const [duplicates, setDuplicates] = useState<number>(100);
  const [mounted, setMounted] = useState<boolean>(true);

  useEffect(() => {
    setSubscriberCount(subscriberCount);
  }, [subscriberCount]);

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', padding: 12 }}>
      <h1>Apollo duplicate query watches repro</h1>
      <p style={{ maxWidth: 720 }}>
        Mounts <code>N</code> components that each call{' '}
        <code>useQuery(GetViewerPlan, &#123; viewerId &#125;)</code> with the
        identical variables. Apollo creates one watch per observable,
        so a refetch results in <code>N</code> cache writes and{' '}
        <code>N</code> <code>broadcastWatches</code> calls.
      </p>

      <Controls
        subscriberCount={subscriberCount}
        setSubscriberCount={setSubscriberCountState}
        duplicates={duplicates}
        setDuplicates={setDuplicates}
        mounted={mounted}
        setMounted={setMounted}
      />

      <StatsPanel />

      {mounted && (
        <DuplicateWatchHost duplicates={duplicates} viewerId={VIEWER_ID} />
      )}
    </div>
  );
};

const Controls: React.FC<{
  subscriberCount: number;
  setSubscriberCount: (n: number) => void;
  duplicates: number;
  setDuplicates: (n: number) => void;
  mounted: boolean;
  setMounted: (b: boolean) => void;
}> = ({
  subscriberCount,
  setSubscriberCount,
  duplicates,
  setDuplicates,
  mounted,
  setMounted,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 12,
        alignItems: 'center',
        padding: '8px 0',
        borderBottom: '1px solid #ddd',
      }}
    >
      <label>
        Subscribers in payload:&nbsp;
        <input
          type="number"
          min={0}
          step={500}
          value={subscriberCount}
          onChange={(e) =>
            setSubscriberCount(Math.max(0, Number(e.target.value) || 0))
          }
          style={{ width: 100 }}
        />
      </label>
      <label>
        Duplicate query watches:&nbsp;
        <input
          type="number"
          min={1}
          max={500}
          value={duplicates}
          onChange={(e) =>
            setDuplicates(Math.max(1, Math.min(500, Number(e.target.value) || 1)))
          }
          style={{ width: 80 }}
        />
      </label>
      <button onClick={() => setMounted(false)} disabled={!mounted}>
        Unmount watchers
      </button>
      <button onClick={() => setMounted(true)} disabled={mounted}>
        Mount watchers
      </button>
      <button
        onClick={() => {
          resetWriteTally();
          client
            .refetchQueries({ include: [GetViewerPlan] })
            .catch(() => {});
        }}
      >
        Refetch (network)
      </button>
    </div>
  );
};

// -------------------------------------------------------------------------

const StatsPanel: React.FC = () => {
  const [watchCount, setWatchCount] = useState<number>(getWatchCount());
  const [writeTally, setWriteTally] = useState<WriteTally>(getWriteTally());

  useEffect(() => {
    const id = setInterval(() => setWatchCount(getWatchCount()), 250);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const unsub = writeTallyChannel.subscribe(setWriteTally);
    return () => {
      unsub();
    };
  }, []);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, minmax(180px, 1fr))',
        gap: 8,
        padding: '8px 0',
        borderBottom: '1px solid #ddd',
      }}
    >
      <Stat label="Active cache watches" value={String(watchCount)} />
      <Stat
        label="Total cache.write time (since refetch)"
        value={`${writeTally.totalDuration.toFixed(2)} ms`}
      />
      <Stat
        label="cache.write count (since refetch)"
        value={String(writeTally.count)}
      />
    </div>
  );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <div style={{ fontSize: 12, color: '#666' }}>{label}</div>
    <div style={{ fontSize: 18, fontWeight: 600 }}>{value}</div>
  </div>
);

// -------------------------------------------------------------------------

const DuplicateWatchHost: React.FC<{ duplicates: number; viewerId: string }> = ({
  duplicates,
  viewerId,
}) => {
  const indices = useMemo(
    () => Array.from({ length: duplicates }, (_, i) => i),
    [duplicates],
  );
  return (
    <div style={{ padding: '8px 0' }}>
      <h3 style={{ margin: '8px 0' }}>
        {duplicates} duplicate <code>useQuery</code> watcher
        {duplicates === 1 ? '' : 's'}
      </h3>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: 4,
        }}
      >
        {indices.map((i) => (
          <ViewerPlanWatcher key={i} index={i} viewerId={viewerId} />
        ))}
      </div>
    </div>
  );
};

const ViewerPlanWatcher: React.FC<{ index: number; viewerId: string }> = ({
  index,
  viewerId,
}) => {
  const { data, loading, error } = useQuery(GetViewerPlan, {
    variables: { viewerId },
  });

  const subs = data?.viewer?.subscription?.subscribers?.length ?? 0;

  return (
    <div
      style={{
        padding: '2px 6px',
        border: '1px solid #eee',
        borderRadius: 4,
        fontSize: 12,
        background: loading ? '#fff8e1' : error ? '#ffebee' : '#f5f5f5',
      }}
    >
      #{index} — {loading ? 'loading…' : error ? 'error' : `${subs} subs`} —{' '}
      <span style={{ color: '#888' }}>{data?.viewer?.name ?? ''}</span>
    </div>
  );
};
