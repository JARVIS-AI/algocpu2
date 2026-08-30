/** CPU scheduling algorithms. Every function returns the actual execution segments. */

const byArrival = (a, b) => a.arrival - b.arrival || a.order - b.order;
const pushSegment = (segments, segment) => {
  const last = segments.at(-1);
  if (last && last.pid === segment.pid && last.queue === segment.queue && last.end === segment.start && last.kind === segment.kind) {
    last.end = segment.end;
  } else {
    segments.push(segment);
  }
};

const addIdleUntilNextArrival = (segments, time, sorted, nextIndex) => {
  const nextTime = sorted[nextIndex].arrival;
  if (time < nextTime) pushSegment(segments, { pid: 'IDLE', label: 'IDLE', start: time, end: nextTime, kind: 'idle' });
  return nextTime;
};

const prepare = (processes) => processes.map((process, order) => ({ ...process, order, remaining: process.burst }));

export function simulateFCFS(processes) {
  const jobs = prepare(processes).sort(byArrival);
  const ready = [], segments = [];
  let time = 0, next = 0;
  while (ready.length || next < jobs.length) {
    if (!ready.length && time < jobs[next].arrival) time = addIdleUntilNextArrival(segments, time, jobs, next);
    while (next < jobs.length && jobs[next].arrival <= time) ready.push(jobs[next++]);
    const job = ready.shift();
    const end = time + job.remaining;
    pushSegment(segments, { pid: job.id, label: job.name, start: time, end, kind: 'run' });
    time = end;
  }
  return segments;
}

export function simulateSJF(processes) {
  const jobs = prepare(processes).sort(byArrival);
  const ready = [], segments = [];
  let time = 0, next = 0;
  while (ready.length || next < jobs.length) {
    if (!ready.length && time < jobs[next].arrival) time = addIdleUntilNextArrival(segments, time, jobs, next);
    while (next < jobs.length && jobs[next].arrival <= time) ready.push(jobs[next++]);
    ready.sort((a, b) => a.remaining - b.remaining || byArrival(a, b));
    const job = ready.shift();
    const end = time + job.remaining;
    pushSegment(segments, { pid: job.id, label: job.name, start: time, end, kind: 'run' });
    time = end;
  }
  return segments;
}

export function simulateRR(processes, quantum) {
  const jobs = prepare(processes).sort(byArrival);
  const ready = [], segments = [];
  let time = 0, next = 0;
  while (ready.length || next < jobs.length) {
    if (!ready.length && time < jobs[next].arrival) time = addIdleUntilNextArrival(segments, time, jobs, next);
    while (next < jobs.length && jobs[next].arrival <= time) ready.push(jobs[next++]);
    const job = ready.shift();
    const slice = Math.min(quantum, job.remaining);
    const end = time + slice;
    pushSegment(segments, { pid: job.id, label: job.name, start: time, end, kind: 'run' });
    job.remaining -= slice;
    time = end;
    while (next < jobs.length && jobs[next].arrival <= time) ready.push(jobs[next++]);
    if (job.remaining > 0) ready.push(job);
  }
  return segments;
}

export function simulateSRT(processes) {
  const jobs = prepare(processes).sort(byArrival);
  const ready = [], segments = [];
  let time = 0, next = 0;
  while (ready.length || next < jobs.length) {
    if (!ready.length && time < jobs[next].arrival) time = addIdleUntilNextArrival(segments, time, jobs, next);
    while (next < jobs.length && jobs[next].arrival <= time) ready.push(jobs[next++]);
    ready.sort((a, b) => a.remaining - b.remaining || byArrival(a, b));
    const job = ready[0];
    pushSegment(segments, { pid: job.id, label: job.name, start: time, end: time + 1, kind: 'run' });
    job.remaining -= 1;
    time += 1;
    if (job.remaining === 0) ready.shift();
  }
  return segments;
}

/**
 * Default MLFQ policy: 3 FIFO queues. New jobs enter Q0. Q0 uses q, Q1 uses 2q,
 * Q2 is FCFS. Exhausting a slice demotes a job. A new higher-priority job preempts
 * a lower queue job, which keeps its unspent slice when it returns to the queue front.
 */
export function simulateMLFQ(processes, quantum) {
  const jobs = prepare(processes).sort(byArrival);
  const queues = [[], [], []], segments = [];
  const quantums = [quantum, quantum * 2, Infinity];
  let time = 0, next = 0, current = null;

  const admitJobs = () => {
    while (next < jobs.length && jobs[next].arrival <= time) queues[0].push({ job: jobs[next++], used: 0 });
  };
  const highestReadyQueue = () => queues.findIndex((queue) => queue.length > 0);

  while (current || queues.some((queue) => queue.length) || next < jobs.length) {
    if (!current && !queues.some((queue) => queue.length)) {
      time = addIdleUntilNextArrival(segments, time, jobs, next);
    }
    admitJobs();
    const higherQueue = current ? queues.findIndex((queue, index) => index < current.queue && queue.length) : -1;
    if (current && higherQueue !== -1) {
      queues[current.queue].unshift(current);
      current = null;
    }
    if (!current) {
      const queue = highestReadyQueue();
      if (queue === -1) continue;
      current = { ...queues[queue].shift(), queue };
    }
    const { job, queue } = current;
    pushSegment(segments, { pid: job.id, label: job.name, start: time, end: time + 1, kind: 'run', queue });
    job.remaining -= 1;
    current.used += 1;
    time += 1;
    if (job.remaining === 0) current = null;
    else if (current.used >= quantums[queue] && queue < 2) {
      queues[queue + 1].push({ job, used: 0 });
      current = null;
    }
  }
  return segments;
}

export function runSchedule(processes, algorithm, quantum = 2) {
  const safeQuantum = Math.max(1, Number.parseInt(quantum, 10) || 1);
  switch (algorithm) {
    case 'fcfs': return simulateFCFS(processes);
    case 'sjf': return simulateSJF(processes);
    case 'rr': return simulateRR(processes, safeQuantum);
    case 'srt': return simulateSRT(processes);
    case 'mlfq': return simulateMLFQ(processes, safeQuantum);
    default: throw new Error('Unknown scheduling algorithm');
  }
}

export function calculateMetrics(processes, segments) {
  const activeSegments = segments.filter((segment) => segment.kind === 'run');
  const metrics = processes.map((process) => {
    const runs = activeSegments.filter((segment) => segment.pid === process.id);
    const start = runs[0].start;
    const completion = runs.at(-1).end;
    const turnaround = completion - process.arrival;
    return { ...process, start, completion, turnaround, waiting: turnaround - process.burst, response: start - process.arrival };
  });
  const total = (property) => metrics.reduce((sum, process) => sum + process[property], 0);
  const makespan = segments.at(-1)?.end || 0;
  const busyTime = activeSegments.reduce((sum, segment) => sum + segment.end - segment.start, 0);
  const count = metrics.length || 1;
  return {
    processes: metrics,
    makespan,
    busyTime,
    averageWaiting: total('waiting') / count,
    averageTurnaround: total('turnaround') / count,
    averageResponse: total('response') / count,
    cpuUtilization: makespan ? (busyTime / makespan) * 100 : 0,
    throughput: makespan ? metrics.length / makespan : 0
  };
}
