import { useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Save } from "lucide-react";
import { Link } from "react-router-dom";
import VerseMarkdown from "../components/VerseMarkdown";
import { createPrayer } from "../services/prayerService";

const emptyForm = { name: "", content: "" };
const fieldClass = "mt-2 w-full rounded-xl border border-[#8b68444d] bg-[#fffdf8] px-4 py-3 text-[#3b2314] outline-none transition focus:border-[#9b4635] focus:ring-2 focus:ring-[#9b463526]";
const primaryButtonClass = "motion-press inline-flex items-center justify-center gap-2 rounded-full bg-[#783b30] px-6 py-3 font-semibold text-[#fff7ea] shadow-[0_7px_18px_rgba(74,31,25,0.18)] transition duration-150 hover:-translate-y-0.5 hover:bg-[#5f2d26] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#bd795e] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:hover:transform-none";
const secondaryLinkClass = "motion-press inline-flex items-center justify-center gap-2 rounded-full border border-[#8249343d] bg-[#fff9ed] px-6 py-3 font-semibold !text-[#694d3d] !no-underline transition hover:bg-[#82493414] hover:!text-[#5f2d26] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#bd795e]";

export default function AddPrayer() {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setError("");
    setCreated(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const name = form.name.trim();
    const content = form.content.trim();
    if (!name || !content) {
      setError("Enter both a prayer name and its text before saving.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const prayer = await createPrayer({ name, content });
      setCreated({ name, id: prayer?.number ?? prayer?.id });
      setForm(emptyForm);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.response?.data?.detail || "Could not add this prayer. Please try again.");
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
        <h1 className="mb-2 text-4xl font-bold">Add a new prayer</h1>
        <p className="mb-0 max-w-2xl text-[#f4e9d2]">Enter the prayer name and full text below. The prayer number is assigned automatically when you save.</p>
      </header>

      {error && <p role="alert" className="mb-6 rounded-xl border border-[#ffb8a833] bg-[#a8323210] px-4 py-3 text-[#ffb8a8]">{error}</p>}
      {created && (
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#c9dfba66] bg-[#e8f4dc] px-5 py-4 text-[#36582d]">
          <span><strong>{created.name}</strong> was added to the collection.</span>
          {created.id != null && (
            <Link to={`/prayer/${created.id}`} className="inline-flex items-center gap-1 font-semibold !text-[#36582d] underline-offset-4 hover:underline">
              View prayer <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <form onSubmit={handleSubmit} className="home-paper-texture rounded-3xl border border-[#fff6e08c] bg-[#ead8b5] p-5 text-[#34251d] shadow-[0_22px_55px_rgba(8,3,4,0.2)] sm:p-8">
          <div className="mb-7 border-b border-[#6f4c2f26] pb-5">
            <h2 className="mb-2 text-2xl font-semibold text-[#5f2d26]">Prayer details</h2>
            <p className="mb-0 text-sm leading-6 text-[#675447]">Both fields are required. The content can include Markdown formatting, as it appears in the reader.</p>
          </div>

          <div className="space-y-6">
            <div>
              <label htmlFor="prayer-name" className="block text-sm font-semibold text-[#5f2d26]">Prayer name <span aria-hidden="true">*</span></label>
              <input id="prayer-name" name="name" className={fieldClass} value={form.name} onChange={(event) => updateField("name", event.target.value)} placeholder="Enter the name of the prayer" required disabled={saving} />
              <p className="mb-0 mt-2 text-xs text-[#766253]">This name appears in the prayer list and at the top of the reading page.</p>
            </div>

            <div>
              <label htmlFor="prayer-content" className="block text-sm font-semibold text-[#5f2d26]">Full prayer text <span aria-hidden="true">*</span></label>
              <textarea id="prayer-content" name="content" className={`${fieldClass} min-h-80 resize-y`} rows={16} value={form.content} onChange={(event) => updateField("content", event.target.value)} placeholder="Enter the complete prayer text" required disabled={saving} />
              <p className="mb-0 mt-2 text-xs text-[#766253]">For four-line verses, put each line on its own row and leave a blank line between stanzas. Markdown headings, lists, and emphasis also work.</p>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-[#6f4c2f26] pt-6">
            <button type="submit" disabled={saving} className={primaryButtonClass}>
              <Save size={18} aria-hidden="true" />
              {saving ? "Saving prayer..." : "Save prayer"}
            </button>
            <Link to="/admin" className={secondaryLinkClass}>Cancel</Link>
          </div>
        </form>

        <aside className="rounded-3xl border border-[#eed8b333] bg-[#eed8b30e] p-5 text-[#f4e9d2] sm:p-7" aria-label="Prayer preview">
          <div className="mb-5 flex items-center gap-3 border-b border-[#eed8b333] pb-4">
            <BookOpen size={19} className="text-[#d3a77c]" aria-hidden="true" />
            <h2 className="mb-0 text-lg font-semibold">Reading preview</h2>
          </div>
          <div className="home-manuscript-texture min-h-64 overflow-hidden rounded-2xl border border-[#fff6e08c] bg-[#f4e8cf] p-5 text-[#4d372b] sm:p-7">
            <h3 className="mb-5 break-words text-2xl font-semibold text-[#5f2d26]">{form.name.trim() || "Prayer name"}</h3>
            {form.content.trim() ? (
              <div className="break-words [&_h1]:mb-4 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-semibold [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6">
                <VerseMarkdown>{form.content}</VerseMarkdown>
              </div>
            ) : (
              <p className="text-sm text-[#766253]">Your prayer text will appear here as you write.</p>
            )}
          </div>
          <p className="mb-0 mt-4 text-xs leading-5 text-[#f4e9d2a6]">Preview shows the text formatting before you add it to the collection.</p>
        </aside>
      </div>
    </main>
  );
}
