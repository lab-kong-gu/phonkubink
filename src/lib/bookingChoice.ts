// A booking return destination is always rebuilt from two public IDs.
export function bookingChoice(concertId: unknown, planId: unknown) {
  const validId = /^[A-Za-z0-9_-]{1,128}$/;
  if (typeof concertId !== "string" || typeof planId !== "string" ||
      !validId.test(concertId) || !validId.test(planId)) return null;

  const query = new URLSearchParams({ concertId, planId }).toString();
  return { query, path: `/concerts/${concertId}?planId=${planId}#booking` };
}

export const BOOKING_COOKIE = "line_booking_choice";
