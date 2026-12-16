import { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient, errorMessage } from '../services/apiClient';

interface Page<T> { items: T[]; page: number; limit: number; total: number }

// Keep each section independent: a slow inbox must not hold up the letter feed.
function useCommunityPages<T extends { id: string }>(fetchPage: (page: number) => Promise<Page<T>>, enabled = true) {
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState('');
  const mounted = useRef(true);
  const pending = useRef(false);
  const requestedPage = useRef(1);
  const started = useRef(false);
  const requestVersion = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; requestVersion.current++; pending.current = false; started.current = false; };
  }, []);

  const load = useCallback(async (number: number, refresh = false) => {
    if (pending.current && !refresh) return;
    const version = ++requestVersion.current;
    pending.current = true;
    started.current = true;
    requestedPage.current = number;
    setLoading(true); setError('');
    try {
      const result = await fetchPage(number);
      if (!mounted.current || version !== requestVersion.current) return;
      setItems(result.items);
      setPage(result.page); setTotal(result.total);
      setHasMore(result.page * result.limit < result.total);
    } catch (reason) {
      if (mounted.current && version === requestVersion.current) setError(errorMessage(reason));
    } finally {
      if (version === requestVersion.current) {
        pending.current = false;
        if (mounted.current) setLoading(false);
      }
    }
  }, [fetchPage]);

  useEffect(() => {
    if (enabled && !started.current) void load(1);
  }, [enabled, load]);

  return {
    items, loading, error, total, loaded: page > 0,
    hasMore,
    loadMore: () => load(page + 1),
    retry: () => load(requestedPage.current),
    refresh: () => load(1, true),
    refreshIfStarted: () => started.current ? load(1, true) : Promise.resolve(),
  };
}

const fetchFeed = (page: number) => apiClient.getCommunityLettersPage(false, page);
const fetchMine = (page: number) => apiClient.getCommunityLettersPage(true, page);
const fetchInbox = (page: number) => apiClient.getCommunityInbox(page);

export function useCommunityMailbox(showMine: boolean) {
  const feed = useCommunityPages(fetchFeed);
  const mine = useCommunityPages(fetchMine, showMine);
  const inbox = useCommunityPages(fetchInbox);
  return { feed, mine, inbox };
}
