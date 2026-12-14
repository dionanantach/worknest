'use client';
import {useTranslation} from './language-provider';
export function ProjectProgress({ completed, total, name }: { completed: number; total: number; name: string }) {
 const {t}=useTranslation();
  const description = total ? `${completed} dari ${total} tugas selesai` : t("Belum ada tugas");

  return (
    <div className="project-progress-summary">
      <div className="project-progress">
        <progress value={completed} max={total || 1} aria-label={t("Progres {0}",{0:String(name)})} aria-valuetext={description} />
        <span className="progress-percentage" aria-hidden="true">{total ? Math.round(completed / total * 100) : 0}%</span>
      </div>
      <small>{description}</small>
    </div>
  );
}
