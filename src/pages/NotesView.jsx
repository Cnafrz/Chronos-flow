import { useMemo, useState } from "react";
import { Plus, Search, Pin, Trash2, StickyNote } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";

function formatUpdatedAt(value) {
  if (!value) return "just now";
  const d = typeof value?.toDate === "function" ? value.toDate() : new Date(value);
  if (Number.isNaN(d.getTime())) return "just now";
  return d.toLocaleDateString();
}

export default function NotesView() {
  const { notebooks, notes, addNotebook, saveNote, deleteNote } = useAppStore();
  const [selectedNotebook, setSelectedNotebook] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [creatingNotebook, setCreatingNotebook] = useState(false);
  const [notebookName, setNotebookName] = useState("");
  
  const filtered = useMemo(() => notes
    .filter((note) => (!selectedNotebook || note.notebookId === selectedNotebook) && `${note.title} ${note.body}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned)), [notes, selectedNotebook, query]);
  
  const newNote = () => setEditing({ notebookId: selectedNotebook || notebooks[0]?.id || "", title: "Untitled note", body: "", pinned: false });
  
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-foreground">
            Notes
          </h1>
        </div>
        <button
          type="button"
          onClick={newNote}
          className="inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--cf-mint)] text-[var(--cf-mint-ink)] px-4 py-2 text-[13px] font-semibold hover:opacity-90 transition-opacity"
        >
          <Plus className="w-4 h-4" /> New note
        </button>
      </div>

      <div className="grid gap-5 lg:grid-cols-[240px_1fr]">
        <aside className="rounded-[16px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-4 h-max">
          <h3 className="text-[12px] font-medium text-muted-foreground mb-3 px-2">Notebooks</h3>
          <div className="space-y-1">
            <button onClick={() => setSelectedNotebook("")} className={`w-full text-start px-3 py-2 text-[13px] rounded-[10px] transition-colors ${!selectedNotebook ? "bg-[var(--cf-mint-soft)] text-[var(--cf-mint)] font-medium" : "text-muted-foreground hover:bg-[var(--cf-surface-2)] hover:text-foreground"}`}>
              All notes
            </button>
            {notebooks.map((book) => (
              <button key={book.id} onClick={() => setSelectedNotebook(book.id)} className={`w-full text-start px-3 py-2 text-[13px] rounded-[10px] transition-colors ${selectedNotebook === book.id ? "bg-[var(--cf-mint-soft)] text-[var(--cf-mint)] font-medium" : "text-muted-foreground hover:bg-[var(--cf-surface-2)] hover:text-foreground"}`}>
                {book.name}
              </button>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-[var(--cf-border-subtle)] px-2">
            {creatingNotebook ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = notebookName.trim();
                  if (clean) addNotebook(clean);
                  setNotebookName("");
                  setCreatingNotebook(false);
                }}
                className="flex flex-col gap-2"
              >
                <input
                  type="text"
                  autoFocus
                  value={notebookName}
                  onChange={(e) => setNotebookName(e.target.value)}
                  placeholder="Notebook name"
                  className="w-full h-9 rounded-[8px] border border-[var(--cf-border-default)] bg-background px-2.5 text-[13px] text-foreground outline-none focus:border-[var(--cf-mint-border)]"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="flex-1 h-8 rounded-[8px] bg-[var(--cf-mint)] text-[var(--cf-mint-ink)] text-[12px] font-medium"
                  >
                    Create
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNotebookName("");
                      setCreatingNotebook(false);
                    }}
                    className="h-8 px-2.5 rounded-[8px] border border-[var(--cf-border-default)] text-[12px] text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setCreatingNotebook(true)}
                className="text-[13px] text-[var(--cf-mint)] hover:opacity-80 font-medium flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> New notebook
              </button>
            )}
          </div>
        </aside>

        <section>
          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes" className="w-full border border-[var(--cf-border-default)] rounded-[10px] bg-[var(--cf-surface-1)] py-2.5 pl-10 pr-4 text-[16px] sm:text-[14px] outline-none focus:border-[var(--cf-mint-border)] transition-colors" />
          </div>
          
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-20 text-center">
              <div className="w-16 h-16 rounded-full bg-[var(--cf-mint-soft)] flex items-center justify-center mb-4">
                <StickyNote className="w-7 h-7 text-[var(--cf-mint)]" />
              </div>
              <h3 className="font-semibold text-lg mb-2">No notes found</h3>
              <p className="text-sm text-muted-foreground max-w-sm mb-6">You don't have any notes here yet. Create your first note to capture ideas.</p>
              <button onClick={newNote} className="inline-flex items-center gap-2 rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-medium">
                <Plus className="w-4 h-4" /> Create note
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {filtered.map((note) => (
                <button key={note.id} onClick={() => setEditing(note)} className="text-start rounded-[12px] border border-[var(--cf-border-default)] bg-[var(--cf-surface-1)] p-5 hover:border-[var(--cf-mint-border)] transition-colors flex flex-col h-full">
                  <div className="flex justify-between items-start gap-4 mb-2">
                    <p className="font-semibold text-foreground leading-snug">{note.title}</p>
                    {note.pinned && <Pin className="w-3.5 h-3.5 text-[var(--cf-mint)] shrink-0" />}
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-3 mb-4 flex-1 whitespace-pre-wrap">{note.body || "No content"}</p>
                  <p className="text-xs text-muted-foreground mt-auto pt-4 border-t border-border/50">Updated {formatUpdatedAt(note.updatedAt || note.updated_at)}</p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 p-4 overflow-y-auto backdrop-blur-sm flex items-start justify-center">
          <div className="w-full max-w-2xl mt-12 mb-12 bg-card rounded-2xl border shadow-xl flex flex-col">
            <div className="p-6 border-b flex items-center gap-4">
              <input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="flex-1 text-2xl font-bold bg-transparent outline-none placeholder:text-muted-foreground" placeholder="Note Title" />
              <button type="button" onClick={() => setEditing(null)} className="text-muted-foreground hover:text-foreground">Close</button>
            </div>
            <div className="p-6 flex-1 flex flex-col gap-4">
              <div className="flex gap-4 items-center">
                <label className="text-sm text-muted-foreground">Notebook:</label>
                <select value={editing.notebookId} onChange={(e) => setEditing({ ...editing, notebookId: e.target.value })} className="border rounded-md px-3 py-1.5 bg-background text-sm">
                  {notebooks.map((book) => <option key={book.id} value={book.id}>{book.name}</option>)}
                </select>
              </div>
              <textarea value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} className="flex-1 min-h-[300px] w-full bg-transparent outline-none resize-y placeholder:text-muted-foreground/50 leading-relaxed" placeholder="Start typing here..." />
            </div>
            <div className="p-4 border-t flex justify-between items-center bg-muted/20 rounded-b-2xl">
              <button onClick={() => setEditing({ ...editing, pinned: !editing.pinned })} className={`inline-flex items-center gap-2 text-sm px-3 py-1.5 rounded-[8px] transition-colors ${editing.pinned ? "text-[var(--cf-mint)] bg-[var(--cf-mint-soft)]" : "text-muted-foreground hover:bg-muted"}`}>
                <Pin className="w-4 h-4" /> {editing.pinned ? "Pinned" : "Pin"}
              </button>
              <div className="flex gap-2">
                {editing.id && (
                  <button onClick={() => { deleteNote(editing.id); setEditing(null); }} className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button onClick={() => { saveNote(editing); setEditing(null); }} className="rounded-lg bg-primary text-primary-foreground px-6 py-2 text-sm font-medium shadow-sm hover:opacity-90">
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
