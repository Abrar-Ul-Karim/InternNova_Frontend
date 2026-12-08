
'use client';

import { useEffect, useState } from 'react';
import ApplicationsTable from '../ApplicationTable';
import api from '@/lib/api';

type Props = {
  page: number;
  limit: number;
  search: string;
  status: string;
  internshipId: string;
};

export default function ApplicationsClient({
  page,
  limit,
  search,
  status,
  internshipId,
}: Props) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function fetchApplications() {
      try {
        setLoading(true);
        setError('');

        const query = new URLSearchParams();

        query.set('page', String(page));
        query.set('limit', String(limit));

        if (search) query.set('search', search);
        if (status !== 'All') query.set('status', status);
        if (internshipId) {
          query.set('internshipId', internshipId);
        }

        const response = await api.get(
          `/application/company?${query.toString()}`,
          { withCredentials: true },
        );

        if (active) {
          setData(response.data);
        }
      } catch (err: any) {
        console.error(
          'Applications API Error:',
          err.response?.status,
          err.response?.data || err.message,
        );

        if (active) {
          setError(
            err.response?.data?.message ||
            `Failed to load applications (${err.response?.status || 'Network Error'}).`,
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchApplications();

    return () => {
      active = false;
    };
  }, [page, limit, search, status, internshipId]);

  if (loading) {
    return (
      <div className="p-6 text-center text-sm text-slate-500">
        Loading applications...
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-3 text-rose-600 bg-rose-50 rounded-lg text-xs font-medium text-center border border-rose-200">
        {error}
      </div>
    );
  }

  return (
    <div className="p-3 space-y-3 font-sans">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Company Applications
        </h1>
        <p className="text-xs text-slate-500">
          Manage and review applicant submissions.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm">
        <ApplicationsTable
          applications={data?.data || []}
          currentPage={data?.page || page}
          itemsPerPage={data?.limit || limit}
          totalItems={data?.total || 0}
          search={search}
          status={status}
          internshipId={internshipId}
        />
      </div>
    </div>
  );
}

