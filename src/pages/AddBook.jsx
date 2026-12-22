import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Save } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { createBook, getBookForAdmin, updateBook } from "../services/booksService";

const emptyForm = {
  title: "",
  author: "",
  description: "",
  language: "",
  coverImageUrl: "",
  source: "",
  license: "",
  attribution: "",
  publicationStatus: "DRAFT",
};
const fieldClass = "mt-2 w-full rounded-xl border border-[#8b68444d] bg-[#fffdf8] px-4 py-3 text-[#3b2314] outline-none transition focus:border-[#9b4635] focus:ring-2 focus:ring-[#9b463526]";
const primaryButtonClass = "motion-press inline-flex items-center justify-center gap-2 rounded-full bg-[#783b30] px-6 py-3 font-semibold text-[#fff7ea] shadow-[0_7px_18px_rgba(74,31,25,0.18)] transition duration-150 hover:-translate-y-0.5 hover:bg-[#5f2d26] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#bd795e] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:hover:transform-none";
const secondaryLinkClass = "motion-press inline-flex items-center justify-center gap-2 rounded-full border border-[#8249343d] bg-[#fff9ed] px-6 py-3 font-semibold !text-[#694d3d] !no-underline transition hover:bg-[#82493414] hover:!text-[#5f2d26] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#bd795e]";

function toBookForm(book) {
  return {
    title: book.title ?? "",
    author: book.author ?? "",
    description: book.description ?? "",
    language: book.language ?? "",
    coverImageUrl: book.coverImageUrl ?? "",
    source: book.source ?? "",
    license: book.license ?? "",
    attribution: book.attribution ?? "",
    publicationStatus: book.publicationStatus ?? "DRAFT",
  };
}

export default function AddBook() {
  const { id } = useParams();
  const isEditing = id != null;
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(null);
  const [loadState, setLoadState] = useState({ id: null, error: "" });
  const [loadRevision, setLoadRevision] = useState(0);

  useEffect(() => {
    if (!isEditing) return;
    let active = true;
    getBookForAdmin(id)
      .then((book) => {
        if (!active) return;
        setForm(toBookForm(book));
        setLoadState({ id, error: "" });
      })
      .catch((requestError) => {
        if (active) setLoadState({ id, error: requestError.response?.data?.message || "Could not load this book. Please try again." });
      });
    return () => { active = false; };
  }, [id, isEditing, loadRevision]);

  const loadingBook = isEditing && loadState.id !== id;

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
    setSaved(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) {
      setError("Enter a book title before saving.");
      return;
    }

    const payload = Object.fromEntries(
      Object.entries(form).map(([field, value]) => [field, value.trim()]),
    );
    payload.title = title;

    setSaving(true);
    setError("");
    try {
      const book = isEditing ? await updateBook(id, payload) : await createBook(payload);
      setSaved({ title, id: book?.id ?? id, publicationStatus: book?.publicationStatus ?? payload.publicationStatus });
      setForm(isEditing ? toBookForm(book) : emptyForm);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.response?.data?.detail || `Could not ${isEditing ? "update" : "add"} this book. Please try again.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="motion-page mx-auto w-full max-w-6xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <Link to="/admin" className="mb-6 inline-flex items-center gap-2 font-semibold !text-[#d3a77c] !no-underline transition hover:!text-[#f4e9d2]">
        <ArrowLeft size={17} aria-hidden="true" />
        Back to dashboard
      </Link>

      <header className="mb-8 text-[#fff7ea]">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-[#e8d5b0]">Collection management</p>
        <h1 className="mb-2 text-4xl font-bold">{isEditing ? "Edit book" : "Add a new book"}</h1>
        <p className="mb-0 max-w-2xl text-[#f4e9d2]">{isEditing ? "Update this book’s details and publication status." : "Add the book details and choose whether it stays a draft or appears in the public library."}</p>
      </header>

      {loadingBook && <p role="status" className="rounded-2xl border border-[#eed8b333] bg-[#eed8b30e] p-6 text-[#f4e9d2]">Loading book details...</p>}
      {loadState.error && (
        <div className="mb-6 rounded-xl border border-[#ffb8a833] bg-[#a8323210] px-5 py-4 text-[#ffb8a8]">
          <p role="alert" className="mb-4">{loadState.error}</p>
          <button type="button" className={primaryButtonClass} onClick={() => { setLoadState({ id: null, error: "" }); setLoadRevision((value) => value + 1); }}>Try again</button>
        </div>
      )}
      {error && <p role="alert" className="mb-6 rounded-xl border border-[#ffb8a833] bg-[#a8323210] px-4 py-3 text-[#ffb8a8]">{error}</p>}
      {saved && (
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#c9dfba66] bg-[#e8f4dc] px-5 py-4 text-[#36582d]">
          <span><strong>{saved.title}</strong> was {isEditing ? "updated" : "added"} as {saved.publicationStatus === "PUBLISHED" ? "a published book" : "a draft"}.</span>
          {saved.id != null && <Link to={`/admin/books/${saved.id}/pages`} className="inline-flex items-center gap-1 font-semibold !text-[#36582d] underline-offset-4 hover:underline">Manage pages <ArrowRight size={16} aria-hidden="true" /></Link>}
        </div>
      )}

      {!loadingBook && !loadState.error && <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <form onSubmit={handleSubmit} className="home-paper-texture rounded-3xl border border-[#fff6e08c] bg-[#ead8b5] p-5 text-[#34251d] shadow-[0_22px_55px_rgba(8,3,4,0.2)] sm:p-8">
          <div className="mb-7 border-b border-[#6f4c2f26] pb-5">
            <h2 className="mb-2 text-2xl font-semibold text-[#5f2d26]">Book details</h2>
            <p className="mb-0 text-sm leading-6 text-[#675447]">Only the title is required. Add the other details you want readers to see.</p>
          </div>

          <div className="space-y-6">
            <div>
              <label htmlFor="book-title" className="block text-sm font-semibold text-[#5f2d26]">Title <span aria-hidden="true">*</span></label>
              <input id="book-title" name="title" className={fieldClass} value={form.title} onChange={(event) => updateField("title", event.target.value)} placeholder="Enter the book title" maxLength={255} required disabled={saving} />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="book-author" className="block text-sm font-semibold text-[#5f2d26]">Author</label>
                <input id="book-author" name="author" className={fieldClass} value={form.author} onChange={(event) => updateField("author", event.target.value)} placeholder="Author or compiler" maxLength={255} disabled={saving} />
              </div>
              <div>
                <label htmlFor="book-language" className="block text-sm font-semibold text-[#5f2d26]">Language</label>
                <input id="book-language" name="language" className={fieldClass} value={form.language} onChange={(event) => updateField("language", event.target.value)} placeholder="For example, Tibetan" maxLength={64} disabled={saving} />
              </div>
            </div>
            <div>
              <label htmlFor="book-description" className="block text-sm font-semibold text-[#5f2d26]">Description</label>
              <textarea id="book-description" name="description" className={`${fieldClass} min-h-32 resize-y`} rows={4} value={form.description} onChange={(event) => updateField("description", event.target.value)} placeholder="Describe what this book contains" disabled={saving} />
            </div>
          </div>

          <div className="mb-6 mt-10 border-b border-[#6f4c2f26] pb-4">
            <h2 className="mb-2 text-xl font-semibold text-[#5f2d26]">Source and attribution</h2>
            <p className="mb-0 text-sm leading-6 text-[#675447]">Record where the text comes from and how it should be credited.</p>
          </div>
          <div className="space-y-6">
            <div>
              <label htmlFor="book-cover" className="block text-sm font-semibold text-[#5f2d26]">Cover image URL</label>
              <input id="book-cover" name="coverImageUrl" type="url" className={fieldClass} value={form.coverImageUrl} onChange={(event) => updateField("coverImageUrl", event.target.value)} placeholder="https://example.com/cover.jpg" maxLength={2048} disabled={saving} />
            </div>
            <div>
              <label htmlFor="book-source" className="block text-sm font-semibold text-[#5f2d26]">Source</label>
              <input id="book-source" name="source" className={fieldClass} value={form.source} onChange={(event) => updateField("source", event.target.value)} placeholder="Publication or archive" maxLength={1024} disabled={saving} />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="book-license" className="block text-sm font-semibold text-[#5f2d26]">License</label>
                <input id="book-license" name="license" className={fieldClass} value={form.license} onChange={(event) => updateField("license", event.target.value)} placeholder="License or permission" maxLength={255} disabled={saving} />
              </div>
              <div>
                <label htmlFor="book-status" className="block text-sm font-semibold text-[#5f2d26]">Publication status</label>
                <select id="book-status" name="publicationStatus" className={fieldClass} value={form.publicationStatus} onChange={(event) => updateField("publicationStatus", event.target.value)} disabled={saving}>
                  <option value="DRAFT">Draft</option>
                  <option value="PUBLISHED">Published</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="book-attribution" className="block text-sm font-semibold text-[#5f2d26]">Attribution</label>
              <textarea id="book-attribution" name="attribution" className={`${fieldClass} min-h-28 resize-y`} rows={3} value={form.attribution} onChange={(event) => updateField("attribution", event.target.value)} placeholder="How should this text be credited?" disabled={saving} />
            </div>
            <p className="mb-0 rounded-xl border border-[#8b684433] bg-[#fff9edb8] px-4 py-3 text-sm leading-6 text-[#675447]">Drafts stay visible only to admins. Published books appear in the public library. Add numbered pages after saving the book.</p>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-[#6f4c2f26] pt-6">
            <button type="submit" disabled={saving} className={primaryButtonClass}>
              <Save size={18} aria-hidden="true" />
              {saving ? "Saving..." : isEditing ? "Save changes" : "Save book"}
            </button>
            <Link to="/admin" className={secondaryLinkClass}>Cancel</Link>
            {isEditing && <Link to={`/admin/books/${id}/pages`} className={secondaryLinkClass}>Manage pages</Link>}
          </div>
        </form>

        <aside className="rounded-3xl border border-[#eed8b333] bg-[#eed8b30e] p-5 text-[#f4e9d2] sm:p-7" aria-label="Book preview">
          <div className="mb-5 flex items-center gap-3 border-b border-[#eed8b333] pb-4">
            <BookOpen size={19} className="text-[#d3a77c]" aria-hidden="true" />
            <h2 className="mb-0 text-lg font-semibold">Book preview</h2>
          </div>
          <div className="home-manuscript-texture min-h-64 overflow-hidden rounded-2xl border border-[#fff6e08c] bg-[#f4e8cf] p-5 text-[#4d372b] sm:p-7">
            <span className="mb-6 inline-flex size-12 items-center justify-center rounded-full border border-[#9b463561] text-[#9b4635]"><BookOpen size={22} aria-hidden="true" /></span>
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-[#8d4836]">{form.publicationStatus === "PUBLISHED" ? "Published book" : "Draft book"}</p>
            <h3 className="mb-2 break-words text-2xl font-semibold text-[#5f2d26]">{form.title.trim() || "Book title"}</h3>
            {form.author.trim() && <p className="mb-1 text-sm font-semibold text-[#675447]">By {form.author}</p>}
            {form.language.trim() && <p className="mb-5 text-xs text-[#8c765f]">{form.language}</p>}
            <p className="mb-0 mt-5 whitespace-pre-wrap break-words text-sm leading-7 text-[#675447]">{form.description.trim() || "Your book description will appear here as you write."}</p>
          </div>
          <p className="mb-0 mt-4 text-xs leading-5 text-[#f4e9d2a6]">Preview shows the book metadata before you save it.</p>
        </aside>
      </div>}
    </main>
  );
}
