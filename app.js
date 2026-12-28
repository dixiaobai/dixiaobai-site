/* 莜誉 youyu-agent · 产品介绍页交互（零依赖） */

const DEMOS = {
  report: {
    prompt: '把 ~/下载/销售明细.xlsx 按区域汇总，做成一份带图表的 Excel，并总结 3 条结论。',
    steps: [
      { seal: '懂', title: '先看清要交付什么', tools: ['理解'], detail: '读取表格结构，确认字段和统计口径；把「带图表的 Excel + 3 条结论」设为验收目标。' },
      { seal: '读', title: '读文件，找到关键列', tools: ['fs_list', 'run_code'], detail: '发现 4 个工作表、1.2 万行记录；用 Python 清洗重复行与空值。' },
      { seal: '算', title: '汇总并生成交付物', tools: ['run_code', 'office_write'], detail: '按区域和月份汇总，生成「区域汇总.xlsx」，保留原始数据页与汇总页。' },
      { seal: '验', title: '检查结果，再交付', tools: ['deliver_file'], detail: '核对合计与源表一致，标记最终文件；没有通过的步骤可以回退重来。' },
    ],
    answer: '已按区域汇总 1.2 万行记录，37 条重复项已剔除。华北增长最快，华东贡献了 42% 的营收。',
    files: ['区域汇总.xlsx'],
  },
  research: {
    prompt: '调研本地桌面 Agent 的常见形态，整理成一份带来源的简报。',
    steps: [
      { seal: '懂', title: '拆问题，先定验收', tools: ['理解'], detail: '拆成产品形态、隐私方式、交付能力三块；结论必须带来源。' },
      { seal: '搜', title: '联网查资料', tools: ['web_search', 'fetch_url'], detail: '按主题检索公开资料与产品文档，先按来源可靠性做一轮筛选。' },
      { seal: '派', title: '派子智能体并行核对', tools: ['spawn_subagent'], detail: '一个整理产品形态，一个核对本地化描述；互不依赖的工作同时推进。' },
      { seal: '写', title: '汇成简报并保存', tools: ['fs_write'], detail: '合并研究结论，标注分歧与不确定项，把带来源的简报保存到工作区。' },
    ],
    answer: '本地桌面 Agent 正从「聊天壳」转向「工作台」：可执行的任务闭环和本地数据边界，是用户最在意的两件事。',
    files: ['调研简报.md', '来源清单.md'],
  },
  slides: {
    prompt: '把这份项目复盘整理成 6 页汇报 PPT，先生成文件，再总结重点。',
    steps: [
      { seal: '懂', title: '梳理结构', tools: ['理解'], detail: '把复盘拆成 6 页：封面、目标、结果、问题、经验、下一步。' },
      { seal: '读', title: '读复盘材料', tools: ['fs_read'], detail: '读取项目复盘，提取目标、过程、结果数据与待办事项。' },
      { seal: '做', title: '生成演示文稿', tools: ['office_write'], detail: '写入 6 页 PPTX，保留一组关键数字和三条可执行的下一步。' },
      { seal: '验', title: '检查并标记交付', tools: ['deliver_file'], detail: '确认文件已生成且可打开，把它标记为本轮交付物。' },
    ],
    answer: '6 页复盘汇报已生成，重点保留了结果数据、两个关键问题和下一步计划。',
    files: ['项目复盘.pptx'],
  },
  review: {
    prompt: '看看 src/ 下这轮改动有没有边界问题，只指出真正要修的，不要顺手重构。',
    steps: [
      { seal: '懂', title: '先定审查范围', tools: ['理解'], detail: '只看这轮 diff 与相关调用点；每条结论要带文件与行号。' },
      { seal: '读', title: '读改动与上下文', tools: ['fs_read', 'fs_list'], detail: '核对输入校验、错误分支和异步取消路径，避免只凭片段下结论。' },
      { seal: '验', title: '跑最小复现', tools: ['run_code'], detail: '用一段小脚本复现边界输入，确认问题确实能够触发。' },
      { seal: '改', title: '只修根因并验证', tools: ['str_replace', 'run_code'], detail: '只改出错的那处判断，重跑复现脚本，确认失败用例通过。' },
    ],
    answer: '发现 1 处边界读取问题：空数组时会直接取首项。已补上提前返回并重跑复现脚本，用例通过。',
    files: ['本次改动', '复现结果.txt'],
  },
};

const workbench = document.getElementById('workbench-window');
const promptEl = document.getElementById('wb-prompt');
const traceEl = document.getElementById('wb-trace');
const answerEl = document.getElementById('wb-answer');
const answerTextEl = document.getElementById('wb-answer-text');
const filesEl = document.getElementById('wb-files');
const demoChips = Array.from(document.querySelectorAll('.demo-chip'));

function renderDemo(name) {
  const demo = DEMOS[name];
  if (!demo || !workbench || !traceEl || !answerEl) return;
  workbench.dataset.scenario = name;
  if (promptEl) promptEl.textContent = demo.prompt;
  traceEl.replaceChildren();
  demo.steps.forEach((step, index) => {
    const row = document.createElement('article');
    row.className = 'trace-step';
    row.style.setProperty('--i', String(index));

    const seal = document.createElement('span');
    seal.className = 'step-seal';
    seal.textContent = step.seal;

    const main = document.createElement('div');
    main.className = 'step-main';

    const head = document.createElement('div');
    head.className = 'step-head';
    const title = document.createElement('span');
    title.className = 'step-title';
    title.textContent = step.title;
    head.appendChild(title);
    for (const tool of step.tools) {
      const tag = document.createElement('span');
      tag.className = 'tool-tag';
      tag.textContent = tool;
      head.appendChild(tag);
    }

    const detail = document.createElement('p');
    detail.className = 'step-detail';
    detail.textContent = step.detail;
    main.append(head, detail);
    row.append(seal, main);
    traceEl.appendChild(row);
  });

  answerEl.style.setProperty('--n', String(demo.steps.length));
  if (answerTextEl) answerTextEl.textContent = demo.answer;
  if (filesEl) {
    filesEl.replaceChildren();
    for (const file of demo.files) {
      const chip = document.createElement('span');
      chip.className = 'file-chip';
      chip.textContent = file;
      filesEl.appendChild(chip);
    }
  }
  // 重新触发答复卡片的入场动画
  answerEl.style.animation = 'none';
  void answerEl.offsetWidth;
  answerEl.style.animation = '';
}

if (demoChips.length) {
  demoChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const name = chip.dataset.demo;
      if (!name || chip.getAttribute('aria-pressed') === 'true') return;
      demoChips.forEach((item) => item.setAttribute('aria-pressed', String(item === chip)));
      renderDemo(name);
    });
  });
  renderDemo('report');
}

/* 能力工坊标签页 */
const capTabs = Array.from(document.querySelectorAll('.cap-tab'));
const capPanels = Array.from(document.querySelectorAll('.cap-panel'));

function selectCapability(name, focusTab = false) {
  capTabs.forEach((tab) => {
    const active = tab.dataset.cap === name;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active && focusTab) tab.focus();
  });
  capPanels.forEach((panel) => {
    panel.hidden = panel.dataset.panel !== name;
  });
}

if (capTabs.length) {
  capTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectCapability(tab.dataset.cap));
    tab.addEventListener('keydown', (event) => {
      const keys = ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      let next = index;
      if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = capTabs.length - 1;
      else {
        const direction = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
        next = (index + direction + capTabs.length) % capTabs.length;
      }
      selectCapability(capTabs[next].dataset.cap, true);
    });
  });
}

/* 顶栏滚动细线 */
const header = document.querySelector('.site-header');
function syncHeader() {
  if (!header) return;
  header.classList.toggle('is-scrolled', window.scrollY > 8);
}
syncHeader();
window.addEventListener('scroll', syncHeader, { passive: true });

/* 复制浏览器版启动命令 */
const copyButton = document.getElementById('copy-command');
const browserCommand = '.\\runtime\\node\\node.exe --experimental-strip-types ui\\server.mjs';

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 回退到 execCommand
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.left = '-9999px';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  area.remove();
  return ok;
}

if (copyButton) {
  let timer = 0;
  copyButton.addEventListener('click', async () => {
    const ok = await copyText(browserCommand);
    copyButton.textContent = ok ? '已复制' : '复制失败';
    copyButton.dataset.copied = String(ok);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      copyButton.textContent = '复制命令';
      copyButton.dataset.copied = 'false';
    }, 1600);
  });
}

/* 记忆星海演示 */
const SEA_COLORS = {
  偏好: '#8ee0c7',
  规则: '#f0c77e',
  事实: '#7fc7ef',
  事件: '#f2a78f',
  洞察: '#c1adff',
  摘要: '#a9e3b0',
  产物: '#f0b6d3',
};
const SEA_KIND_EN = {
  偏好: 'preference',
  规则: 'rule',
  事实: 'fact',
  事件: 'event',
  洞察: 'insight',
  摘要: 'summary',
  产物: 'artifact',
};
const SEA_MEMORIES = [
  { kind: '偏好', text: '中文沟通，代码标识符保留原样。', tags: ['沟通', '偏好'], links: [7, 12] },
  { kind: '规则', text: '涉及外部操作前先确认授权范围。', tags: ['安全', '协作'], links: [5, 11] },
  { kind: '事实', text: '当前工作区是一个 TypeScript 本地 Agent 项目。', tags: ['项目', '上下文'], links: [6, 7] },
  { kind: '洞察', text: '把长任务拆成可验证的小步，回退成本最低。', tags: ['方法', '工作流'], links: [8, 9] },
  { kind: '偏好', text: '回复先给结论，再补必要依据。', tags: ['沟通', '输出'], links: [0, 12] },
  { kind: '规则', text: '没有用户确认，不改动已交付的文件。', tags: ['安全', '交付'], links: [1, 11, 14] },
  { kind: '事件', text: '12 月 28 日上线检察官实时纠偏、每日复盘、修复请求与记忆自我整理。', tags: ['里程碑', '检察官', '记忆'], links: [2, 9] },
  { kind: '摘要', text: '最近在读莜誉的上下文与记忆分层。', tags: ['项目', '记忆'], links: [0, 2, 10] },
  { kind: '洞察', text: '共享任务板让主 Agent 与子智能体分工不撞车。', tags: ['协作', '子智能体'], links: [3, 9, 10] },
  { kind: '事实', text: '技能分全局与工作区两种作用域。', tags: ['技能', '隔离'], links: [3, 6, 8, 10] },
  { kind: '事实', text: '长期记忆分为多种类型，并保留相互联系。', tags: ['记忆', '结构'], links: [7, 8, 9, 13] },
  { kind: '规则', text: '自动发起的全局记忆先成为候选，审核后才生效。', tags: ['记忆', '审核'], links: [1, 5] },
  { kind: '偏好', text: '界面克制，信息层级先于装饰。', tags: ['设计', '界面'], links: [0, 4, 15] },
  { kind: '产物', text: '记忆星海把长期记忆画成可旋转的星座。', tags: ['记忆', '产物'], links: [10, 14] },
  { kind: '产物', text: '调研简报.md 附带了逐条来源清单。', tags: ['调研', '产物'], links: [5, 13, 15] },
  { kind: '事件', text: '给调研任务派了两个子智能体并行核对来源。', tags: ['子智能体', '调研'], links: [12, 14] },
];

function initMemorySea() {
  const canvas = document.getElementById('memory-sea-demo');
  const stage = canvas?.closest('.sea-stage');
  const card = document.getElementById('sea-card');
  if (!canvas || !stage) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const kindEl = document.getElementById('sea-kind');
  const textEl = document.getElementById('sea-text');
  const tagsEl = document.getElementById('sea-tags');
  const closeButton = document.getElementById('sea-card-close');
  const sampleButton = document.getElementById('sea-sample');
  const tidyButton = document.getElementById('sea-tidy');
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const TAU = Math.PI * 2;

  const nodes = SEA_MEMORIES.map((entry, i) => {
    const y = 1 - ((i + 0.5) * 2) / SEA_MEMORIES.length;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = i * 2.399963229728653 + 0.6;
    return {
      ...entry,
      i,
      color: SEA_COLORS[entry.kind] || '#8ee0c7',
      x: Math.cos(theta) * ring,
      y,
      z: Math.sin(theta) * ring,
    };
  });
  const edges = [];
  const seenEdges = new Set();
  for (const node of nodes) {
    for (const target of node.links) {
      if (target === node.i || !nodes[target]) continue;
      const a = Math.min(node.i, target);
      const b = Math.max(node.i, target);
      const key = `${a}-${b}`;
      if (seenEdges.has(key)) continue;
      seenEdges.add(key);
      edges.push([a, b]);
    }
  }
  const fract = (value) => value - Math.floor(value);
  const ambient = Array.from({ length: 30 }, (_, i) => ({
    x: fract(Math.sin(i * 127.1 + 31.7) * 43758.5453),
    y: fract(Math.sin(i * 269.5 + 11.3) * 24634.6345),
    size: 0.55 + fract(Math.sin(i * 419.2 + 7.1) * 15731.743) * 1.05,
    phase: i * 1.7,
  }));

  const state = {
    yaw: 0.55,
    pitch: -0.18,
    zoom: 1,
    panX: 0,
    panY: 0,
    selected: -1,
    hover: -1,
  };
  let cssW = 0;
  let cssH = 0;
  let dpr = 1;
  let projected = [];
  let drag = null;
  let raf = 0;
  let visible = true;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const hexA = (hex, alpha) => {
    const value = Number.parseInt(hex.slice(1), 16);
    return `rgba(${value >> 16}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
  };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    cssW = rect.width;
    cssH = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(cssW * dpr);
    const height = Math.round(cssH * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }

  function roundRectPath(x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function drawLabel(point, node) {
    const label = node.kind;
    ctx.font = '600 10.5px "Noto Sans SC", "Microsoft YaHei", sans-serif';
    const textWidth = ctx.measureText(label).width;
    const width = textWidth + 16;
    const height = 21;
    let x = clamp(point.x - width / 2, 8, Math.max(8, cssW - width - 8));
    let y = point.y - point.r - height - 9;
    if (y < 34) y = point.y + point.r + 9;
    if (y + height > cssH - 54) y = Math.max(34, point.y - point.r - height - 9);
    roundRectPath(x, y, width, height, 6);
    ctx.fillStyle = 'rgba(6, 26, 22, .86)';
    ctx.fill();
    ctx.strokeStyle = hexA(node.color, 0.5);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#effaf6';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 8, y + height / 2 + 0.5);
  }

  function draw(now) {
    if (!cssW || !cssH) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const cosYaw = Math.cos(state.yaw);
    const sinYaw = Math.sin(state.yaw);
    const cosPitch = Math.cos(state.pitch);
    const sinPitch = Math.sin(state.pitch);
    const baseRadius = Math.min(cssW, cssH) * 0.3 * state.zoom;
    const centerX = cssW / 2 + state.panX;
    const centerY = cssH / 2 + state.panY;
    const projectedIndex = new Array(nodes.length);

    projected = nodes.map((node) => {
      const x1 = node.x * cosYaw - node.z * sinYaw;
      const z1 = node.x * sinYaw + node.z * cosYaw;
      const y2 = node.y * cosPitch - z1 * sinPitch;
      const z2 = node.y * sinPitch + z1 * cosPitch;
      const perspective = 2.7 / (2.7 + z2);
      const depth = clamp((1 - z2) / 2, 0, 1);
      const point = {
        i: node.i,
        x: centerX + x1 * baseRadius * perspective,
        y: centerY + y2 * baseRadius * perspective,
        z2,
        depth,
        r: (1.2 + depth * 2.8) * (0.92 + 0.08 * state.zoom),
      };
      projectedIndex[node.i] = point;
      return point;
    });

    for (const star of ambient) {
      const twinkle = reduceMotion ? 0.8 : 0.65 + 0.35 * Math.sin(now * 0.0012 + star.phase);
      ctx.fillStyle = `rgba(190, 240, 228, ${0.1 + 0.14 * twinkle})`;
      ctx.beginPath();
      ctx.arc(star.x * cssW, star.y * cssH, star.size, 0, TAU);
      ctx.fill();
    }

    for (const [a, b] of edges) {
      const p1 = projectedIndex[a];
      const p2 = projectedIndex[b];
      if (!p1 || !p2) continue;
      const linked = state.selected === a || state.selected === b || state.hover === a || state.hover === b;
      const averageDepth = (p1.depth + p2.depth) / 2;
      ctx.strokeStyle = linked
        ? 'rgba(182, 244, 227, .62)'
        : `rgba(142, 224, 199, ${(0.05 + averageDepth * 0.25).toFixed(3)})`;
      ctx.lineWidth = linked ? 1.25 : 0.9;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    const pulse = reduceMotion ? 0 : Math.sin(now * 0.004) * 1.3;
    const drawOrder = projected.slice().sort((a, b) => b.z2 - a.z2);
    for (const point of drawOrder) {
      const node = nodes[point.i];
      const active = state.selected === point.i || state.hover === point.i;
      ctx.save();
      ctx.globalAlpha = 0.26 + 0.74 * point.depth;
      ctx.shadowColor = hexA(node.color, 0.85);
      ctx.shadowBlur = active ? 16 : 6 + point.depth * 8;
      ctx.fillStyle = active ? '#f4fffb' : node.color;
      ctx.beginPath();
      ctx.arc(point.x, point.y, point.r, 0, TAU);
      ctx.fill();
      ctx.restore();
      if (state.selected === point.i) {
        ctx.strokeStyle = hexA(node.color, 0.78);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(point.x, point.y, point.r + 5 + pulse, 0, TAU);
        ctx.stroke();
      } else if (state.hover === point.i) {
        ctx.strokeStyle = hexA(node.color, 0.6);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(point.x, point.y, point.r + 4, 0, TAU);
        ctx.stroke();
      }
    }
    for (const point of projected) {
      if (point.i === state.selected || point.i === state.hover) drawLabel(point, nodes[point.i]);
    }
  }

  function localPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function hitTest(x, y) {
    const ranked = projected.slice().sort((a, b) => a.z2 - b.z2);
    for (const point of ranked) {
      if (Math.hypot(point.x - x, point.y - y) <= Math.max(13, point.r + 9)) return point.i;
    }
    return -1;
  }

  function showMemory(index) {
    const node = nodes[index];
    if (!node || !card) return;
    state.selected = index;
    if (kindEl) {
      kindEl.textContent = `${node.kind} · ${SEA_KIND_EN[node.kind] || ''}`;
      kindEl.style.color = node.color;
    }
    if (textEl) textEl.textContent = node.text;
    if (tagsEl) {
      tagsEl.replaceChildren();
      for (const tag of node.tags) {
        const chip = document.createElement('span');
        chip.textContent = tag;
        tagsEl.appendChild(chip);
      }
    }
    card.style.borderColor = hexA(node.color, 0.42);
    card.hidden = false;
    if (reduceMotion) draw(performance.now());
  }

  function hideMemory() {
    state.selected = -1;
    if (card) card.hidden = true;
    if (reduceMotion) draw(performance.now());
  }

  function resetView() {
    state.yaw = 0.55;
    state.pitch = -0.18;
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
    hideMemory();
  }

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointerdown', (event) => {
    const point = localPoint(event);
    const isMouse = event.pointerType === 'mouse';
    drag = {
      id: event.pointerId,
      mode: isMouse && event.button === 0 ? 'pan' : 'rotate',
      allowClick: !isMouse || event.button === 0,
      startX: point.x,
      startY: point.y,
      lastX: point.x,
      lastY: point.y,
      moved: false,
    };
    try { canvas.setPointerCapture(event.pointerId); } catch { /* ignore */ }
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = localPoint(event);
    if (drag && drag.id === event.pointerId) {
      const dx = point.x - drag.lastX;
      const dy = point.y - drag.lastY;
      if (Math.hypot(point.x - drag.startX, point.y - drag.startY) > 4) drag.moved = true;
      if (drag.mode === 'pan') {
        state.panX += dx;
        state.panY += dy;
      } else {
        state.yaw += dx * 0.008;
        state.pitch = clamp(state.pitch + dy * 0.006, -1.15, 1.15);
      }
      drag.lastX = point.x;
      drag.lastY = point.y;
      if (reduceMotion) draw(performance.now());
      return;
    }
    const hit = hitTest(point.x, point.y);
    if (hit !== state.hover) {
      state.hover = hit;
      canvas.style.cursor = hit >= 0 ? 'pointer' : 'grab';
      if (reduceMotion) draw(performance.now());
    }
  });
  const finishDrag = (event, cancelled) => {
    if (!drag || drag.id !== event.pointerId) return;
    const current = drag;
    drag = null;
    try { canvas.releasePointerCapture(event.pointerId); } catch { /* ignore */ }
    if (!cancelled && !current.moved && current.allowClick) {
      const point = localPoint(event);
      const hit = hitTest(point.x, point.y);
      if (hit >= 0) showMemory(hit);
      else hideMemory();
    }
    if (reduceMotion) draw(performance.now());
  };
  canvas.addEventListener('pointerup', (event) => finishDrag(event, false));
  canvas.addEventListener('pointercancel', (event) => finishDrag(event, true));
  canvas.addEventListener('pointerleave', () => {
    if (drag) return;
    if (state.hover !== -1) {
      state.hover = -1;
      canvas.style.cursor = 'grab';
      if (reduceMotion) draw(performance.now());
    }
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    state.zoom = clamp(state.zoom * Math.exp(-event.deltaY * 0.0012), 0.7, 1.75);
    if (reduceMotion) draw(performance.now());
  }, { passive: false });

  closeButton?.addEventListener('click', hideMemory);
  tidyButton?.addEventListener('click', resetView);
  sampleButton?.addEventListener('click', () => {
    if (!projected.length) draw(performance.now());
    const ranked = projected.slice().sort((a, b) => a.z2 - b.z2);
    const pick = ranked.find((point) => point.i !== state.selected) || ranked[0];
    if (pick) showMemory(pick.i);
  });

  function startLoop() {
    if (raf || reduceMotion || !visible || document.hidden) return;
    let last = performance.now();
    const tick = (now) => {
      raf = 0;
      if (!visible || document.hidden || reduceMotion) return;
      const delta = Math.min(50, now - last);
      last = now;
      if (!drag) state.yaw += delta * 0.000055;
      draw(now);
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
  }

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      visible = Boolean(entries[0]?.isIntersecting);
      if (visible) startLoop();
    }, { threshold: 0.04 });
    observer.observe(canvas);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) startLoop();
  });
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(() => {
      resize();
      draw(performance.now());
    });
    observer.observe(canvas);
  } else {
    window.addEventListener('resize', () => {
      resize();
      draw(performance.now());
    });
  }

  resize();
  draw(performance.now());
  startLoop();
}

initMemorySea();
