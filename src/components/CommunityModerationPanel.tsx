import { LoadingButton, LoadingIndicator } from './LoadingButton';
import { useAsyncAction } from '../hooks/useAsyncAction';
import React, { useEffect, useState } from "react";
import {
  apiClient,
  CommunityReport,
  errorMessage,
} from "../services/apiClient";

export function CommunityModerationPanel() {
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [status, setStatus] = useState<"open" | "resolved">("open");
  const [selected, setSelected] = useState<CommunityReport | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    setBusy(true);
    setError("");
    apiClient
      .getCommunityReports(status)
      .then((data) => {
        if (active) setReports(data);
      })
      .catch((error) => {
        if (active) setError(errorMessage(error));
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [status]);
  const mutation = useAsyncAction();
  const pending = mutation.pending;
  const locked = busy || mutation.busy;
  const run = (key: string, action: () => Promise<unknown>) => mutation.run(key, async () => {
    if (busy) return;
    setError("");
    try {
      await action();
      setReports(await apiClient.getCommunityReports(status));
      setSelected(null);
      setReason("");
    } catch (error) {
      setError(errorMessage(error));
    }
  });
  return (
    <section className="space-y-4 border-t pt-4">
      <h2 className="text-lg font-bold">Báo cáo cộng đồng</h2>
      <label>
        Trạng thái{" "}
        <select
          disabled={locked}
          className="rounded-xl border p-2"
          value={status}
          onChange={(event) => setStatus(event.target.value as typeof status)}
        >
          <option value="open">Chờ xem xét</option>
          <option value="resolved">Đã xem xét</option>
        </select>
      </label>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {busy && <LoadingIndicator /> }
      {!busy && !reports.length && <p>Chưa có báo cáo trong danh sách này.</p>}
      {reports.map((report) => (
        <article
          key={report.id}
          className="space-y-3 rounded-xl border bg-white p-4"
        >
          <p className="font-bold">
            {report.target_type === "post" ? "Bài viết" : "Phản hồi"} ·{" "}
            {report.target_status === "hidden" ? "Đã ẩn" : "Đang hiển thị"}
          </p>
          <p className="whitespace-pre-wrap break-words">{report.content}</p>
          <p>Lý do báo cáo: {report.reason}</p>
          <button
            disabled={locked}
            onClick={() => {
              setSelected(report);
              setReason("");
            }}
          >
            Xem xét nội dung
          </button>
          {selected?.id === report.id && (
            <div className="space-y-3">
              <label>
                Lý do quyết định
                <textarea
                  maxLength={1000}
                  className="block w-full rounded-xl border p-3"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              <div className="flex flex-wrap gap-4">
                <LoadingButton loading={pending === 'moderate' && selected?.id === report.id}
                  disabled={locked || !reason.trim()}
                  onClick={() =>
                    void run('moderate', () =>
                      apiClient.moderateCommunityContent(
                        report.target_type,
                        report.target_id,
                        report.target_status === "hidden"
                          ? "published"
                          : "hidden",
                        reason,
                      ),
                    )
                  }
                >
                  {report.target_status === "hidden"
                    ? "Hiển thị lại nội dung"
                    : "Ẩn nội dung"}
                </LoadingButton>
                <LoadingButton loading={pending === 'resolve' && selected?.id === report.id}
                  disabled={locked}
                  onClick={() =>
                    void run('resolve', () =>
                      apiClient.resolveCommunityReport(
                        report.id,
                        report.status === "open" ? "resolved" : "open",
                      ),
                    )
                  }
                >
                  {report.status === "open"
                    ? "Đánh dấu đã xem xét"
                    : "Mở lại báo cáo"}
                </LoadingButton>
              </div>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
