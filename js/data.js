export const PALETTE = ['#6366f1', '#0ea5a4', '#f97316', '#e65081', '#8b5cf6', '#16a34a', '#d97706', '#0891b2'];

export const ALGORITHMS = {
  fcfs: {
    label: 'FCFS',
    title: 'First Come, First Served',
    needsQuantum: false,
    description: 'غیرقابل‌وقفه؛ CPU همیشه قدیمی‌ترین پروسسِ آماده را بر اساس زمان ورود انتخاب می‌کند. در تساوی، ترتیب ثبت پروسس‌ها معیار است.'
  },
  sjf: {
    label: 'SJF',
    title: 'Shortest Job First',
    needsQuantum: false,
    description: 'غیرقابل‌وقفه؛ از بین پروسس‌های آماده، کوتاه‌ترین Burst انتخاب و تا پایان اجرا می‌شود. ورودِ بعدی باعث قطع اجرای فعلی نمی‌شود.'
  },
  rr: {
    label: 'Round Robin',
    title: 'Time-sliced fairness',
    needsQuantum: true,
    description: 'قابل‌وقفه؛ هر پروسس حداکثر به‌اندازهٔ Time Quantum اجرا و در صورت ناتمام‌بودن به انتهای صف FIFO بازمی‌گردد.'
  },
  srt: {
    label: 'SRT',
    title: 'Shortest Remaining Time',
    needsQuantum: false,
    description: 'نسخهٔ قابل‌وقفهٔ SJF؛ در هر واحد زمان، پروسسی با کمترین زمان باقی‌مانده اجرا می‌شود. ورود کارِ کوتاه‌تر می‌تواند CPU را بگیرد.'
  },
  mlfq: {
    label: 'MLFQ',
    title: 'Multi-Level Feedback Queue',
    needsQuantum: true,
    description: 'سه صف با اولویت Q0 > Q1 > Q2. کارهای تازه از Q0 شروع می‌کنند و پس از مصرف کامل کوانتوم، یک سطح تنزل می‌یابند.'
  }
};

export const EXAMPLE_PROCESSES = [
  { name: 'P1', arrival: 0, burst: 8, priority: 2 },
  { name: 'P2', arrival: 1, burst: 4, priority: 1 },
  { name: 'P3', arrival: 2, burst: 2, priority: 3 },
  { name: 'P4', arrival: 4, burst: 5, priority: 2 }
];
