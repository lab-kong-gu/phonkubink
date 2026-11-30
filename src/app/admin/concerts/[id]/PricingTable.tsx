"use client";

import { useState } from "react";
import { baht } from "@/lib/money";
import type { PriceRow, PricingSnapshot } from "@/lib/concertPricing";

type SaveResult = { ok: true; snapshot: PricingSnapshot } | { ok: false; message: string };

const field = "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-brand-navy focus:border-brand-pink focus:outline-none focus:ring-1 focus:ring-brand-pink";
const secondary = "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-brand-navy hover:bg-slate-50";

function planWeeks(rows: PriceRow[]) {
  return Array.from(new Set(rows.flatMap(row => row.plans.map(p => p.weeks)))).sort((a, b) => a - b);
}

export default function PricingTable({ concertId, initial }: { concertId: string; initial: PricingSnapshot }) {
  const [saved, setSaved] = useState(initial);
  const [rows, setRows] = useState(initial.rows);
  const [weeks, setWeeks] = useState(() => planWeeks(initial.rows));
  const [newWeeks, setNewWeeks] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const dirty = rows !== saved.rows || weeks.some(w => !saved.rows.some(row => row.plans.some(p => p.weeks === w)));

  function editRows(next: PriceRow[]) {
    setRows(next);
    setMessage("");
  }

  function editRow(id: string, change: Partial<PriceRow>) {
    editRows(rows.map(r => r.id === id ? { ...r, ...change } : r));
  }

  function addColumn() {
    const count = Number(newWeeks);
    if (!Number.isInteger(count) || count < 1 || count > 2147483647) {
      setMessage("กรอกจำนวนสัปดาห์เป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป");
      return;
    }
    if (weeks.includes(count)) {
      setMessage(`มีคอลัมน์ ${count} สัปดาห์แล้ว`);
      return;
    }
    setWeeks([...weeks, count].sort((a, b) => a - b));
    setNewWeeks("");
    setMessage("");
  }

  function reset(snapshot: PricingSnapshot) {
    setRows(snapshot.rows);
    setWeeks(planWeeks(snapshot.rows));
    setNewWeeks("");
    setMessage("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const emptyColumn = weeks.find(w => !planWeeks(saved.rows).includes(w) && !rows.some(r => r.plans.some(p => p.weeks === w && p.amount !== "")));
    if (emptyColumn !== undefined) {
      setMessage(`กรอกยอดผ่อนอย่างน้อยหนึ่งโซนในคอลัมน์ ${emptyColumn} สัปดาห์ หรือลบคอลัมน์นี้ก่อนบันทึก`);
      return;
    }
    const controller = new AbortController();
    // The database transaction may take up to 30 seconds. Give the response time
    // to arrive, then release the editor even if the connection never finishes.
    const timeout = window.setTimeout(() => controller.abort(), 45000);
    setMessage("");
    setSaving(true);
    try {
      const data = rows.map(row => ({ ...row, plans: row.plans.filter(p => p.amount !== "") }));
      const response = await fetch(`/admin/concerts/${concertId}/pricing`, {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: saved.version, rows: data }),
      });
      if (response.redirected) { setMessage("กรุณาเข้าสู่ระบบแอดมินอีกครั้งก่อนบันทึก"); return; }
      const result: SaveResult = await response.json();
      if (result.ok) {
        setSaved(result.snapshot);
        reset(result.snapshot);
        setMessage("บันทึกตารางแล้ว แก้ไขช่องราคาหรือเพิ่มแถวต่อได้เลย");
      } else setMessage(result.message);
    } catch {
      setMessage("ยังยืนยันผลการบันทึกไม่ได้ ข้อมูลที่กรอกยังอยู่ เปิดหน้านี้ในแท็บใหม่เพื่อตรวจยอดที่บันทึกไว้");
    } finally {
      window.clearTimeout(timeout);
      setSaving(false);
    }
  }

  return (
    <section className="mt-10 min-w-0" aria-labelledby="pricing-title">
      <h2 id="pricing-title" className="text-xl font-bold text-brand-navy">โซน ราคาบัตร และแผนผ่อน</h2>
      <p className="mt-1 text-sm text-slate-600">กรอกยอดผ่อนต่อสัปดาห์เป็นบาท เว้นช่องว่างหากโซนนั้นไม่มีแผนนี้</p>
      <form onSubmit={submit} className="mt-4">
        <fieldset disabled={saving} className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <label className="block text-xs font-medium text-slate-600">จำนวนสัปดาห์
              <input type="number" min="1" step="1" value={newWeeks} placeholder="เช่น 8"
                className={`${field} mt-1 block max-w-24`} onChange={e => setNewWeeks(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addColumn(); } }} />
            </label>
            <button type="button" className={secondary} onClick={addColumn}>+ เพิ่มคอลัมน์ผ่อน</button>
          </div>
          <div className="relative max-w-full overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table aria-label="ราคาบัตรและยอดผ่อนรายสัปดาห์" className="w-full border-collapse text-left text-sm">
              <thead className="bg-slate-100 text-xs text-slate-600">
                <tr>
                  <th scope="col" className="min-w-32 px-3 py-3">โซน</th>
                  <th scope="col" className="min-w-28 px-3 py-3">ราคาบัตร (฿)</th>
                  <th scope="col" className="min-w-28 px-3 py-3">เงินดาวน์ (฿)</th>
                  {weeks.map(w => <th key={w} scope="col" className="min-w-36 px-3 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span>{w} สัปดาห์</span>
                      <button type="button" title={`ลบคอลัมน์ ${w} สัปดาห์`} aria-label={`ลบคอลัมน์ ${w} สัปดาห์`}
                        className="h-7 w-7 rounded text-lg text-slate-500 hover:bg-rose-100 hover:text-rose-700"
                        onClick={() => { setWeeks(weeks.filter(n => n !== w)); editRows(rows.map(r => ({ ...r, plans: r.plans.filter(p => p.weeks !== w) }))); }}>×</button>
                    </div>
                  </th>)}
                  <th scope="col"><span className="sr-only">จัดการโซน</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => {
                  const zone = `แถวที่ ${index + 1}`;
                  return (
                    <tr key={row.id} className="border-t border-slate-200 align-top">
                      <td className="p-2"><input className={field} aria-label={`ชื่อโซน ${zone}`} placeholder="ใช้ราคาถ้าเว้นว่าง"
                        value={row.name} onChange={e => editRow(row.id, { name: e.target.value })} /></td>
                      {(["price", "down"] as const).map(key => <td key={key} className="p-2">
                        <input type="number" required min="0" max="99999999.99" step="0.01" className={field}
                          aria-label={`${key === "price" ? "ราคาบัตร" : "เงินดาวน์"} ${zone}`} value={row[key]}
                          onChange={e => editRow(row.id, { [key]: e.target.value })} />
                      </td>)}
                      {weeks.map(w => {
                        const plans = row.plans.filter(p => p.weeks === w);
                        // Older data can contain multiple plans with the same duration.
                        const cells = plans.length ? plans : [{ id: null, weeks: w, amount: "" }];
                        return <td key={w} className="p-2">{cells.map((plan, n) =>
                          <div key={plan.id ?? "new"} className="mb-1 last:mb-0">
                            <input type="number" min="0" max="99999999.99" step="0.01" placeholder="—" className={field}
                              aria-label={`ยอดต่อสัปดาห์ ${w} สัปดาห์ ${zone}${cells.length > 1 ? ` แบบที่ ${n + 1}` : ""}`} value={plan.amount}
                              onChange={e => {
                                const updated = { ...plan, amount: e.target.value };
                                editRow(row.id, { plans: plans.length ? row.plans.map(p => p === plan ? updated : p) : [...row.plans, updated] });
                              }} />
                            {plan.amount !== "" && <p className="mt-1 px-1 text-xs text-slate-500">รวม {baht(Number(row.down) + w * Number(plan.amount))}</p>}
                          </div>)}</td>;
                      })}
                      <td className="p-2"><button type="button" className="whitespace-nowrap px-2 py-2 text-xs text-rose-600 hover:underline"
                        aria-label={`ลบโซน ${zone}`} onClick={() => editRows(rows.filter(r => r.id !== row.id))}>ลบแถว</button></td>
                    </tr>
                  );
                })}
                {rows.length === 0 && <tr><td colSpan={weeks.length + 4} className="p-4 text-sm text-slate-500">ยังไม่มีโซน กดเพิ่มแถวเพื่อเริ่มกรอกราคา</td></tr>}
              </tbody>
            </table>
          </div>
          <button type="button" className={secondary} onClick={() => editRows([...rows, {
            id: `new-${crypto.randomUUID()}`, name: "", price: "", down: "0", plans: [],
          }])}>+ เพิ่มแถวโซน</button>
          <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
            <button type="submit" disabled={!dirty || saving} className="rounded-lg bg-brand-pink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
              {saving ? "กำลังบันทึก…" : !dirty && saved.rows.length ? "✓ บันทึกแล้ว" : "บันทึกตาราง"}
            </button>
            {dirty && <button type="button" className="text-sm text-slate-600 hover:underline" onClick={() => reset(saved)}>คืนค่าก่อนแก้ไข</button>}
            <span role="status" className="text-sm text-slate-600">{saving ? "กำลังส่งราคา กรุณารอสักครู่" : message || (dirty ? "ยังไม่ได้บันทึก" : "")}</span>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
