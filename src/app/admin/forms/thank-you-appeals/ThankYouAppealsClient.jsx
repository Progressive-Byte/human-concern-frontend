"use client";

import { useEffect, useMemo, useState } from "react";
import { getAdminForms, getAdminThankYouAppeals, updateAdminThankYouAppeals } from "@/services/admin";
import { useToast } from "@/app/admin/campaigns/components/ToastProvider";
import Link from "next/link";

const MAX_PICKED = 12;

// Same shape the Forms table reads, so a picked form shows the name an admin recognizes.
function displayName(item) {
  return item?.name || item?.basics?.public?.displayName || item?.public?.displayName || "Untitled form";
}

function statusOf(item) {
  return String(item?.status || "draft");
}

function idOf(item) {
  return String(item?.id || item?._id || "");
}

const ThankYouAppealsClient = () => {
  const toast = useToast();

  const [enabled, setEnabled] = useState(true);
  // [{ id, name, slug, status }] in display order.
  const [picked, setPicked] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [pickerOpen, setPickerOpen] = useState(false);
  const [options, setOptions] = useState([]);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getAdminThankYouAppeals()
      .then((res) => {
        if (!alive) return;
        const data = res?.data ?? res ?? {};
        setEnabled(data.enabled !== false);
        setPicked(Array.isArray(data.forms) ? data.forms : []);
      })
      .catch((e) => {
        if (!alive) return;
        setError(e?.message || "Could not load the thank-you appeals list.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  // The picker needs published forms only. Simple forms are excluded client-side rather than in
  // the query: forms saved before `formKind` existed have no field and behave as complex, and a
  // `formKind: "complex"` filter would hide them.
  // `options` returns a flat id/name/status list without pagination, which is all this needs.
  useEffect(() => {
    if (!pickerOpen) return undefined;
    let alive = true;
    setOptionsLoading(true);
    getAdminForms({ status: "published", q: query, options: "true" })
      .then((res) => {
        if (!alive) return;
        const data = res?.data ?? res ?? {};
        const items = Array.isArray(data.items) ? data.items : [];
        setOptions(items.filter((item) => item?.formKind !== "simple"));
      })
      .catch(() => {
        if (!alive) return;
        setOptions([]);
      })
      .finally(() => {
        if (alive) setOptionsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [pickerOpen, query]);

  const pickedIds = useMemo(() => new Set(picked.map((f) => f.id)), [picked]);
  const atLimit = picked.length >= MAX_PICKED;

  function addForm(item) {
    const id = idOf(item);
    if (!id || pickedIds.has(id)) return;
    setPicked((prev) => [...prev, { id, name: displayName(item), status: statusOf(item) }]);
    toast.success("Added to the thank-you page list");
  }

  function removeForm(id) {
    setPicked((prev) => prev.filter((f) => f.id !== id));
  }

  function move(id, direction) {
    setPicked((prev) => {
      const index = prev.findIndex((f) => f.id === id);
      if (index < 0) return prev;
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function save() {
    setSaving(true);
    setError("");
    try {
      const res = await updateAdminThankYouAppeals({ enabled, formIds: picked.map((f) => f.id) });
      const data = res?.data ?? res ?? {};
      if (Array.isArray(data.formIds) && Array.isArray(data.forms)) {
        setEnabled(data.enabled !== false);
        setPicked(data.forms);
      }
      toast.success("Thank-you page list saved");
    } catch (e) {
      const message = e?.message || "Could not save the list.";
      setError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="min-w-0 space-y-6 p-4 md:p-6">
      <div className="hc-animate-fade-up flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-[24px] font-semibold leading-tight text-[#111827]">Thank-you appeals</h1>
          <p className="mt-1 text-[14px] text-[#6B7280]">
            Choose the forms shown under “Support other urgent appeals!” on the donation thank-you page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/admin/forms"
            className="inline-flex items-center rounded-xl border border-solid border-[#E5E7EB] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#111827] hover:bg-[#F9FAFB]"
          >
            Back to forms
          </Link>
          <button
            type="button"
            onClick={save}
            disabled={saving || loading}
            className="inline-flex items-center rounded-xl bg-red-600 px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>

      {error ? (
        <div className="hc-animate-fade-up rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      ) : null}

      <section className="hc-animate-fade-up rounded-2xl border border-solid border-[#E5E7EB] bg-white p-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-[13px] font-semibold text-[#111827]">Show the section</div>
            <div className="mt-1 text-[12px] text-[#6B7280]">
              Off hides the whole section on the thank-you page. The picked list is kept.
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            onClick={() => setEnabled((v) => !v)}
            disabled={loading}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${enabled ? "bg-red-600" : "bg-[#D1D5DB]"} disabled:opacity-60`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${enabled ? "translate-x-5" : "translate-x-0"}`}
            />
          </button>
        </div>
      </section>

      <section className="hc-animate-fade-up rounded-2xl border border-solid border-[#E5E7EB] bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[13px] font-semibold text-[#111827]">Forms in this section</div>
            <div className="mt-1 text-[12px] text-[#6B7280]">
              Shown top to bottom. Up to {MAX_PICKED}. Nothing picked means the section is hidden.
            </div>
          </div>
          <button
            type="button"
            onClick={() => { setQuery(""); setPickerOpen(true); }}
            disabled={loading || atLimit}
            className="inline-flex items-center rounded-xl bg-red-600 px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            Add form
          </button>
        </div>

        {loading ? (
          <div className="mt-4 h-20 animate-pulse rounded-xl bg-[#F3F4F6]" />
        ) : picked.length === 0 ? (
          <p className="mt-4 text-[13px] text-[#6B7280]">No forms picked yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-[#F3F4F6]">
            {picked.map((f, index) => (
              <li key={f.id} className="flex items-center gap-3 py-3">
                <span className="w-6 text-[12px] font-semibold text-[#6B7280]">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-[#111827]">{f.name || "Untitled form"}</p>
                  <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">
                    {f.status || "draft"}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => move(f.id, -1)}
                    disabled={index === 0}
                    aria-label="Move up"
                    className="rounded-lg border border-solid border-[#E5E7EB] px-2 py-1 text-[12px] text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => move(f.id, 1)}
                    disabled={index === picked.length - 1}
                    aria-label="Move down"
                    className="rounded-lg border border-solid border-[#E5E7EB] px-2 py-1 text-[12px] text-[#374151] hover:bg-[#F9FAFB] disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => removeForm(f.id)}
                    className="rounded-lg border border-solid border-[#E5E7EB] px-2 py-1 text-[12px] text-red-600 hover:bg-red-50"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {pickerOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close"
            className="absolute inset-0 bg-black/40"
            onClick={() => setPickerOpen(false)}
          />
          <div className="relative w-full max-w-[640px] rounded-2xl bg-white p-4 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[15px] font-semibold text-[#111827]">Add a form</h2>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="rounded-lg px-2 py-1 text-[12px] text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                Close
              </button>
            </div>

            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search published forms…"
              className="mt-3 w-full rounded-xl border border-solid border-[#E5E7EB] px-3 py-2.5 text-[13px] text-[#111827] outline-none focus:border-[#EA3335]"
            />

            <div className="mt-3 max-h-[380px] overflow-y-auto">
              {optionsLoading ? (
                <div className="h-20 animate-pulse rounded-xl bg-[#F3F4F6]" />
              ) : options.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-[#6B7280]">No published forms found.</p>
              ) : (
                <ul className="divide-y divide-[#F3F4F6]">
                  {options.map((item) => {
                    const id = idOf(item);
                    const already = pickedIds.has(id);
                    return (
                      <li key={id} className="flex items-center gap-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-medium text-[#111827]">{displayName(item)}</p>
                          <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">{statusOf(item)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => addForm(item)}
                          disabled={already || atLimit}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-red-700 disabled:opacity-40"
                        >
                          {already ? "Added" : "Add"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
};

export default ThankYouAppealsClient;
