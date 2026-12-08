
"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Check,
  X,
  FileText,
  ExternalLink,
  Search,
} from "lucide-react";

import api from "@/lib/api";
import { apiErrorMessage } from "@/lib/adminData";

type ReferralStatus = "PENDING" | "ACCEPTED" | "REJECTED";

interface ReferralReq {
  id: string;
  studentName: string;
  email: string;
  targetRole: string;
  targetCompany: string;
  resumeUrl: string;
  message: string;
  status: ReferralStatus;
  createdAt: string;
}

interface BackendReferral {
  [key: string]: any;
}

// Extract referral list from different API response formats.
function getReferralList(data: any): BackendReferral[] {
  if (Array.isArray(data)) return data;

  if (Array.isArray(data?.referrals)) return data.referrals;
  if (Array.isArray(data?.applications)) return data.applications;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.referrals)) return data.data.referrals;
  if (Array.isArray(data?.data?.applications)) return data.data.applications;
  if (Array.isArray(data?.items)) return data.items;

  return [];
}

// Normalize backend status.
function normalizeStatus(status: string): ReferralStatus {
  const value = String(status || "").toLowerCase();

  if (
    value === "accepted" ||
    value === "pending" ||
    value === "reviewed" ||
    value === "interview"
  ) {
    return value === "accepted" ? "ACCEPTED" : "PENDING";
  }

  if (
    value === "rejected" ||
    value === "rejected_by_alumni"
  ) {
    return "REJECTED";
  }

  return "PENDING";
}

// Normalize backend application data.
function normalizeReferral(item: BackendReferral): ReferralReq {
  const student = item?.student || item?.user || {};
  const internship = item?.internship || {};
  const company = item?.company || internship?.company || {};
  const resume = item?.resume || student?.resume || {};

  const name =
    `${student?.firstName || ""} ${student?.lastName || ""}`.trim() ||
    student?.name ||
    item?.studentName ||
    "Student";

  const rawResumeUrl =
    item?.resumeUrl ||
    item?.fileUrl ||
    resume?.url ||
    resume?.fileUrl ||
    resume?.filePath ||
    resume?.path ||
    "";

  let resumeUrl = "";

  if (typeof rawResumeUrl === "string" && rawResumeUrl.trim()) {
    if (/^https?:\/\//i.test(rawResumeUrl)) {
      resumeUrl = rawResumeUrl;
    } else {
      const baseURL = api.defaults.baseURL || "http://localhost:3001";

      resumeUrl = `${baseURL.replace(/\/$/, "")}/${rawResumeUrl.replace(
        /^\//,
        ""
      )}`;
    }
  }

  return {
    id: String(item?.id ?? item?.applicationId ?? ""),
    studentName: name,
    email: student?.email || item?.email || "",

    targetRole:
      item?.targetRole ||
      item?.role ||
      internship?.title ||
      "Target role not specified",

    targetCompany:
      company?.name ||
      item?.targetCompany ||
      item?.companyName ||
      "Company not specified",

    resumeUrl,
    message: item?.message || item?.coverLetter || "",

    status: normalizeStatus(item?.status),
    createdAt: item?.createdAt || "",
  };
}

export default function ReferralRequestsPage() {
  const [requests, setRequests] = useState<ReferralReq[]>([]);
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load referral requests.
  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { data } = await api.get("/application/referrals");

      const list = getReferralList(data);

      const normalizedRequests = list
        .map(normalizeReferral)
        .filter((request) => request.id);

      setRequests(normalizedRequests);
    } catch (err) {
      setError(
        apiErrorMessage(err, "Unable to load referral requests.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  // Grant or decline referral.
  const handleAction = async (
    id: string,
    status: "pending" | "rejected_by_alumni"
  ) => {
    setActingId(id);
    setError(null);

    try {
      const { data } = await api.patch(
        `/application/${id}/status`,
        { status }
      );

      const updatedStatus = normalizeStatus(data?.status || status);

      setRequests((prev) =>
        prev.map((req) =>
          req.id === id
            ? { ...req, status: updatedStatus }
            : req
        )
      );
    } catch (err) {
      setError(
        apiErrorMessage(
          err,
          "Unable to update this referral request."
        )
      );
    } finally {
      setActingId(null);
    }
  };

  // Search functionality.
  const filtered = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return requests;

    return requests.filter((req) =>
      `${req.studentName} ${req.email} ${req.targetRole} ${req.targetCompany}`
        .toLowerCase()
        .includes(keyword)
    );
  }, [requests, search]);

  return (
    <div className="h-full flex flex-col overflow-hidden max-w-7xl mx-auto w-full">

      {/* Header and Search */}
      <div className="shrink-0 space-y-4 pb-4">

        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Referral Requests
          </h1>

          <p className="text-xs text-slate-500">
            Review student requests and refer qualified candidates to your company
          </p>
        </div>

        {/* Search */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm flex items-center">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />

            <input
              type="search"
              placeholder="Search student or position..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </div>
        </div>

        {/* Error */}
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 flex items-center justify-between gap-3"
          >
            <span>{error}</span>

            <button
              onClick={() => void loadRequests()}
              className="font-bold underline shrink-0"
            >
              Retry
            </button>
          </div>
        )}

      </div>

      {/* Referral Request List */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pb-2">

        {loading ? (
          <p className="py-12 text-center text-sm text-slate-500">
            Loading referral requests...
          </p>
        ) : filtered.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            {search
              ? "No requests match your search."
              : "No referral requests yet."}
          </p>
        ) : (
          filtered.map((req) => (

            <article
              key={req.id}
              className="bg-white border border-slate-200/80 p-5 rounded-2xl shadow-sm space-y-4"
            >

              {/* Student Information */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">

                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {req.studentName}
                  </h2>

                  <p className="text-xs text-slate-500">
                    {req.email}
                  </p>
                </div>

                {/* Status Badge */}
                <span
                  className={`px-2.5 py-1 rounded-md text-[10px] font-bold self-start sm:self-auto ${
                    req.status === "ACCEPTED"
                      ? "bg-emerald-50 text-emerald-700"
                      : req.status === "REJECTED"
                      ? "bg-rose-50 text-rose-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  {req.status === "PENDING"
                    ? "PENDING ALUMNI APPROVAL"
                    : req.status}
                </span>

              </div>

              {/* Application Details */}
              <div className="space-y-2 text-xs">

                <p className="font-bold text-slate-800">
                  Target Role:

                  <span className="text-emerald-600 ml-1">
                    {req.targetRole}
                  </span>

                  {" "}@ {req.targetCompany}
                </p>

                {req.message && (
                  <p className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-slate-600">
                    {req.message}
                  </p>
                )}

                <p className="text-slate-400">
                  Received{" "}
                  {req.createdAt
                    ? new Date(req.createdAt).toLocaleDateString()
                    : "date unavailable"}
                </p>

              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">

                {/* Resume */}
                {req.resumeUrl ? (
                  <a
                    href={req.resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-sky-600 hover:underline flex items-center gap-1 font-semibold"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    View Resume / Portfolio
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span className="text-xs text-slate-400">
                    No resume attached
                  </span>
                )}

                {/* Grant / Decline */}
                {req.status === "PENDING" && (
                  <div className="flex gap-2">

                    <button
                      disabled={actingId === req.id}
                      onClick={() =>
                        void handleAction(req.id, "rejected_by_alumni")
                      }
                      className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold rounded-lg transition flex items-center gap-1 disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                      {actingId === req.id ? "Saving..." : "Decline"}
                    </button>

                    <button
                      disabled={actingId === req.id}
                      onClick={() =>
                        void handleAction(req.id, "pending")
                      }
                      className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition flex items-center gap-1 shadow-sm disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />

                      {actingId === req.id
                        ? "Saving..."
                        : "Grant Referral"}
                    </button>

                  </div>
                )}

              </div>

            </article>

          ))
        )}

      </div>

    </div>
  );
}

