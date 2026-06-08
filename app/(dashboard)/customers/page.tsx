'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Search,
  Plus,
  ArrowUpDown,
  Download,
  AlertCircle,
  Shield,
  ChevronLeft,
  ChevronRight,
  UserPlus
} from 'lucide-react';
import { formatLKR, formatDate } from '@/lib/utils';
import { RiskCategory } from '@/lib/types';

export default function CustomersPage() {
  const [search, setSearch] = useState('');
  const [riskCategory, setRiskCategory] = useState<string>('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const { data: response, isLoading } = useQuery({
    queryKey: ['customers', search, riskCategory, page, sortBy, sortOrder],
    queryFn: async () => {
      const query = new URLSearchParams({
        search,
        riskCategory,
        page: String(page),
        sortBy,
        sortOrder,
      });
      const res = await fetch(`/api/customers?${query.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch customers');
      return res.json();
    },
  });

  const handleSort = (field: string) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const exportCSV = () => {
    if (!response?.data?.customers) return;
    const headers = ['Customer ID', 'Full Name', 'NIC/Passport', 'Account Number', 'Risk Category', 'Outstanding Balance', 'Due Date'];
    const rows = response.data.customers.map((c: any) => [
      c.customerId,
      c.fullName,
      c.nicPassport,
      c.accountNumber,
      c.riskCategory,
      c.outstandingBalance,
      c.dueDate.split('T')[0],
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e: any) => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `CAMS_Customers_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const customers = response?.data?.customers || [];
  const pagination = response?.data?.pagination || { total: 0, pages: 1 };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Customer Accounts</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Search and manage client records and ledger statuses.</p>
        </div>
        <Link
          href="/customers/new"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-500 shadow-lg shadow-blue-500/20 transition-all self-start sm:self-auto"
        >
          <UserPlus className="h-4 w-4" />
          Add Customer
        </Link>
      </div>

      {/* Filters & Actions bar */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-white dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          {/* Search Input */}
          <div className="relative flex-1 sm:w-80">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search name, NIC, Account..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] pl-10 pr-4 py-2 text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:border-blue-500 focus:outline-none transition-colors"
            />
          </div>

          {/* Risk Category Dropdown */}
          <select
            value={riskCategory}
            onChange={(e) => {
              setRiskCategory(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] px-4 py-2 text-sm text-slate-700 dark:text-slate-300 focus:border-blue-500 focus:outline-none transition-colors"
          >
            <option value="">All Risk Categories</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="CRITICAL">Critical</option>
          </select>
        </div>

        {/* Action buttons */}
        <button
          onClick={exportCSV}
          disabled={customers.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 disabled:opacity-50 disabled:pointer-events-none transition-all w-full md:w-auto justify-center"
        >
          <Download className="h-4 w-4" />
          Export to CSV
        </button>
      </div>

      {/* Data Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden shadow-sm dark:shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40">
                <th
                  onClick={() => handleSort('customerId')}
                  className="p-4 font-semibold cursor-pointer hover:text-slate-800 dark:hover:text-white select-none transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    Customer ID
                    <ArrowUpDown className="h-3 w-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('fullName')}
                  className="p-4 font-semibold cursor-pointer hover:text-slate-800 dark:hover:text-white select-none transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    Name
                    <ArrowUpDown className="h-3 w-3" />
                  </div>
                </th>
                <th className="p-4 font-semibold">NIC/Passport</th>
                <th className="p-4 font-semibold">Account #</th>
                <th className="p-4 font-semibold">Risk Category</th>
                <th
                  onClick={() => handleSort('outstandingBalance')}
                  className="p-4 font-semibold cursor-pointer hover:text-slate-800 dark:hover:text-white select-none transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    Outstanding
                    <ArrowUpDown className="h-3 w-3" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('dueDate')}
                  className="p-4 font-semibold cursor-pointer hover:text-slate-800 dark:hover:text-white select-none transition-colors"
                >
                  <div className="flex items-center gap-1.5">
                    Due Date
                    <ArrowUpDown className="h-3 w-3" />
                  </div>
                </th>
                <th className="p-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
              {isLoading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={8} className="p-4 h-12 bg-slate-100/50 dark:bg-slate-900/20" />
                  </tr>
                ))
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertCircle className="h-8 w-8 text-slate-400 dark:text-slate-600" />
                      <p>No customers found matching search filters.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                customers.map((c: any, index: number) => (
                  <tr
                    key={c.id}
                    className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                      index % 2 === 0 ? 'bg-slate-50/50 dark:bg-slate-900/10' : ''
                    }`}
                  >
                    <td className="p-4 font-semibold text-slate-900 dark:text-white">{c.customerId}</td>
                    <td className="p-4">{c.fullName}</td>
                    <td className="p-4 font-mono text-xs text-slate-500 dark:text-slate-400">{c.nicPassport}</td>
                    <td className="p-4 font-mono text-xs text-slate-500 dark:text-slate-400">{c.accountNumber}</td>
                    <td className="p-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          c.riskCategory === 'CRITICAL'
                            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20'
                            : c.riskCategory === 'HIGH'
                            ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20'
                            : c.riskCategory === 'MEDIUM'
                            ? 'bg-blue-55 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/20'
                            : 'bg-emerald-55 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20'
                        }`}
                      >
                        {c.riskCategory}
                      </span>
                    </td>
                    <td className="p-4 font-mono font-bold text-slate-900 dark:text-white">{formatLKR(c.outstandingBalance)}</td>
                    <td className="p-4 text-slate-500 dark:text-slate-400">{formatDate(c.dueDate)}</td>
                    <td className="p-4 text-right">
                      <Link
                        href={`/customers/${c.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline"
                      >
                        View Account
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {pagination.pages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 p-4">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Showing Page <span className="font-semibold text-slate-900 dark:text-white">{page}</span> of{' '}
              <span className="font-semibold text-slate-900 dark:text-white">{pagination.pages}</span>
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setPage(page + 1)}
                disabled={page === pagination.pages}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F172A] text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
