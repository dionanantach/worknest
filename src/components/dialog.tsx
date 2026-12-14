"use client";

import {useTranslation} from './language-provider';
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function Dialog({ title, onClose, children, drawer = false, dismissible = true, className = "" }: { title: string; onClose: () => void; children: ReactNode; drawer?: boolean; dismissible?: boolean; className?: string }) {
 const {t}=useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  const backdropPress = useRef(false);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const element = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    element?.showModal();
    element?.querySelector<HTMLElement>("[data-initial-focus]")?.focus();
    return () => { element?.close(); previous?.focus(); };
  }, []);
  return <dialog ref={ref} className={(drawer ? "drawer-dialog" : "modal")+" "+className} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); if (dismissible) close.current(); }} onPointerDown={event => { const rect=event.currentTarget.getBoundingClientRect(); backdropPress.current=event.target===event.currentTarget&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom); }} onClick={event=>{const rect=event.currentTarget.getBoundingClientRect();if(dismissible&&backdropPress.current&&event.target===event.currentTarget&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom))close.current();backdropPress.current=false;}} onKeyDown={event => {
    if (event.key !== "Tab") return;
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input, select, textarea, a[href], [tabindex="0"]') ?? []);
    const first = items[0], last = items.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }}>
    <div className="dialog-heading"><h2 id="dialog-title">{title}</h2><button type="button" className="icon-button" disabled={!dismissible} aria-label={t("Tutup dialog")} onClick={onClose}><X size={20} /></button></div>
    {children}
  </dialog>;
}
