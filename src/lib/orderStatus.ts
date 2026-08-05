// Order booking-flow helpers. Flow:
//   รอชำระมัดจำ (AWAITING_DEPOSIT)
//   → รอส่งเอกสาร (AWAITING_DOCS)            [deposit slip confirmed]
//   → รอชำระเงินดาวน์ (AWAITING_DOWNPAYMENT)  [admin approves docs]
//   → รอกดบัตร (AWAITING_TICKET)             [down payment fully paid]
//   → ออกบัตรแล้ว (TICKET_ISSUED)            [admin presses/issues the ticket]
// Legacy statuses (PENDING/CONFIRMED/COMPLETED/DOCS_APPROVED) map onto the same steps.

export function orderStatusLabel(s: string): { label: string; cls: string } {
  switch (s) {
    case "AWAITING_DEPOSIT":
    case "PENDING":
      return { label: "รอชำระมัดจำ", cls: "bg-violet-100 text-violet-700" };
    case "AWAITING_DOCS":
    case "CONFIRMED":
      return { label: "รอส่งเอกสาร", cls: "bg-amber-100 text-amber-700" };
    case "DOCS_REJECTED":
      return { label: "เอกสารไม่ผ่าน", cls: "bg-rose-100 text-rose-600" };
    case "AWAITING_DOWNPAYMENT":
    case "DOCS_APPROVED":
      return { label: "รอชำระเงินดาวน์", cls: "bg-sky-100 text-sky-700" };
    case "AWAITING_TICKET":
      return { label: "รอกดบัตร", cls: "bg-teal-100 text-teal-700" };
    case "TICKET_ISSUED":
    case "COMPLETED":
      return { label: "ออกบัตรแล้ว", cls: "bg-green-100 text-green-700" };
    // กดบัตรไม่ได้ → refund track (branched by paymentMethod in ticketPressFailed)
    case "AWAITING_CUSTOMER_REFUND":
      return { label: "รอลูกค้าโอนเงินคืน", cls: "bg-orange-100 text-orange-700" };
    case "CUSTOMER_REFUNDED":
      return { label: "ลูกค้าโอนเงินคืนแล้ว", cls: "bg-slate-200 text-slate-600" };
    case "AWAITING_DOWN_REFUND":
      return { label: "รอคืนเงินดาวน์", cls: "bg-orange-100 text-orange-700" };
    case "DOWN_REFUNDED":
      return { label: "คืนเงินดาวน์แล้ว", cls: "bg-slate-200 text-slate-600" };
    case "CANCELLED":
      return { label: "ยกเลิก", cls: "bg-rose-100 text-rose-600" };
    default:
      return { label: s, cls: "bg-slate-100 text-slate-500" };
  }
}

// Single unambiguous next step for a generic admin "advance" button.
// AWAITING_DOCS / DOCS_REJECTED are NOT here — they branch via dedicated
// approve/reject/resubmit actions. The two payment steps advance automatically
// when the admin confirms the customer's LINE slip (confirmSlipPayment →
// markInstallmentPaidAndNotify); the UI only offers "advance" for ออกบัตร.
export function nextStatus(s: string): string | null {
  if (s === "AWAITING_DEPOSIT" || s === "PENDING") return "AWAITING_DOCS";
  if (s === "AWAITING_DOWNPAYMENT" || s === "DOCS_APPROVED") return "AWAITING_TICKET";
  if (s === "AWAITING_TICKET") return "TICKET_ISSUED";
  // refund track: admin confirms the money moved
  if (s === "AWAITING_CUSTOMER_REFUND") return "CUSTOMER_REFUNDED";
  if (s === "AWAITING_DOWN_REFUND") return "DOWN_REFUNDED";
  return null;
}

export function nextActionLabel(s: string): string | null {
  if (s === "AWAITING_DEPOSIT" || s === "PENDING") return "ยืนยันมัดจำ";
  if (s === "AWAITING_DOWNPAYMENT" || s === "DOCS_APPROVED") return "ยืนยันเงินดาวน์";
  if (s === "AWAITING_TICKET") return "ออกบัตร";
  if (s === "AWAITING_CUSTOMER_REFUND") return "ลูกค้าโอนเงินคืนแล้ว";
  if (s === "AWAITING_DOWN_REFUND") return "คืนเงินดาวน์แล้ว";
  return null;
}

export function isIssued(s: string): boolean {
  return s === "TICKET_ISSUED" || s === "COMPLETED";
}
export function isCancelled(s: string): boolean {
  return s === "CANCELLED";
}
// กดบัตรไม่ได้ → refund track (waiting for / done refunding)
export function isAwaitingRefund(s: string): boolean {
  return s === "AWAITING_CUSTOMER_REFUND" || s === "AWAITING_DOWN_REFUND";
}
export function isTicketFailed(s: string): boolean {
  return isAwaitingRefund(s) || s === "CUSTOMER_REFUNDED" || s === "DOWN_REFUNDED";
}
// "in progress" = still on the happy path (not cancelled/issued/refund-track)
export function isActive(s: string): boolean {
  return !isCancelled(s) && !isIssued(s) && !isTicketFailed(s);
}
export function isAwaitingDocsReview(s: string): boolean {
  return s === "AWAITING_DOCS" || s === "CONFIRMED";
}
export function isDocsRejected(s: string): boolean {
  return s === "DOCS_REJECTED";
}

// 7-step timeline:
//   1. ขั้นตอนการโอนจอง  2. ส่งเอกสาร  3. วางดาวน์  4. รอชำระค่าบัตรคอนเสิร์ต
//   5. ชำระสำเร็จ  6. กำลังผ่อน  7. ชำระครบแล้ว
// Steps 1–5 follow order.status; 6–7 depend on installment progress, so pass
// `allPaid` (every งวด PAID) for issued orders.
export const TIMELINE_STEPS = [
  "ขั้นตอนการโอนจอง",
  "ส่งเอกสาร",
  "วางดาวน์",
  "รอชำระค่าบัตรคอนเสิร์ต",
  "ชำระสำเร็จ",
  "กำลังผ่อน",
  "ชำระครบแล้ว",
];

// Plain-Thai "what happens now" copy for the customer-facing status card.
// `title` = the one thing to do (or wait for); `detail` = how to do it.
// `waiting` = nothing for the customer to do, the shop is working on it.
export function customerNextAction(
  s: string,
  opts: { hasOpenInstallment?: boolean } = {}
): { title: string; detail: string; waiting: boolean } {
  if (isCancelled(s))
    return { title: "การจองถูกยกเลิกแล้ว", detail: "หากต้องการจองใหม่ เลือกคอนเสิร์ตได้เลย", waiting: true };
  if (s === "AWAITING_CUSTOMER_REFUND")
    return {
      title: "กดบัตรไม่ได้ · รอคุณโอนเงินคืนให้ร้าน",
      detail: "ร้านสำรองจ่ายค่าบัตรไปแล้ว รบกวนโอนคืนตามยอดที่แจ้งในแชท LINE แล้วส่งสลิปกลับมา",
      waiting: false,
    };
  if (s === "AWAITING_DOWN_REFUND")
    return { title: "กดบัตรไม่ได้ · รอร้านคืนเงินดาวน์", detail: "ร้านกำลังดำเนินการคืนเงินดาวน์ให้คุณ", waiting: true };
  if (s === "CUSTOMER_REFUNDED" || s === "DOWN_REFUNDED")
    return { title: "จบรายการแล้ว", detail: "เงินคืนเรียบร้อย ขอบคุณที่ใช้บริการ", waiting: true };
  if (isDocsRejected(s))
    return { title: "เอกสารไม่ผ่าน · ส่งใหม่อีกครั้ง", detail: "ดูเหตุผลด้านล่าง แล้วส่งเอกสารใหม่ทางแชท LINE", waiting: false };
  if (s === "AWAITING_DEPOSIT" || s === "PENDING")
    return { title: "โอนเงินจอง (มัดจำ)", detail: "โอนตามยอดที่แจ้งในแชท LINE แล้วส่งรูปสลิปกลับมาเพื่อยืนยัน", waiting: false };
  if (isAwaitingDocsReview(s))
    return { title: "ส่งเอกสารยืนยันตัวตน", detail: "ส่งเอกสารทางแชท LINE แล้วรอแอดมินตรวจสอบ", waiting: false };
  if (s === "AWAITING_DOWNPAYMENT" || s === "DOCS_APPROVED")
    return { title: "ชำระเงินดาวน์ส่วนที่เหลือ", detail: "โอนตามยอดที่แจ้งในแชท LINE แล้วส่งรูปสลิปกลับมา", waiting: false };
  if (s === "AWAITING_TICKET")
    return { title: "รอร้านกดบัตรให้", detail: "ทางร้านจะกดบัตรในรอบที่นัดไว้ แล้วแจ้งผลทางแชท LINE", waiting: true };
  if (isIssued(s)) {
    if (opts.hasOpenInstallment)
      return { title: "ผ่อนชำระรายงวด", detail: "โอนตามยอดของแต่ละงวด แล้วส่งรูปสลิปในแชท LINE ทุกครั้ง", waiting: false };
    return { title: "ชำระครบแล้ว 🎉", detail: "ไม่มียอดค้างชำระ ขอบคุณที่ผ่อนกับอิ้ง", waiting: true };
  }
  return { title: "กำลังดำเนินการ", detail: "ทางร้านจะแจ้งความคืบหน้าทางแชท LINE", waiting: true };
}

// Thai label for an Installment.status (the raw enum leaks into the UI otherwise).
export function installmentStatusLabel(s: string): { label: string; cls: string } {
  switch (s) {
    case "PAID":
      return { label: "ชำระแล้ว", cls: "text-green-600" };
    case "PARTIAL":
      return { label: "ชำระบางส่วน", cls: "text-amber-600" };
    case "LATE":
      return { label: "เลยกำหนด", cls: "text-rose-600" };
    default:
      return { label: "ยังไม่ชำระ", cls: "text-slate-400" };
  }
}

// Returns how many steps are done (0–7) and the label shown with the dots.
export function orderTimeline(s: string, allPaid = false): { done: number; label: string; cancelled?: boolean } {
  if (isCancelled(s)) return { done: 0, label: "ยกเลิกแล้ว", cancelled: true };
  // กดบัตรไม่ได้ — order leaves the happy path; show the refund state instead.
  if (isTicketFailed(s)) return { done: 4, label: `กดบัตรไม่ได้ · ${orderStatusLabel(s).label}`, cancelled: true };
  if (isIssued(s)) {
    // Ticket bought & issued → steps 1–5 done. While weekly งวด are still
    // open the order sits on "กำลังผ่อน"; once everything is paid, all 7 done.
    if (s === "COMPLETED" || allPaid) return { done: 7, label: "ชำระครบแล้ว 🎉" };
    return { done: 5, label: "กำลังผ่อนชำระรายงวด" };
  }
  if (isDocsRejected(s)) return { done: 1, label: "เอกสารไม่ผ่าน · รอแก้ไข" };
  if (s === "AWAITING_TICKET") return { done: 3, label: "ถัดไป · ชำระค่าบัตรคอนเสิร์ต" };
  if (s === "AWAITING_DOWNPAYMENT" || s === "DOCS_APPROVED") return { done: 2, label: "ถัดไป · วางดาวน์" };
  if (isAwaitingDocsReview(s)) return { done: 1, label: "ถัดไป · ส่งเอกสาร" };
  return { done: 0, label: "ถัดไป · โอนเงินจอง" };
}
