import React, { useEffect, useRef, useState } from "react";
import {
  apiClient,
  CommunityPost,
  CommunityPostInput,
  CommunityReply,
  errorMessage,
} from "../services/apiClient";

const field =
  "w-full rounded-xl border border-[#CBDACE] bg-white p-3 text-[#234B38]";
const button =
  "rounded-full border border-[#CBDACE] px-4 py-2 text-sm hover:bg-[#E7F1E7] disabled:opacity-50";
const emptyPost: CommunityPostInput = {
  title: "",
  content: "",
  topic: "Cảm xúc",
  replies_allowed: true,
};

export function CommunityScreen({ onBack }: { onBack: () => void }) {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [mine, setMine] = useState(false);
  const [topic, setTopic] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [topics, setTopics] = useState<string[]>([]);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [showPreferences, setShowPreferences] = useState(false);
  const [composer, setComposer] = useState<CommunityPostInput | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [selected, setSelected] = useState<CommunityPost | null>(null);
  const [replies, setReplies] = useState<CommunityReply[]>([]);
  const [replyText, setReplyText] = useState("");
  const [editReplyId, setEditReplyId] = useState<string | null>(null);
  const [report, setReport] = useState<{
    kind: "post" | "reply";
    id: string;
  } | null>(null);
  const [reason, setReason] = useState("");
  const [lastHidden, setLastHidden] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const sequence = useRef(0);
  const replySequence = useRef(0);
  const refresh = async () => {
    const sequenceId = ++sequence.current;
    setLoading(true);
    try {
      const data = await apiClient.getCommunityPosts(mine, topic, page);
      if (sequenceId === sequence.current) {
        setPosts(data.items);
        setTotal(data.total);
      }
    } finally {
      if (sequenceId === sequence.current) setLoading(false);
    }
  };
  useEffect(() => {
    setError("");
    void refresh().catch((error) => setError(errorMessage(error)));
    return () => {
      sequence.current++;
    };
  }, [mine, topic, page]);
  useEffect(() => {
    let active = true;
    apiClient
      .getCommunityPreferences()
      .then((data) => {
        if (active) {
          setTopics(data.available_topics);
          setBlocked(data.blocked_topics);
        }
      })
      .catch((error) => {
        if (active) setError(errorMessage(error));
      });
    return () => {
      active = false;
    };
  }, []);
  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  const openPost = async (post: CommunityPost) => {
    const sequenceId = ++replySequence.current;
    setSelected(post);
    setReplies([]);
    setReplyText("");
    setEditReplyId(null);
    await run(async () => {
      const data = await apiClient.getCommunityReplies(post.id);
      if (sequenceId === replySequence.current) setReplies(data);
    });
  };
  const removePost = async (post: CommunityPost) => {
    if (!window.confirm("Xóa bài viết và các phản hồi của bài này?")) return;
    await run(async () => {
      await apiClient.deleteCommunityPost(post.id);
      setSelected(null);
      await refresh();
      setNotice("Đã xóa bài viết.");
    });
  };
  return (
    <section className="mx-auto w-full max-w-4xl space-y-5 px-4 py-6 pb-24 text-[#234B38] md:px-8">
      <header className="flex items-center justify-between gap-3">
        <button className={button} onClick={onBack}>
          ← Quay lại
        </button>
        <h1 className="text-xl font-bold">Góc sẻ chia</h1>
        <button
          className={button}
          onClick={() => {
            setEditId(null);
            setComposer({ ...emptyPost });
          }}
        >
          Viết chia sẻ
        </button>
      </header>
      <p className="text-sm text-[#587563]">
        Chia sẻ công khai dưới biệt danh. Hãy tránh đưa thông tin cá nhân vào
        bài viết. Bạn có thể báo cáo nội dung để người quản lý xem xét.
      </p>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-[#E7F1E7] p-3">
          {notice}
        </p>
      )}
      {lastHidden && (
        <button
          disabled={busy}
          className={button}
          onClick={() =>
            void run(async () => {
              await apiClient.hideCommunityPost(lastHidden, false);
              setLastHidden(null);
              await refresh();
              setNotice("Đã hiển thị lại bài.");
            })
          }
        >
          Hoàn tác ẩn bài
        </button>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          aria-pressed={!mine}
          className={button}
          onClick={() => {
            setMine(false);
            setPage(1);
          }}
        >
          Bảng tin
        </button>
        <button
          aria-pressed={mine}
          className={button}
          onClick={() => {
            setMine(true);
            setPage(1);
          }}
        >
          Bài của tôi
        </button>
        <select
          className="rounded-xl border p-2"
          aria-label="Lọc chủ đề"
          value={topic}
          onChange={(event) => {
            setTopic(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Tất cả chủ đề</option>
          {topics.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <button
          className={button}
          onClick={() => setShowPreferences(!showPreferences)}
        >
          Chủ đề muốn ẩn
        </button>
        <button
          disabled={busy || loading}
          className={button}
          onClick={() => void run(refresh)}
        >
          Tải lại
        </button>
      </div>
      {showPreferences && (
        <fieldset className="space-y-3 rounded-2xl border bg-white p-4">
          <legend className="font-bold">Ẩn khỏi bảng tin của bạn</legend>
          <div className="flex flex-wrap gap-4">
            {topics.map((item) => (
              <label key={item} className="flex gap-2">
                <input
                  type="checkbox"
                  checked={blocked.includes(item)}
                  onChange={(event) =>
                    setBlocked((current) =>
                      event.target.checked
                        ? [...current, item]
                        : current.filter((value) => value !== item),
                    )
                  }
                />
                {item}
              </label>
            ))}
          </div>
          <button
            disabled={busy}
            className={button}
            onClick={() =>
              void run(async () => {
                const data = await apiClient.saveCommunityPreferences(blocked);
                setBlocked(data.blocked_topics);
                await refresh();
                setNotice("Đã lưu lựa chọn chủ đề.");
              })
            }
          >
            Lưu chủ đề ẩn
          </button>
        </fieldset>
      )}
      {loading ? (
        <p role="status">Đang tải chia sẻ…</p>
      ) : (
        !posts.length && <p>Chưa có bài viết trong danh sách này.</p>
      )}
      {!loading &&
        posts.map((post) => (
          <article
            key={post.id}
            className="space-y-3 rounded-3xl border border-[#DCE3D8] bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap justify-between gap-2 text-xs text-[#587563]">
              <span>
                {post.alias}
                {post.is_own && " · Bạn"} · {post.topic}
              </span>
              <time>{new Date(post.created_at).toLocaleString("vi-VN")}</time>
            </div>
            {post.status === "hidden" && (
              <p className="font-bold">Bài đang được người quản lý ẩn.</p>
            )}
            {post.content_warning && (
              <p className="rounded-xl bg-amber-50 p-2">
                Lưu ý nội dung: {post.content_warning}
              </p>
            )}
            {post.title && <h2 className="text-lg font-bold">{post.title}</h2>}
            <p className="whitespace-pre-wrap break-words">{post.content}</p>
            <div className="flex flex-wrap gap-2">
              <button
                className={button}
                disabled={busy}
                onClick={() => void openPost(post)}
              >
                Phản hồi ({post.reply_count})
              </button>
              {post.is_own ? (
                <>
                  <button
                    className={button}
                    onClick={() => {
                      setEditId(post.id);
                      setComposer({
                        title: post.title,
                        content: post.content,
                        topic: post.topic,
                        replies_allowed: post.replies_allowed,
                      });
                    }}
                  >
                    Sửa bài
                  </button>
                  <button
                    disabled={busy}
                    className={button}
                    onClick={() => void removePost(post)}
                  >
                    Xóa bài
                  </button>
                </>
              ) : (
                <>
                  <button
                    className={button}
                    onClick={() => {
                      setReport({ kind: "post", id: post.id });
                      setReason("");
                    }}
                  >
                    Báo cáo bài
                  </button>
                  <button
                    disabled={busy}
                    className={button}
                    onClick={() =>
                      void run(async () => {
                        await apiClient.hideCommunityPost(post.id);
                        setLastHidden(post.id);
                        await refresh();
                        setNotice("Đã ẩn bài khỏi bảng tin.");
                      })
                    }
                  >
                    Ẩn bài
                  </button>
                </>
              )}
            </div>
          </article>
        ))}
      <nav aria-label="Trang cộng đồng" className="flex justify-center gap-4">
        <button
          className={button}
          disabled={page <= 1 || loading || busy}
          onClick={() => setPage(page - 1)}
        >
          Trang trước
        </button>
        <span className="self-center">Trang {page}</span>
        <button
          className={button}
          disabled={page * 20 >= total || loading || busy}
          onClick={() => setPage(page + 1)}
        >
          Trang sau
        </button>
      </nav>
      {composer && (
        <div className="ui-overlay fixed inset-0 z-[75] flex items-center justify-center overflow-auto bg-[#173E30]/40 p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-label={editId ? "Sửa chia sẻ" : "Viết chia sẻ"}
            className="ui-dialog max-h-[90vh] w-full max-w-xl space-y-4 overflow-auto rounded-3xl bg-[#FAF7EE] p-6"
            onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                if (editId)
                  await apiClient.updateCommunityPost(editId, composer);
                else await apiClient.createCommunityPost(composer);
                setComposer(null);
                await refresh();
                setNotice("Đã lưu chia sẻ.");
              });
            }}
          >
            <h2 className="text-xl font-bold">
              {editId ? "Sửa chia sẻ" : "Viết chia sẻ"}
            </h2>
            <label className="block">
              Tiêu đề
              <input
                className={field}
                maxLength={160}
                value={composer.title}
                onChange={(event) =>
                  setComposer({ ...composer, title: event.target.value })
                }
              />
            </label>
            <label className="block">
              Chủ đề
              <select
                className={field}
                value={composer.topic}
                onChange={(event) =>
                  setComposer({ ...composer, topic: event.target.value })
                }
              >
                {topics.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="block">
              Nội dung
              <textarea
                required
                maxLength={5000}
                rows={7}
                className={field}
                value={composer.content}
                onChange={(event) =>
                  setComposer({ ...composer, content: event.target.value })
                }
              />
            </label>
            <label className="flex gap-2">
              <input
                type="checkbox"
                checked={composer.replies_allowed}
                onChange={(event) =>
                  setComposer({
                    ...composer,
                    replies_allowed: event.target.checked,
                  })
                }
              />
              Cho phép phản hồi
            </label>
            {error && (
              <p role="alert" className="text-red-700">
                {error}
              </p>
            )}
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={busy || !composer.content.trim()}
                className={button}
              >
                Lưu chia sẻ
              </button>
              <button
                type="button"
                disabled={busy}
                className={button}
                onClick={() => setComposer(null)}
              >
                Đóng
              </button>
            </div>
          </form>
        </div>
      )}
      {selected && (
        <div className="ui-overlay fixed inset-0 z-[70] flex items-center justify-center bg-[#173E30]/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Phản hồi bài viết"
            className="ui-dialog max-h-[90vh] w-full max-w-xl space-y-4 overflow-auto rounded-3xl bg-[#FAF7EE] p-6"
          >
            <header className="flex justify-between gap-3">
              <h2 className="font-bold">
                {selected.title || "Phản hồi chia sẻ"}
              </h2>
              <button
                className={button}
                disabled={busy}
                onClick={() => {
                  replySequence.current++;
                  setSelected(null);
                }}
              >
                Đóng
              </button>
            </header>
            {error && (
              <p role="alert" className="text-red-700">
                {error}
              </p>
            )}
            {notice && <p role="status">{notice}</p>}
            {busy && <p role="status">Đang xử lý…</p>}
            {!busy && !replies.length && <p>Chưa có phản hồi.</p>}
            {replies.map((reply) => (
              <article
                key={reply.id}
                className="space-y-2 rounded-xl border bg-white p-3"
              >
                <p className="text-xs">
                  {reply.alias}
                  {reply.is_own && " · Bạn"}
                  {reply.status === "hidden" && " · Đã được ẩn"}
                </p>
                <p className="whitespace-pre-wrap break-words">
                  {reply.content}
                </p>
                <div className="flex gap-3">
                  {reply.is_own ? (
                    <>
                      <button
                        className={button}
                        onClick={() => {
                          setReplyText(reply.content);
                          setEditReplyId(reply.id);
                        }}
                      >
                        Sửa phản hồi
                      </button>
                      <button
                        disabled={busy}
                        className={button}
                        onClick={() => {
                          if (window.confirm("Xóa phản hồi này?"))
                            void run(async () => {
                              await apiClient.deleteCommunityReply(reply.id);
                              setReplies((current) =>
                                current.filter((item) => item.id !== reply.id),
                              );
                              await refresh();
                            });
                        }}
                      >
                        Xóa phản hồi
                      </button>
                    </>
                  ) : (
                    <button
                      className={button}
                      onClick={() => {
                        setReport({ kind: "reply", id: reply.id });
                        setReason("");
                      }}
                    >
                      Báo cáo phản hồi
                    </button>
                  )}
                </div>
              </article>
            ))}
            {selected.replies_allowed && selected.status === "published" ? (
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void run(async () => {
                    const reply = editReplyId
                      ? await apiClient.updateCommunityReply(
                          editReplyId,
                          replyText,
                        )
                      : await apiClient.createCommunityReply(
                          selected.id,
                          replyText,
                        );
                    setReplies((current) =>
                      editReplyId
                        ? current.map((item) =>
                            item.id === reply.id ? reply : item,
                          )
                        : [...current, reply],
                    );
                    setReplyText("");
                    setEditReplyId(null);
                    await refresh();
                  });
                }}
              >
                <label className="block">
                  {editReplyId ? "Sửa phản hồi" : "Viết phản hồi"}
                  <textarea
                    required
                    maxLength={2000}
                    className={field}
                    value={replyText}
                    onChange={(event) => setReplyText(event.target.value)}
                  />
                </label>
                <button disabled={busy || !replyText.trim()} className={button}>
                  {editReplyId ? "Lưu phản hồi" : "Gửi phản hồi"}
                </button>
                {editReplyId && (
                  <button
                    type="button"
                    className={button}
                    onClick={() => {
                      setEditReplyId(null);
                      setReplyText("");
                    }}
                  >
                    Hủy sửa
                  </button>
                )}
              </form>
            ) : (
              <p>Bài viết đã đóng phản hồi.</p>
            )}
          </section>
        </div>
      )}
      {report && (
        <div className="ui-overlay fixed inset-0 z-[80] flex items-center justify-center bg-[#173E30]/40 p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Báo cáo nội dung"
            className="ui-dialog w-full max-w-lg space-y-4 rounded-3xl bg-[#FAF7EE] p-6"
            onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                const data = await apiClient.reportCommunityContent(
                  report.kind,
                  report.id,
                  reason,
                );
                setReport(null);
                setNotice(data.message);
              });
            }}
          >
            <h2 className="font-bold">Báo cáo nội dung</h2>
            <label className="block">
              Lý do
              <textarea
                required
                maxLength={1000}
                rows={4}
                className={field}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="text-red-700">
                {error}
              </p>
            )}
            <button disabled={busy || !reason.trim()} className={button}>
              Gửi báo cáo
            </button>
            <button
              type="button"
              disabled={busy}
              className={button}
              onClick={() => setReport(null)}
            >
              Đóng
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
