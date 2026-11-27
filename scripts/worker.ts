/**
 * عامل مستقل للمجدول: npm run worker
 * استخدمه عندما يكون SCHEDULER_MODE=external (مثلاً عند تشغيل أكثر من نسخة من الموقع).
 */
import "dotenv/config";
import { startScheduler } from "../src/lib/scheduler";

startScheduler();
