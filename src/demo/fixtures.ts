export type Task = { id: string; title: string; status: "todo" | "in_progress" | "done" | "cancelled"; priority: "low" | "normal" | "high"; due: string; project: string; subtasks: { id: string; title: string; done: boolean }[] };
export const demoDate = "2026-11-30";
export const initialTasks: Task[] = [
  { id: "10000000-0000-4000-8000-000000000001", title: "Baca satu bab buku pilihan", status: "in_progress", priority: "normal", due: demoDate, project: "Kebiasaan membaca", subtasks: [{ id: "20000000-0000-4000-8000-000000000001", title: "Tulis tiga ide yang menarik", done: false }] },
  { id: "10000000-0000-4000-8000-000000000002", title: "Rapikan catatan belajar", status: "todo", priority: "high", due: demoDate, project: "Catatan yang teratur", subtasks: [] },
  { id: "10000000-0000-4000-8000-000000000003", title: "Jalan sore di taman", status: "todo", priority: "low", due: demoDate, project: "", subtasks: [] },
  { id: "10000000-0000-4000-8000-000000000004", title: "Susun rencana minggu ini", status: "done", priority: "normal", due: demoDate, project: "", subtasks: [] },
  { id: "10000000-0000-4000-8000-000000000005", title: "Pilih bahan latihan menulis", status: "todo", priority: "normal", due: "2026-11-29", project: "Catatan yang teratur", subtasks: [] },
];
export const initialProjects = [{ id: "30000000-0000-4000-8000-000000000001", name: "Kebiasaan membaca", area: "Belajar" }, { id: "30000000-0000-4000-8000-000000000002", name: "Catatan yang teratur", area: "Pribadi" }];
export const initialDocuments = [{ id: "40000000-0000-4000-8000-000000000001", name: "Panduan latihan menulis", kind: "Tautan contoh", tags: "belajar", url: "https://example.com/panduan", favorite: true }, { id: "40000000-0000-4000-8000-000000000002", name: "Daftar bacaan", kind: "Tautan contoh", tags: "bacaan", url: "https://example.com/bacaan", favorite: false }];
export function safeHttps(value: string) {
  try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; } catch { return false; }
}
