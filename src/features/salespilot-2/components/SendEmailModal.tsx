import { useState, type FormEvent } from "react";
import type { Lead } from "../types/crm";
import { Modal } from "./Modals";
import { AppIcon } from "./AppIcon";

export function SendEmailModal({
  lead,
  initialSubject,
  initialBody,
  onClose,
  onSend,
}: {
  lead: Lead;
  initialSubject: string;
  initialBody: string;
  onClose: () => void;
  onSend: (subject: string, body: string) => void;
}) {
  const [subject, setSubject] = useState(initialSubject);
  const [body, setBody] = useState(initialBody);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!subject.trim() || !body.trim()) return;
    onSend(subject.trim(), body.trim());
  }

  return (
    <Modal title={`Send Email to ${lead.business_name}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Recipient
          </label>
          <input
            type="text"
            readOnly
            value={`${lead.contact_person || "Contact"} <${lead.email || "no-email@company.co.za"}>`}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700"
          />
        </div>

        <div>
          <label htmlFor="email-subj" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Subject line
          </label>
          <input
            id="email-subj"
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="email-body" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Email body
          </label>
          <textarea
            id="email-body"
            required
            rows={7}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-slate-900 focus:border-blue-500 focus:outline-none font-sans"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            <AppIcon name="email" size={14} />
            <span>Send & log correspondence</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
