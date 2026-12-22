import { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import VerseMarkdown from "../components/VerseMarkdown";
import {
  createPage,
  deletePage,
  getBookForAdmin,
  getPageForAdmin,
  getPagesForAdmin,
  updatePage,
} from "../services/booksService";

const PAGE_SIZE = 20;
const MAX_CONTENT_BYTES = 65_535;
const primaryButtonClass = "motion-press inline-flex items-center justify-center gap-2 rounded-full bg-[#783b30] px-5 py-2.5 font-semibold text-[#fff7ea] shadow-[0_7px_18px_rgba(74,31,25,0.18)] transition duration-150 hover:-translate-y-0.5 hover:bg-[#5f2d26] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#bd795e] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:hover:transform-none";
const secondaryButtonClass = "motion-press inline-flex items-center justify-center gap-2 rounded-full border border-[#8249343d] bg-[#fff9ed] px-4 py-2.5 font-semibold text-[#694d3d] transition hover:bg-[#82493414] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bd795e] disabled:cursor-not-allowed disabled:opacity-50";
const smallButtonClass = "motion-press inline-flex items-center justify-center gap-1.5 rounded-full border border-[#8249343d] px-3 py-1.5 text-sm font-semibold text-[#783b30] transition-colors hover:bg-[#82493414] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bd795e] disabled:cursor-not-allowed disabled:opacity-50";
const fieldClass = "mt-2 w-full rounded-xl border border-[#8b68444d] bg-[#fffdf8] px-4 py-3 text-[#3b2314] outline-none transition focus:border-[#9b4635] focus:ring-2 focus:ring-[#9b463526]";

function parsePage(response) {
  if (Array.isArray(response)) return { items: response, totalPages: 1 };
  const items = response?.content ?? response?.items;
  if (!Array.isArray(items)) throw new Error("The server returned an unexpected page list.");
  const metadata = response.page ?? response;
  return { items, totalPages: metadata.totalPages ?? null };
}

async function findNextPageNumber(bookId) {
  const first = parsePage(await getPagesForAdmin(bookId, { page: 0, size: 1 }));
  if (first.items.length === 0) return 1;
  const last = first.totalPages > 1
    ? parsePage(await getPagesForAdmin(bookId, { page: first.totalPages - 1, size: 1 }))
    : first;
  return Math.max(...last.items.map((item) => item.pageNumber)) + 1;
}

export default function ManageBookPages() {
  const { id } = useParams();
  const [book, setBook] = useState(null);
  const [bookError, setBookError] = useState("");
  const [pageIndex, setPageIndex] = useState(0);
  const [revision, setRevision] = useState(0);
  const [listResult, setListResult] = useState({ pageIndex: null, revision: null, items: [], totalPages: null, error: "" });
  const [nextPageNumber, setNextPageNumber] = useState(null);
  const [form, setForm] = useState({ pageNumber: "", content: "" });
  const [editingNumber, setEditingNumber] = useState(null);
  const [loadingPage, setLoadingPage] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingNumber, setDeletingNumber] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const editorTouched = useRef(false);

  useEffect(() => {
    let active = true;
    getBookForAdmin(id)
      .then((result) => { if (active) setBook(result); })
      .catch((requestError) => { if (active) setBookError(requestError.response?.data?.message || "Could not load this book."); });
    findNextPageNumber(id)
      .then((number) => {
        if (!active) return;
        setNextPageNumber(number);
        if (!editorTouched.current) setForm({ pageNumber: String(number), content: "" });
      })
      .catch(() => {
        if (!active) return;
        setNextPageNumber(1);
        if (!editorTouched.current) setForm({ pageNumber: "1", content: "" });
        setError("Could not suggest the next page number. Enter an unused number before saving.");
      });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    let active = true;
    getPagesForAdmin(id, { page: pageIndex, size: PAGE_SIZE })
      .then((response) => {
        if (active) setListResult({ pageIndex, revision, ...parsePage(response), error: "" });
      })
      .catch((requestError) => {
        if (active) setListResult({ pageIndex, revision, items: [], totalPages: null, error: requestError.response?.data?.message || "Could not load the pages." });
      });
    return () => { active = false; };
  }, [id, pageIndex, revision]);

  const listLoading = listResult.pageIndex !== pageIndex || listResult.revision !== revision;
  const hasNext = !listLoading && (listResult.totalPages == null
    ? listResult.items.length === PAGE_SIZE
    : pageIndex + 1 < listResult.totalPages);

  const startNew = () => {
    editorTouched.current = true;
    setEditingNumber(null);
    setForm({ pageNumber: String(nextPageNumber ?? 1), content: "" });
    setError("");
    setNotice("");
  };

  const startEdit = async (pageNumber) => {
    editorTouched.current = true;
    setLoadingPage(pageNumber);
    setError("");
    setNotice("");
    try {
      const page = await getPageForAdmin(id, pageNumber);
      setEditingNumber(pageNumber);
      setForm({ pageNumber: String(page.pageNumber), content: page.content ?? "" });
    } catch (requestError) {
      setError(requestError.response?.data?.message || `Could not load page ${pageNumber}.`);
    } finally {
      setLoadingPage(null);
    }
  };

  const save = async (event) => {
    event.preventDefault();
    const pageNumber = Number(form.pageNumber);
    const content = form.content.trim();
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || !content) {
      setError("Enter a positive page number and the complete page text.");
      return;
    }
    if (new TextEncoder().encode(content).length > MAX_CONTENT_BYTES) {
      setError("Page text is too long. Keep it under 65,535 UTF-8 bytes.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const payload = { pageNumber, content };
      if (editingNumber == null) await createPage(id, payload);
      else await updatePage(id, editingNumber, payload);
      setNotice(`Page ${pageNumber} ${editingNumber == null ? "added" : "updated"}. You can continue with page ${pageNumber + 1}.`);
      setNextPageNumber((current) => Math.max(current ?? 1, pageNumber + 1));
      setEditingNumber(null);
      setForm({ pageNumber: String(pageNumber + 1), content: "" });
      setRevision((value) => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.message || `Could not ${editingNumber == null ? "add" : "update"} page ${pageNumber}. Please try again.`);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (pageNumber) => {
    if (!window.confirm(`Delete page ${pageNumber}? This cannot be undone.`)) return;
    setDeletingNumber(pageNumber);
    setError("");
    setNotice("");
    try {
      await deletePage(id, pageNumber);
      if (editingNumber === pageNumber) startNew();
      setNotice(`Page ${pageNumber} deleted.`);
      if (listResult.items.length === 1 && pageIndex > 0) setPageIndex(pageIndex - 1);
      else setRevision((value) => value + 1);
    } catch (requestError) {
      setError(requestError.response?.data?.message || `Could not delete page ${pageNumber}.`);
    } finally {
      setDeletingNumber(null);
    }
  };

  return (
    <main className="motion-page mx-auto w-full max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center gap-5">
        <Link to="/admin" className="inline-flex items-center gap-2 font-semibold !text-[#d3a77c] !no-underline transition hover:!text-[#f4e9d2]"><ArrowLeft size={17} aria-hidden="true" />Back to dashboard</Link>
        <Link to={`/admin/books/${id}/edit`} className="font-semibold !text-[#d3a77c] !no-underline transition hover:!text-[#f4e9d2]">Edit book details</Link>
      </div>
      <header className="mb-8 text-[#fff7ea]">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-[#e8d5b0]">Collection management</p>
        <h1 className="mb-2 text-4xl font-bold">Pages for {book?.title ?? "this book"}</h1>
        <p className="mb-0 max-w-2xl text-[#f4e9d2]">Add numbered pages in reading order. Save one page, then continue with the next.</p>
        {bookError && <p role="alert" className="mt-3 text-[#ffb8a8]">{bookError}</p>}
      </header>

      {error && <p role="alert" className="mb-5 rounded-xl border border-[#ffb8a833] bg-[#a8323210] px-4 py-3 text-[#ffb8a8]">{error}</p>}
      {notice && <p role="status" className="mb-5 rounded-xl border border-[#c9dfba66] bg-[#e8f4dc] px-4 py-3 text-[#36582d]">{notice}</p>}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
        <section className="rounded-3xl border border-[#8b684433] bg-[#fff9ed] p-5 shadow-xl sm:p-7" aria-labelledby="page-list-heading">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 id="page-list-heading" className="mb-0 text-2xl font-semibold text-[#5f2d26]">Book pages</h2>
            <button type="button" className={smallButtonClass} onClick={startNew} disabled={nextPageNumber == null || saving || loadingPage != null}><Plus size={15} aria-hidden="true" />New page</button>
          </div>
          {listLoading ? <p role="status" className="text-[#766253]">Loading pages...</p> : listResult.error ? <p role="alert" className="text-[#963d35]">{listResult.error}</p> : (
            <ul className="motion-stagger mb-0 list-none space-y-2 p-0">
              {listResult.items.map((item) => (
                <li key={item.pageNumber} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#8b684433] bg-[#f7ecdb] px-3 py-2">
                  <span className="font-semibold text-[#5f2d26]">Page {item.pageNumber}</span>
                  <span className="flex items-center gap-2">
                    <button type="button" className={smallButtonClass} disabled={loadingPage != null || deletingNumber != null || saving} onClick={() => startEdit(item.pageNumber)} aria-label={`Edit page ${item.pageNumber}`}><Pencil size={14} aria-hidden="true" />Edit</button>
                    <button type="button" className={`${smallButtonClass} border-[#a84b453d] text-[#963d35] hover:bg-[#a84b4514]`} disabled={loadingPage != null || deletingNumber != null || saving} onClick={() => remove(item.pageNumber)} aria-label={`Delete page ${item.pageNumber}`}><Trash2 size={14} aria-hidden="true" />Delete</button>
                  </span>
                </li>
              ))}
              {listResult.items.length === 0 && <li className="py-5 text-center text-[#766253]">No pages yet. Start with page 1.</li>}
            </ul>
          )}
          <div className="mt-5 flex items-center justify-end gap-3 text-sm text-[#5f2d26]">
            <button type="button" className={smallButtonClass} disabled={pageIndex === 0 || listLoading} onClick={() => setPageIndex((current) => current - 1)}><ChevronLeft size={15} aria-hidden="true" />Previous</button>
            <span>{pageIndex + 1}{!listLoading && listResult.totalPages != null ? ` / ${Math.max(1, listResult.totalPages)}` : ""}</span>
            <button type="button" className={smallButtonClass} disabled={!hasNext || !!listResult.error} onClick={() => setPageIndex((current) => current + 1)}>Next<ChevronRight size={15} aria-hidden="true" /></button>
          </div>
        </section>

        <div className="space-y-6">
          <form onSubmit={save} className="home-paper-texture rounded-3xl border border-[#fff6e08c] bg-[#ead8b5] p-5 text-[#34251d] shadow-[0_22px_55px_rgba(8,3,4,0.2)] sm:p-7">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#6f4c2f26] pb-4">
              <h2 className="mb-0 text-2xl font-semibold text-[#5f2d26]">{editingNumber == null ? "Add a page" : `Edit page ${editingNumber}`}</h2>
              {editingNumber != null && <button type="button" className={secondaryButtonClass} onClick={startNew} disabled={saving}><X size={15} aria-hidden="true" />Cancel edit</button>}
            </div>
            {nextPageNumber == null ? <p role="status" className="text-[#675447]">Preparing the next page number...</p> : <div className="space-y-5">
              <div>
                <label htmlFor="book-page-number" className="block text-sm font-semibold text-[#5f2d26]">Page number</label>
                <input id="book-page-number" type="number" min="1" step="1" required className={fieldClass} value={form.pageNumber} onChange={(event) => setForm((current) => ({ ...current, pageNumber: event.target.value }))} disabled={saving || loadingPage != null} />
                <p className="mb-0 mt-2 text-xs text-[#766253]">Use a unique number. Pages appear in numerical order.</p>
              </div>
              <div>
                <label htmlFor="book-page-content" className="block text-sm font-semibold text-[#5f2d26]">Page text</label>
                <textarea id="book-page-content" rows={14} required className={`${fieldClass} min-h-72 resize-y`} value={form.content} onChange={(event) => setForm((current) => ({ ...current, content: event.target.value }))} placeholder="Enter the complete text for this page" disabled={saving || loadingPage != null} />
                <p className="mb-0 mt-2 text-xs text-[#766253]">For four-line verses, put each line on its own row and leave a blank line between stanzas. Markdown headings, lists, and emphasis also work.</p>
              </div>
              <button type="submit" className={primaryButtonClass} disabled={saving || loadingPage != null}><Save size={17} aria-hidden="true" />{saving ? "Saving..." : editingNumber == null ? "Save and add next page" : "Save page changes"}</button>
            </div>}
          </form>

          <aside className="rounded-3xl border border-[#eed8b333] bg-[#eed8b30e] p-5 text-[#f4e9d2] sm:p-7" aria-label="Page preview">
            <div className="mb-4 flex items-center gap-2"><BookOpen size={18} className="text-[#d3a77c]" aria-hidden="true" /><h2 className="mb-0 text-lg font-semibold">Page preview</h2></div>
            <div className="home-manuscript-texture min-h-36 overflow-hidden rounded-xl border border-[#fff6e08c] bg-[#f4e8cf] p-5 text-[#4d372b]">
              <p className="mb-4 text-xs font-bold uppercase tracking-widest text-[#8d4836]">Page {form.pageNumber || "—"}</p>
              {form.content.trim() ? <div className="break-words [&_h1]:mb-4 [&_h1]:text-2xl [&_h2]:mb-3 [&_h2]:text-xl [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6"><VerseMarkdown>{form.content}</VerseMarkdown></div> : <p className="text-sm text-[#766253]">Your page text will appear here as you write.</p>}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
