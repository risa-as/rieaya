export async function register() {
  // يبدأ المجدول داخل سيرفر Next عندما يكون SCHEDULER_MODE=internal (الافتراضي)
  if (process.env.NEXT_RUNTIME === "nodejs" && (process.env.SCHEDULER_MODE ?? "internal") === "internal") {
    const { startScheduler } = await import("./lib/scheduler");
    startScheduler();
  }
}
