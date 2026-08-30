import { ALGORITHMS, EXAMPLE_PROCESSES, PALETTE } from './data.js';
import { calculateMetrics, runSchedule } from './algorithms.js';

const $ = (selector) => document.querySelector(selector);
const els = {
  themeToggle: $('#themeToggle'), statusPill: $('#statusPill'), processForm: $('#processForm'),
  editProcessId: $('#editProcessId'), processName: $('#processName'), arrival: $('#arrivalTime'), burst: $('#burstTime'), priority: $('#priority'), processSubmit: $('#processSubmit'),
  processTable: $('#processTableBody'), emptyState: $('#emptyProcessState'), processCount: $('#processCount'), formMessage: $('#formMessage'),
  loadExample: $('#loadExample'), addRandom: $('#addRandom'), resetProcesses: $('#resetProcesses'), algorithm: $('#algorithmSelect'), quantumField: $('#quantumField'), quantum: $('#timeQuantum'), algorithmInfo: $('#algorithmInfo'), run: $('#runSimulation'), policyCard: $('#policyCard'),
  results: $('#resultsSection'), resultAlgorithm: $('#resultAlgorithm'), metricCards: $('#metricCards'), gantt: $('#ganttChart'), ganttDetail: $('#ganttDetail'), queueLegend: $('#queueLegend'), queueSection: $('#queueSection'), queueViz: $('#queueVisualization'),
  resultTable: $('#resultTableBody'), eventLog: $('#eventLog'), playbackButton: $('#playbackButton'), playbackRange: $('#playbackRange'), playbackText: $('#playbackText'), rerun: $('#rerunButton')
};

const state = { processes: [], result: null, playbackIndex: 0, timer: null };

function uid() { return `p-${Date.now()}-${Math.random().toString(16).slice(2)}`; }
function format(value, digits = 2) { return Number(value).toLocaleString('en-US', { maximumFractionDigits: digits }); }
function esc(value) { const el = document.createElement('span'); el.textContent = value; return el.innerHTML; }
function colorFor(index) { return PALETTE[index % PALETTE.length]; }
function getProcessColor(id) { return state.processes.find((process) => process.id === id)?.color || '#94a3b8'; }

function showMessage(message = '', kind = 'error') {
  els.formMessage.textContent = message;
  els.formMessage.style.color = kind === 'success' ? '#0f9f6e' : 'var(--danger)';
}

function renderProcesses() {
  els.processCount.textContent = `${state.processes.length} پروسس`;
  els.emptyState.classList.toggle('hidden', state.processes.length > 0);
  els.processTable.innerHTML = state.processes.map((process) => `
    <tr>
      <td><span class="process-cell"><i class="process-swatch" style="background:${process.color}"></i>${esc(process.name)}</span></td>
      <td dir="ltr">${process.arrival}</td><td dir="ltr">${process.burst}</td><td dir="ltr">${process.priority}</td>
      <td><div class="table-actions"><button class="table-button" data-action="edit" data-id="${process.id}" title="ویرایش">✎</button><button class="table-button delete" data-action="delete" data-id="${process.id}" title="حذف">×</button></div></td>
    </tr>`).join('');
}

function resetForm() {
  els.processForm.reset();
  els.arrival.value = 0; els.burst.value = 4; els.priority.value = 1;
  els.editProcessId.value = '';
  els.processSubmit.innerHTML = '<span>＋</span> افزودن پروسس';
}

function submitProcess(event) {
  event.preventDefault();
  const name = els.processName.value.trim() || `P${state.processes.length + 1}`;
  const arrival = Number(els.arrival.value), burst = Number(els.burst.value), priority = Number(els.priority.value);
  if (!Number.isInteger(arrival) || arrival < 0 || !Number.isInteger(burst) || burst < 1 || !Number.isInteger(priority) || priority < 1) {
    showMessage('مقادیر باید عدد صحیح معتبر باشند (ورود ≥ ۰ و Burst/اولویت ≥ ۱).'); return;
  }
  const editing = state.processes.find((process) => process.id === els.editProcessId.value);
  if (editing) {
    Object.assign(editing, { name, arrival, burst, priority });
    showMessage(`پروسس ${name} به‌روزرسانی شد.`, 'success');
  } else {
    state.processes.push({ id: uid(), name, arrival, burst, priority, color: colorFor(state.processes.length) });
    showMessage(`پروسس ${name} اضافه شد.`, 'success');
  }
  renderProcesses(); resetForm(); invalidateResults();
}

function handleTableActions(event) {
  const button = event.target.closest('button[data-action]'); if (!button) return;
  const process = state.processes.find((item) => item.id === button.dataset.id); if (!process) return;
  if (button.dataset.action === 'delete') {
    state.processes = state.processes.filter((item) => item.id !== process.id);
    showMessage(`${process.name} حذف شد.`, 'success'); renderProcesses(); invalidateResults();
  } else {
    els.editProcessId.value = process.id; els.processName.value = process.name; els.arrival.value = process.arrival; els.burst.value = process.burst; els.priority.value = process.priority;
    els.processSubmit.innerHTML = '<span>✓</span> ذخیرهٔ تغییرات'; showMessage(`در حال ویرایش ${process.name}`,'success'); els.processName.focus();
  }
}

function addExample() {
  state.processes = EXAMPLE_PROCESSES.map((process, index) => ({ ...process, id: uid(), color: colorFor(index) }));
  renderProcesses(); resetForm(); showMessage('نمونهٔ چهارپروسسی بارگذاری شد.', 'success'); invalidateResults();
}

function addRandomProcess() {
  const index = state.processes.length;
  const arrivals = state.processes.map((process) => process.arrival);
  const arrival = arrivals.length ? Math.max(0, Math.max(...arrivals) + Math.floor(Math.random() * 4) - 1) : 0;
  const process = { id: uid(), name: `P${index + 1}`, arrival, burst: 1 + Math.floor(Math.random() * 8), priority: 1 + Math.floor(Math.random() * 4), color: colorFor(index) };
  state.processes.push(process); renderProcesses(); showMessage(`${process.name} اضافه شد.`, 'success'); invalidateResults();
}

function resetProcesses() {
  if (!state.processes.length) return;
  state.processes = []; resetForm(); renderProcesses(); showMessage('فهرست پروسس‌ها پاک شد.', 'success'); invalidateResults();
}

function updateAlgorithmUI() {
  const info = ALGORITHMS[els.algorithm.value];
  els.quantumField.classList.toggle('hidden', !info.needsQuantum);
  els.policyCard.classList.toggle('hidden', els.algorithm.value !== 'mlfq');
  els.algorithmInfo.innerHTML = `<h3>${info.label} <span style="direction:ltr;display:inline-block;color:var(--muted);font-weight:500">— ${info.title}</span></h3><p>${info.description}</p>`;
}

function runSimulation() {
  if (!state.processes.length) { showMessage('حداقل یک پروسس اضافه کنید تا شبیه‌سازی اجرا شود.'); return; }
  const quantum = Number(els.quantum.value);
  if (ALGORITHMS[els.algorithm.value].needsQuantum && (!Number.isInteger(quantum) || quantum < 1)) { showMessage('Time Quantum باید عدد صحیحِ حداقل ۱ باشد.'); return; }
  try {
    const segments = runSchedule(state.processes, els.algorithm.value, quantum);
    const metrics = calculateMetrics(state.processes, segments);
    state.result = { algorithm: els.algorithm.value, quantum, segments, metrics };
    state.playbackIndex = segments.length;
    renderResults();
    els.results.classList.remove('hidden');
    els.results.scrollIntoView({ behavior: 'smooth', block: 'start' });
    els.statusPill.textContent = `${ALGORITHMS[els.algorithm.value].label} اجرا شد`;
  } catch (error) { showMessage(`خطا در شبیه‌سازی: ${error.message}`); }
}

function invalidateResults() {
  stopPlayback(); state.result = null; els.results.classList.add('hidden'); els.statusPill.textContent = 'آمادهٔ شبیه‌سازی';
}

function renderMetrics(metrics) {
  const cards = [
    ['میانگین انتظار', format(metrics.averageWaiting), 'time', '#6366f1'],
    ['میانگین Turnaround', format(metrics.averageTurnaround), 'time', '#0ea5a4'],
    ['میانگین Response', format(metrics.averageResponse), 'time', '#f97316'],
    ['CPU Utilization', format(metrics.cpuUtilization), '%', '#e65081'],
    ['Throughput', format(metrics.throughput, 3), 'process/time', '#8b5cf6'],
    ['کل زمان اجرا', format(metrics.makespan), 'time', '#16a34a']
  ];
  els.metricCards.innerHTML = cards.map(([label, value, unit, color]) => `<article class="metric-card" style="--metric-color:${color}"><div class="metric-label">${label}</div><div class="metric-value">${value}<span class="metric-unit">${unit}</span></div></article>`).join('');
}

function renderGantt() {
  const { segments, metrics, algorithm } = state.result;
  const widthBase = Math.max(610, metrics.makespan * 34);
  els.gantt.style.minWidth = `${widthBase}px`;
  els.gantt.innerHTML = segments.map((segment, index) => {
    const duration = segment.end - segment.start;
    const percentage = (duration / metrics.makespan) * 100;
    const idle = segment.kind === 'idle';
    const future = index >= state.playbackIndex ? 'future' : '';
    const queueAttr = segment.queue !== undefined ? `data-queue="${segment.queue}"` : '';
    const background = idle ? '' : `background:${getProcessColor(segment.pid)}`;
    return `<button type="button" class="gantt-segment ${idle ? 'idle' : ''} ${future}" ${queueAttr} data-index="${index}" style="width:${percentage}%;${background};animation-delay:${Math.min(index * 40, 600)}ms" aria-label="${segment.label} از ${segment.start} تا ${segment.end}">${segment.label}</button>`;
  }).join('') + `<span class="gantt-time start" style="left:0">0</span>${segments.map((segment, index) => `<span class="gantt-time ${index === segments.length - 1 ? 'end' : ''}" style="left:${(segment.end / metrics.makespan) * 100}%">${segment.end}</span>`).join('')}`;
  els.gantt.querySelectorAll('.gantt-segment').forEach((segmentEl) => {
    const update = () => showSegmentDetail(segments[Number(segmentEl.dataset.index)]);
    segmentEl.addEventListener('mouseenter', update); segmentEl.addEventListener('focus', update); segmentEl.addEventListener('click', update);
  });
  els.queueLegend.classList.toggle('hidden', algorithm !== 'mlfq');
  els.playbackRange.max = segments.length;
  els.playbackRange.value = state.playbackIndex;
  updatePlaybackText();
}

function showSegmentDetail(segment) {
  const queueText = segment.queue !== undefined ? ` · Q${segment.queue}` : '';
  els.ganttDetail.textContent = `${segment.kind === 'idle' ? 'CPU Idle' : segment.label}${queueText}  |  start: ${segment.start}  end: ${segment.end}  duration: ${segment.end - segment.start}`;
}

function renderQueueVisualization() {
  const { segments, metrics, algorithm } = state.result;
  els.queueSection.classList.toggle('hidden', algorithm !== 'mlfq');
  if (algorithm !== 'mlfq') return;
  const queues = [0, 1, 2];
  els.queueViz.innerHTML = queues.map((queue) => {
    const blocks = segments.filter((segment) => segment.queue === queue).map((segment) => {
      const width = ((segment.end - segment.start) / metrics.makespan) * 100;
      return `<div class="queue-block" style="width:${width}%;background:${getProcessColor(segment.pid)}" title="${segment.label}: ${segment.start}–${segment.end}">${segment.label}</div>`;
    }).join('');
    return `<div class="queue-row"><span class="queue-name">Q${queue}</span><div class="queue-lane">${blocks || '<span style="padding:7px;color:var(--muted);font-size:.65rem">بدون اجرا</span>'}</div></div>`;
  }).join('');
}

function renderResultTable(metrics) {
  els.resultTable.innerHTML = metrics.processes.map((process) => `<tr>
    <td><span class="process-cell"><i class="process-swatch" style="background:${process.color}"></i>${esc(process.name)}</span></td>
    <td dir="ltr">${process.arrival}</td><td dir="ltr">${process.burst}</td><td dir="ltr">${process.start}</td><td dir="ltr">${process.completion}</td><td dir="ltr">${process.turnaround}</td><td dir="ltr">${process.waiting}</td><td dir="ltr">${process.response}</td>
  </tr>`).join('');
}

function renderEventLog(metrics) {
  const events = metrics.processes.flatMap((process) => [
    { time: process.arrival, text: `<span class="event-process">${esc(process.name)}</span> arrived` },
    { time: process.completion, text: `<span class="event-process">${esc(process.name)}</span> completed` }
  ]).sort((a, b) => a.time - b.time || (a.text.includes('arrived') ? -1 : 1));
  els.eventLog.innerHTML = events.map((event) => `<li><span class="event-time">t = ${event.time}</span><span>${event.text}</span></li>`).join('');
}

function renderResults() {
  const { algorithm, metrics } = state.result;
  els.resultAlgorithm.textContent = `(${ALGORITHMS[algorithm].label})`;
  renderMetrics(metrics); renderGantt(); renderQueueVisualization(); renderResultTable(metrics); renderEventLog(metrics);
}

function updatePlaybackText() {
  if (!state.result) return;
  const previous = state.result.segments[state.playbackIndex - 1];
  els.playbackText.textContent = `t = ${previous?.end ?? 0}`;
  els.playbackButton.textContent = state.timer ? '❚❚' : '▶';
}

function setPlayback(index) {
  if (!state.result) return;
  state.playbackIndex = Math.max(0, Math.min(Number(index), state.result.segments.length));
  els.gantt.querySelectorAll('.gantt-segment').forEach((segment, idx) => segment.classList.toggle('future', idx >= state.playbackIndex));
  els.playbackRange.value = state.playbackIndex; updatePlaybackText();
}

function stopPlayback() { if (state.timer) window.clearInterval(state.timer); state.timer = null; updatePlaybackText(); }
function togglePlayback() {
  if (!state.result) return;
  if (state.timer) { stopPlayback(); return; }
  if (state.playbackIndex >= state.result.segments.length) setPlayback(0);
  state.timer = window.setInterval(() => {
    setPlayback(state.playbackIndex + 1);
    if (state.playbackIndex >= state.result.segments.length) stopPlayback();
  }, 520);
  updatePlaybackText();
}

function setupTheme() {
  const preferred = localStorage.getItem('cpu-lab-theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.theme = preferred;
  els.themeToggle.textContent = preferred === 'dark' ? '☀' : '☾';
  els.themeToggle.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next; localStorage.setItem('cpu-lab-theme', next); els.themeToggle.textContent = next === 'dark' ? '☀' : '☾';
  });
}

function bindEvents() {
  els.processForm.addEventListener('submit', submitProcess); els.processTable.addEventListener('click', handleTableActions);
  els.loadExample.addEventListener('click', addExample); els.addRandom.addEventListener('click', addRandomProcess); els.resetProcesses.addEventListener('click', resetProcesses);
  els.algorithm.addEventListener('change', updateAlgorithmUI); els.run.addEventListener('click', runSimulation); els.rerun.addEventListener('click', runSimulation);
  els.playbackButton.addEventListener('click', togglePlayback); els.playbackRange.addEventListener('input', (event) => { stopPlayback(); setPlayback(event.target.value); });
}

setupTheme(); bindEvents(); renderProcesses(); updateAlgorithmUI();
