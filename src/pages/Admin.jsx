import { useEffect, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  deletePrayer,
  getPrayerById,
  getPrayers,
  updatePrayer,
} from "../services/prayerService";
import {
  deleteBook,
  getAllBooks,
} from "../services/booksService";

const PAGE_SIZE = 20;
const inputClass = "w-full rounded-xl border border-[#8b68444d] bg-white px-4 py-2.5 text-[#3b2314] outline-none focus:border-[#9b4635]";
const buttonClass = "motion-press inline-flex items-center justify-center gap-2 rounded-full bg-[#783b30] px-5 py-2.5 font-semibold text-[#fff7ea] shadow-[0_7px_18px_rgba(74,31,25,0.18)] transition duration-150 hover:-translate-y-0.5 hover:bg-[#5f2d26] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#bd795e] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:hover:transform-none";
const secondaryButtonClass = "motion-press inline-flex items-center justify-center gap-2 rounded-full border border-[#8249343d] bg-[#fff9ed] px-5 py-2.5 font-semibold text-[#694d3d] transition duration-150 hover:bg-[#82493414] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#bd795e] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none";
const rowButtonClass = "motion-press inline-flex items-center justify-center gap-1.5 rounded-full border border-[#8249343d] px-3 py-1.5 text-sm font-semibold text-[#783b30] transition-colors hover:bg-[#82493414] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bd795e] disabled:cursor-not-allowed disabled:opacity-50";
const deleteButtonClass = "motion-press inline-flex items-center justify-center gap-1.5 rounded-full border border-[#a84b453d] px-3 py-1.5 text-sm font-semibold text-[#963d35] transition-colors hover:bg-[#a84b4514] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a84b45] disabled:cursor-not-allowed disabled:opacity-50";
const pagerButtonClass = "motion-press inline-flex items-center justify-center gap-1 rounded-full border border-[#8249343d] px-3 py-1.5 font-semibold text-[#783b30] transition-colors hover:bg-[#82493414] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#bd795e] disabled:cursor-not-allowed disabled:opacity-40";

function parsePage(response) {
  if (Array.isArray(response)) return { items: response, totalPages: 1 };
  const items = response?.content ?? response?.items;
  if (!Array.isArray(items)) throw new Error("The server returned an unexpected list.");
  const metadata = response.page ?? response;
  return {
    items,
    totalPages: metadata.totalPages ?? (metadata.totalElements != null
      ? Math.ceil(metadata.totalElements / PAGE_SIZE)
      : null),
  };
}

function getId(item) {
  return item.id ?? item.bookId ?? item.number;
}

function AdminSection({ type, list, getOne, update, remove }) {
  const isPrayer = type === "prayer";
  const label = isPrayer ? "Prayer" : "Book";
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState({ page: null, revision: null, items: [], totalPages: null, error: "" });
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(null);
  const [formLoading, setFormLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    list({ page, size: PAGE_SIZE })
      .then((response) => {
        if (active) setResult({ page, revision, ...parsePage(response), error: "" });
      })
      .catch((error) => {
        if (active) setResult({ page, revision, items: [], totalPages: null, error: error.response?.data?.message || error.message || `Failed to load ${type}s.` });
      });
    return () => { active = false; };
  }, [list, page, revision, type]);

  const startEdit = async (item) => {
    const id = getId(item);
    if (id == null) return;
    if (!isPrayer) {
      navigate(`/admin/books/${id}/edit`);
      return;
    }
    setBusyId(id);
    setActionError("");
    setNotice("");
    try {
      const details = await getOne(id);
      setEditing(id);
      setForm({ name: details.name ?? "", content: details.content ?? "" });
    } catch (error) {
      setActionError(error.response?.data?.message || `Failed to load ${label.toLowerCase()} details.`);
    } finally {
      setBusyId(null);
    }
  };

  const save = async (event) => {
    event.preventDefault();
    setFormLoading(true);
    setActionError("");
    try {
      await update(editing, form);
      setNotice(`${label} updated.`);
      setForm(null);
      setEditing(null);
      setRevision((value) => value + 1);
    } catch (error) {
      setActionError(error.response?.data?.message || `Failed to save ${label.toLowerCase()}.`);
    } finally {
      setFormLoading(false);
    }
  };

  const deleteItem = async (item) => {
    const id = getId(item);
    if (id == null || !window.confirm(`Delete “${item.name ?? item.title ?? label}”? This cannot be undone.`)) return;
    setBusyId(id);
    setActionError("");
    setNotice("");
    try {
      await remove(id);
      setNotice(`${label} deleted.`);
      if (result.items.length === 1 && page > 0) setPage(page - 1);
      else setRevision((value) => value + 1);
    } catch (error) {
      setActionError(error.response?.data?.message || `Failed to delete ${label.toLowerCase()}.`);
    } finally {
      setBusyId(null);
    }
  };

  const loading = result.page !== page || result.revision !== revision;
  const hasNext = !loading && (result.totalPages == null
    ? result.items.length === PAGE_SIZE
    : page + 1 < result.totalPages);

  return (
    <section className="rounded-3xl border border-[#8b684433] bg-[#fff9ed] p-5 shadow-xl sm:p-8" aria-labelledby={`${type}-heading`}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id={`${type}-heading`} className="mb-1 text-2xl font-bold text-[#5f2d26]">{label}s</h2>
          <p className="mb-0 text-sm text-[#766253]">Manage the {type}s in the collection.</p>
        </div>
        {isPrayer ? (
          <Link className={`${buttonClass} !text-[#fff7ea] !no-underline hover:!text-[#fff7ea]`} to="/admin/prayers/new">
            <Plus size={18} strokeWidth={2} aria-hidden="true" />
            Add new prayer
          </Link>
        ) : (
          <Link className={`${buttonClass} !text-[#fff7ea] !no-underline hover:!text-[#fff7ea]`} to="/admin/books/new">
            <Plus size={18} strokeWidth={2} aria-hidden="true" />
            Add new book
          </Link>
        )}
      </div>

      {actionError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{actionError}</p>}
      {notice && <p role="status" className="rounded-xl bg-green-50 p-3 text-green-800">{notice}</p>}

      {form && (
        <form onSubmit={save} className="motion-panel mb-6 space-y-4 rounded-2xl border border-[#8b684433] bg-[#f7ecdb] p-5">
          <h3 className="text-xl font-semibold text-[#5f2d26]">Edit prayer</h3>
          <label className="block text-sm font-semibold text-[#5f2d26]">
            Name
            <input className={`mt-2 ${inputClass}`} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          </label>
          <label className="block text-sm font-semibold text-[#5f2d26]">
            Content
            <textarea className={`mt-2 ${inputClass}`} rows={10} value={form.content} onChange={(event) => setForm({ ...form, content: event.target.value })} required />
            <span className="mt-2 block text-xs font-normal text-[#766253]">For four-line verses, put each line on its own row and leave a blank line between stanzas.</span>
          </label>
          <div className="flex gap-3">
            <button type="submit" disabled={formLoading} className={buttonClass}>
              <Save size={17} aria-hidden="true" />
              {formLoading ? "Saving..." : `Save ${type}`}
            </button>
            <button type="button" disabled={formLoading} className={secondaryButtonClass} onClick={() => setForm(null)}>
              <X size={17} aria-hidden="true" />
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? <p role="status">Loading {type}s...</p> : result.error ? (
        <p role="alert" className="text-red-800">{result.error}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[450px] border-collapse text-left">
            <thead><tr className="border-b-2 border-[#8b68444d] text-[#5f2d26]"><th scope="col" className="px-3 py-3">{isPrayer ? "Prayer name" : "Book title"}</th><th scope="col" className="px-3 py-3">Actions</th></tr></thead>
            <tbody className="motion-stagger">
              {result.items.map((item, index) => (
                <tr key={getId(item) ?? index} className="border-b border-[#8b684433] transition-colors hover:bg-[#f1e4d1] focus-within:bg-[#f1e4d1]">
                  <td className="px-3 py-4 text-[#3b2314]">{isPrayer ? item.name || "Untitled prayer" : item.title || item.name || "Untitled book"}</td>
                  <td className="whitespace-nowrap px-3 py-4">
                    <div className="flex items-center gap-2">
                      <button type="button" disabled={loading || busyId != null} onClick={() => startEdit(item)} className={rowButtonClass} aria-label={`Edit ${item.name ?? item.title ?? label}`}>
                        <Pencil size={14} aria-hidden="true" />
                        Edit
                      </button>
                      {!isPrayer && getId(item) != null && (
                        <Link to={`/admin/books/${getId(item)}/pages`} className={`${rowButtonClass} !text-[#783b30] !no-underline hover:!text-[#5f2d26]`} aria-label={`Manage pages for ${item.title ?? item.name ?? "book"}`}>
                          <BookOpen size={14} aria-hidden="true" />
                          Pages
                        </Link>
                      )}
                      <button type="button" disabled={loading || busyId != null} onClick={() => deleteItem(item)} className={deleteButtonClass} aria-label={`Delete ${item.name ?? item.title ?? label}`}>
                        <Trash2 size={14} aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {result.items.length === 0 && <tr><td colSpan="2" className="px-3 py-6 text-center text-[#766253]">No {type}s found.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-5 flex items-center justify-end gap-3 text-sm text-[#5f2d26]">
        <button type="button" disabled={page === 0 || loading} onClick={() => setPage(page - 1)} className={pagerButtonClass}>
          <ChevronLeft size={16} aria-hidden="true" />
          Previous
        </button>
        <span>Page {page + 1}{!loading && result.totalPages != null ? ` of ${Math.max(1, result.totalPages)}` : ""}</span>
        <button type="button" disabled={!hasNext || !!result.error} onClick={() => setPage(page + 1)} className={pagerButtonClass}>
          Next
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

export default function Admin() {
  return (
    <main className="motion-page mx-auto w-full max-w-6xl px-4 pb-20 pt-10 sm:px-6">
      <header className="mb-8 text-[#fff7ea]">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-[#e8d5b0]">Collection management</p>
        <h1 className="mb-2 text-4xl font-bold">Admin dashboard</h1>
        <p className="mb-0 text-[#f4e9d2]">Add, edit, and remove prayers and books.</p>
      </header>
      <div className="space-y-8">
        <AdminSection type="prayer" list={getPrayers} getOne={getPrayerById} update={updatePrayer} remove={deletePrayer} />
        <AdminSection type="book" list={getAllBooks} remove={deleteBook} />
      </div>
    </main>
  );
}
