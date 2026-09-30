const DashboardView = {
  dashboardResizeHandler: null,
  trendHoverIndex: null,
  trendHoverSeriesIndex: null,
  trendHoverY: null,
  trendInteractionCanvas: null,
  trendPointerMoveHandler: null,
  trendPointerLeaveHandler: null,
  submissionRankingView: 'top',
  allRankingKeydownHandler: null,

  renderAction() {
    return '';
  },

  getMetrics() {
    return [
      { title: '好丽友门店数', value: '5,820', change: '较上月 +1.5%', direction: 'up', icon: 'fa-solid fa-shop', tone: 'blue', target: '#ingestion', series: [46, 51, 49, 55, 52, 58, 56, 61, 59, 65, 62, 70] },
      { title: '已收门店数', value: '4,830', change: '较上月 +3.2%', direction: 'up', icon: 'fa-solid fa-inbox', tone: 'blue', target: '#ingestion', series: [45, 49, 48, 53, 51, 56, 54, 59, 57, 62, 60, 66] },
      { title: '未匹配门店数', value: '150', change: '较上月 -12.8%', direction: 'improved-down', icon: 'fa-solid fa-link-slash', tone: 'orange', target: '#qa', series: [72, 69, 71, 65, 67, 61, 63, 57, 59, 53, 55, 48] },
      { title: '异常门店数', value: '310', change: '较上月 -8.6%', direction: 'improved-down', icon: 'fa-solid fa-triangle-exclamation', tone: 'red', target: '#qa', series: [70, 67, 69, 64, 66, 60, 62, 56, 58, 53, 55, 49] },
      { title: '覆盖门店数', value: '5,600', change: '较上月 +2.4%', direction: 'up', icon: 'fa-solid fa-store', tone: 'blue', target: '#ledger', series: [47, 50, 49, 53, 52, 56, 55, 59, 58, 62, 61, 65] }
    ];
  },

  getRegionRows() {
    return [
      { rank: 1, name: '华东T', received: 1120, matched: 1086, rate: 97.0, change: 2.1 },
      { rank: 2, name: '华南T', received: 980, matched: 950, rate: 96.9, change: 1.8 },
      { rank: 3, name: '华北T', received: 850, matched: 802, rate: 94.4, change: 1.2 },
      { rank: 4, name: '东北T', received: 720, matched: 670, rate: 93.1, change: 0.6 },
      { rank: 5, name: '华中T', received: 640, matched: 586, rate: 91.6, change: -0.4 },
      { rank: 6, name: '西北区域', received: 520, matched: 437, rate: 84.0, change: -1.1 },
      { rank: 7, name: '全国渠道区域', received: 480, matched: 380, rate: 79.2, change: 0.3 }
    ];
  },

  getSubmissionRegionRows() {
    return [
      { rank: 1, name: '上海', expected: 820, submitted: 798, rate: 97.3, change: 2.4 },
      { rank: 2, name: '北京', expected: 760, submitted: 735, rate: 96.7, change: 1.9 },
      { rank: 3, name: '杭州', expected: 710, submitted: 680, rate: 95.8, change: 1.3 },
      { rank: 4, name: '沈阳', expected: 650, submitted: 614, rate: 94.5, change: 0.8 },
      { rank: 5, name: '天津', expected: 590, submitted: 548, rate: 92.9, change: 0.5 },
      { rank: 6, name: '广州', expected: 520, submitted: 476, rate: 91.5, change: -0.2 },
      { rank: 7, name: '南京', expected: 470, submitted: 424, rate: 90.2, change: 0.7 },
      { rank: 8, name: '武汉', expected: 430, submitted: 383, rate: 89.1, change: -0.4 },
      { rank: 9, name: '成都', expected: 410, submitted: 358, rate: 87.3, change: 0.3 },
      { rank: 10, name: '苏州', expected: 390, submitted: 335, rate: 85.9, change: -0.8 },
      { rank: 11, name: '济南', expected: 360, submitted: 302, rate: 83.9, change: -0.5 },
      { rank: 12, name: '青岛', expected: 340, submitted: 277, rate: 81.5, change: 0.2 },
      { rank: 13, name: '西安', expected: 310, submitted: 244, rate: 78.7, change: -1.1 },
      { rank: 14, name: '长沙', expected: 290, submitted: 221, rate: 76.2, change: -0.6 }
    ];
  },

  getVisibleSubmissionRegionRows() {
    const rows = this.getSubmissionRegionRows();
    return this.submissionRankingView === 'bottom' ? rows.slice(-7) : rows.slice(0, 7);
  },

  renderMetricCard(metric, index) {
    const risk = metric.direction === 'risk';
    const improvedDown = metric.direction === 'improved-down';
    return `
      <button type="button" class="dashboard-metric-card" data-dashboard-target="${metric.target}" aria-label="查看${metric.title}明细">
        <div class="dashboard-metric-heading">
          <span class="dashboard-metric-icon dashboard-tone-${metric.tone}"><i class="${metric.icon}"></i></span>
          <span>${metric.title}</span>
        </div>
        <strong>${metric.value}</strong>
        <div class="dashboard-metric-change ${risk ? 'is-risk' : 'is-positive'}">
          <span>较上月</span>
          <i class="fa-solid fa-arrow-${improvedDown ? 'down' : 'up'}"></i>
          <span>${metric.change.replace('较上月 ', '')}</span>
        </div>
        <canvas class="dashboard-sparkline" data-sparkline-index="${index}" aria-hidden="true"></canvas>
      </button>
    `;
  },

  renderRegionTable() {
    return `
      <div class="dashboard-panel dashboard-region-panel">
        <div class="dashboard-panel-head">
          <div>
            <h2>区域Team门店匹配率排名（本月）</h2>
          </div>
        </div>
        <div class="dashboard-table-scroll">
          <table class="dashboard-data-table dashboard-region-table">
            <thead><tr><th>排名</th><th>营业Team</th><th>应收门店数</th><th>已匹配门店数</th><th>门店匹配率</th><th>较上月</th></tr></thead>
            <tbody>
              ${this.getRegionRows().map((row) => `
                <tr class="dashboard-region-row" data-dashboard-target="#qa" tabindex="0">
                  <td><span class="dashboard-rank rank-${row.rank}">${row.rank}</span></td>
                  <td class="dashboard-strong-cell">${row.name}</td>
                  <td>${row.received.toLocaleString('zh-CN')}</td>
                  <td>${row.matched.toLocaleString('zh-CN')}</td>
                  <td>
                    <div class="dashboard-rate-cell"><span class="dashboard-rate-track"><span style="width:${row.rate}%"></span></span><strong>${row.rate}%</strong></div>
                  </td>
                  <td><span class="dashboard-delta ${row.change < 0 ? 'is-down' : ''}"><i class="fa-solid fa-arrow-${row.change < 0 ? 'down' : 'up'}"></i>${Math.abs(row.change)}pct</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  renderSubmissionRankingRows(rows = this.getVisibleSubmissionRegionRows()) {
    return rows.map((row) => `
      <tr class="dashboard-region-row">
        <td><span class="dashboard-rank rank-${row.rank}">${row.rank}</span></td>
        <td class="dashboard-strong-cell">${row.name}</td>
        <td>${row.expected.toLocaleString('zh-CN')}</td>
        <td>${row.submitted.toLocaleString('zh-CN')}</td>
        <td>
          <div class="dashboard-rate-cell"><span class="dashboard-rate-track"><span style="width:${row.rate}%"></span></span><strong>${row.rate}%</strong></div>
        </td>
        <td><span class="dashboard-delta ${row.change < 0 ? 'is-down' : ''}"><i class="fa-solid fa-arrow-${row.change < 0 ? 'down' : 'up'}"></i>${Math.abs(row.change)}pct</span></td>
      </tr>
    `).join('');
  },

  renderSubmissionRankingTable() {
    return `
      <div class="dashboard-panel dashboard-pending-panel dashboard-submission-panel">
        <div class="dashboard-panel-head">
          <div>
            <h2>各区域门店匹配率排名（本月）</h2>
          </div>
          <div class="dashboard-ranking-actions">
            <div class="dashboard-ranking-switch" role="tablist" aria-label="区域排名范围">
              <button type="button" role="tab" data-submission-ranking-view="top" aria-selected="${this.submissionRankingView === 'top'}" class="${this.submissionRankingView === 'top' ? 'active' : ''}">前7名</button>
              <button type="button" role="tab" data-submission-ranking-view="bottom" aria-selected="${this.submissionRankingView === 'bottom'}" class="${this.submissionRankingView === 'bottom' ? 'active' : ''}">后7名</button>
            </div>
            <button type="button" class="dashboard-text-action" data-all-region-ranking-open>查看所有区域 <i class="fa-solid fa-angle-right"></i></button>
          </div>
        </div>
        <div class="dashboard-table-scroll">
          <table class="dashboard-data-table dashboard-region-table dashboard-submission-table">
            <thead><tr><th>排名</th><th>区域</th><th>应收门店数</th><th>已匹配门店数</th><th>门店匹配率</th><th>较上月</th></tr></thead>
            <tbody>${this.renderSubmissionRankingRows()}</tbody>
          </table>
        </div>
      </div>
    `;
  },

  renderAllRegionRankingModal() {
    return `
      <div id="dashboard-all-region-modal" class="dashboard-ranking-modal" role="dialog" aria-modal="true" aria-labelledby="dashboard-all-region-title" hidden>
        <div class="dashboard-ranking-modal-backdrop" data-all-region-ranking-close></div>
        <div class="dashboard-ranking-modal-card">
          <div class="dashboard-ranking-modal-head">
            <div><h2 id="dashboard-all-region-title">所有区域门店匹配率排名</h2><p>本月数据，按门店匹配率从高到低排列</p></div>
            <button type="button" class="dashboard-ranking-modal-close" data-all-region-ranking-close aria-label="关闭所有区域排名"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="dashboard-ranking-modal-body">
            <table class="dashboard-data-table dashboard-region-table dashboard-ranking-modal-table">
              <thead><tr><th>排名</th><th>区域</th><th>应收门店数</th><th>已匹配门店数</th><th>门店匹配率</th><th>较上月</th></tr></thead>
              <tbody>${this.renderSubmissionRankingRows(this.getSubmissionRegionRows())}</tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  },

  render() {
    return `
      <section class="dashboard-cockpit animate-[fadeIn_0.4s_ease-out]" aria-label="POS数据管理驾驶舱">
        <div class="dashboard-kpi-grid">
          ${this.getMetrics().map((metric, index) => this.renderMetricCard(metric, index)).join('')}
        </div>

        <div class="dashboard-secondary-grid">
          ${this.renderRegionTable()}
          ${this.renderSubmissionRankingTable()}
        </div>

        <div class="dashboard-primary-grid">
          <div class="dashboard-panel dashboard-trend-panel">
            <div class="dashboard-panel-head">
              <div>
                <h2>近6个月门店处理趋势 <i class="fa-regular fa-circle-question" title="展示已收与匹配门店趋势"></i></h2>
                <p>展示门店收取与匹配处理趋势</p>
              </div>
            </div>
            <div class="dashboard-chart-legend">
              <span><i style="--legend-color:#165dff"></i>已收门店数</span>
              <span><i style="--legend-color:#21c7d9"></i>匹配门店数</span>
            </div>
            <div class="dashboard-chart-wrap"><canvas id="dashboard-trend-canvas" aria-label="近6个月门店处理趋势折线图"></canvas></div>
          </div>

          <div class="dashboard-panel dashboard-funnel-panel">
            <div class="dashboard-panel-head">
              <div><h2>处理流程漏斗（本月）</h2><p>展示各处理阶段数量与转化率</p></div>
            </div>
            <div class="dashboard-funnel-wrap"><canvas id="dashboard-funnel-canvas" aria-label="本月处理流程漏斗图"></canvas></div>
            <p class="dashboard-funnel-note"><i class="fa-solid fa-circle-info"></i> 漏斗转化率基于应收门店数计算</p>
          </div>
        </div>
        <p class="dashboard-footnote">注：较上月为环比变化，pct 为百分点；门店匹配率按已匹配门店数÷应收门店数计算。</p>
        ${this.renderAllRegionRankingModal()}
      </section>
    `;
  },

  prepareCanvas(canvas, height) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return null;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.height = `${height}px`;
    const context = canvas.getContext('2d');
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { context, width: rect.width, height };
  },

  drawSparklines() {
    const metrics = this.getMetrics();
    document.querySelectorAll('.dashboard-sparkline').forEach((canvas) => {
      const metric = metrics[Number(canvas.dataset.sparklineIndex)];
      const prepared = this.prepareCanvas(canvas, 34);
      if (!prepared || !metric) return;
      const { context, width, height } = prepared;
      const color = metric.tone === 'green' ? '#22b45d' : metric.tone === 'orange' ? '#f59e0b' : metric.tone === 'red' ? '#f97316' : '#165dff';
      const min = Math.min(...metric.series);
      const max = Math.max(...metric.series);
      context.clearRect(0, 0, width, height);
      context.beginPath();
      metric.series.forEach((value, index) => {
        const x = 2 + (index / (metric.series.length - 1)) * (width - 4);
        const y = height - 4 - ((value - min) / Math.max(1, max - min)) * (height - 10);
        if (index === 0) context.moveTo(x, y); else context.lineTo(x, y);
      });
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.stroke();
    });
  },

  drawTrendChart() {
    const canvas = document.getElementById('dashboard-trend-canvas');
    const panelHeight = document.querySelector('.dashboard-trend-panel')?.clientHeight || 390;
    const desiredCanvasHeight = Math.max(285, Math.min(650, panelHeight - 105));
    const prepared = this.prepareCanvas(canvas, desiredCanvasHeight);
    if (!prepared) return;
    const { context, width, height } = prepared;
    const padding = { left: 50, right: 22, top: 14, bottom: 34 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    const labels = ['2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04'];
    const series = [
      { label: '已收门店数', color: '#165dff', values: [4480, 4550, 4630, 4700, 4760, 4830], rawValues: [4480, 4550, 4630, 4700, 4760, 4830] },
      { label: '匹配门店数', color: '#21c7d9', values: [4142, 4220, 4310, 4390, 4460, 4531], rawValues: [4142, 4220, 4310, 4390, 4460, 4531] }
    ];
    context.clearRect(0, 0, width, height);
    context.font = '12px system-ui, -apple-system, sans-serif';
    context.fillStyle = '#86909c';
    context.textAlign = 'right';
    context.textBaseline = 'middle';
    for (let value = 0; value <= 6000; value += 1000) {
      const y = padding.top + chartHeight - (value / 6000) * chartHeight;
      context.beginPath();
      context.moveTo(padding.left, y);
      context.lineTo(width - padding.right, y);
      context.strokeStyle = '#e9eef5';
      context.lineWidth = 1;
      context.stroke();
      context.fillText(value.toLocaleString('zh-CN'), padding.left - 10, y);
    }
    context.textAlign = 'center';
    context.textBaseline = 'top';
    labels.forEach((label, index) => {
      const x = padding.left + (index / (labels.length - 1)) * chartWidth;
      context.fillText(label, x, height - 22);
    });
    series.forEach((item, seriesIndex) => {
      const isFocused = this.trendHoverIndex !== null && seriesIndex === this.trendHoverSeriesIndex;
      const isDimmed = this.trendHoverIndex !== null && this.trendHoverSeriesIndex !== null && !isFocused;
      context.save();
      context.globalAlpha = isDimmed ? 0.38 : 1;
      context.beginPath();
      context.setLineDash(item.dash || []);
      item.values.forEach((value, index) => {
        const x = padding.left + (index / (item.values.length - 1)) * chartWidth;
        const y = padding.top + chartHeight - (value / 6000) * chartHeight;
        if (index === 0) context.moveTo(x, y); else context.lineTo(x, y);
      });
      context.strokeStyle = item.color;
      context.lineWidth = isFocused ? 3.4 : 2.2;
      context.lineJoin = 'round';
      context.stroke();
      context.setLineDash([]);
      const lastX = width - padding.right;
      const lastY = padding.top + chartHeight - (item.values[item.values.length - 1] / 6000) * chartHeight;
      context.beginPath();
      context.arc(lastX, lastY, 3.4, 0, Math.PI * 2);
      context.fillStyle = item.color;
      context.fill();
      context.restore();
    });

    if (this.trendHoverIndex !== null) {
      const hoverIndex = Math.max(0, Math.min(labels.length - 1, this.trendHoverIndex));
      const pointX = padding.left + (hoverIndex / (labels.length - 1)) * chartWidth;
      context.save();
      context.beginPath();
      context.setLineDash([4, 4]);
      context.moveTo(pointX, padding.top);
      context.lineTo(pointX, padding.top + chartHeight);
      context.strokeStyle = '#98a2b3';
      context.lineWidth = 1;
      context.stroke();
      context.setLineDash([]);

      series.forEach((item) => {
        const pointY = padding.top + chartHeight - (item.values[hoverIndex] / 6000) * chartHeight;
        context.beginPath();
        context.arc(pointX, pointY, 5, 0, Math.PI * 2);
        context.fillStyle = '#fff';
        context.fill();
        context.lineWidth = 2.5;
        context.strokeStyle = item.color;
        context.stroke();
      });

      const tooltipWidth = 238;
      const tooltipHeight = 124;
      let tooltipX = pointX + 16;
      if (tooltipX + tooltipWidth > width - 8) tooltipX = pointX - tooltipWidth - 16;
      tooltipX = Math.max(8, tooltipX);
      const requestedY = (this.trendHoverY ?? height / 2) - tooltipHeight / 2;
      const tooltipY = Math.max(8, Math.min(height - tooltipHeight - 8, requestedY));
      context.shadowColor = 'rgba(15, 23, 42, 0.16)';
      context.shadowBlur = 18;
      context.shadowOffsetY = 5;
      context.fillStyle = 'rgba(255, 255, 255, 0.98)';
      context.beginPath();
      context.roundRect(tooltipX, tooltipY, tooltipWidth, tooltipHeight, 10);
      context.fill();
      context.shadowColor = 'transparent';
      context.strokeStyle = '#dfe5ee';
      context.lineWidth = 1;
      context.stroke();

      context.fillStyle = '#344054';
      context.font = '800 13px system-ui, -apple-system, sans-serif';
      context.textAlign = 'left';
      context.textBaseline = 'middle';
      context.fillText(labels[hoverIndex], tooltipX + 14, tooltipY + 19);
      series.forEach((item, index) => {
        const rowY = tooltipY + 47 + index * 25;
        context.beginPath();
        context.arc(tooltipX + 17, rowY, 4, 0, Math.PI * 2);
        context.fillStyle = item.color;
        context.fill();
        context.fillStyle = '#667085';
        context.font = '12px system-ui, -apple-system, sans-serif';
        context.textAlign = 'left';
        context.fillText(item.label, tooltipX + 29, rowY);
        context.fillStyle = '#1d2129';
        context.font = '800 12px system-ui, -apple-system, sans-serif';
        context.textAlign = 'right';
        context.fillText(item.rawValues[hoverIndex].toLocaleString('zh-CN'), tooltipX + tooltipWidth - 14, rowY);
      });
      context.restore();
    }
  },

  bindTrendChartInteraction() {
    const canvas = document.getElementById('dashboard-trend-canvas');
    if (!canvas) return;
    if (this.trendInteractionCanvas && this.trendPointerMoveHandler && this.trendPointerLeaveHandler) {
      this.trendInteractionCanvas.removeEventListener('pointermove', this.trendPointerMoveHandler);
      this.trendInteractionCanvas.removeEventListener('pointerleave', this.trendPointerLeaveHandler);
    }
    this.trendInteractionCanvas = canvas;
    this.trendPointerMoveHandler = (event) => {
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const padding = { left: 50, right: 22, top: 14, bottom: 34 };
      const chartWidth = rect.width - padding.left - padding.right;
      const chartHeight = rect.height - padding.top - padding.bottom;
      if (x < padding.left || x > rect.width - padding.right || y < padding.top || y > padding.top + chartHeight) {
        if (this.trendHoverIndex !== null) {
          this.trendHoverIndex = null;
          this.trendHoverSeriesIndex = null;
          this.trendHoverY = null;
          delete canvas.dataset.hoverMonth;
          this.drawTrendChart();
        }
        return;
      }
      const hoverIndex = Math.round(((x - padding.left) / chartWidth) * 5);
      const values = [
        [4480, 4550, 4630, 4700, 4760, 4830],
        [4142, 4220, 4310, 4390, 4460, 4531]
      ];
      const nearestSeries = values.reduce((nearest, item, index) => {
        const pointY = padding.top + chartHeight - (item[hoverIndex] / 6000) * chartHeight;
        const distance = Math.abs(pointY - y);
        return distance < nearest.distance ? { index, distance } : nearest;
      }, { index: 0, distance: Infinity }).index;
      this.trendHoverIndex = hoverIndex;
      this.trendHoverSeriesIndex = nearestSeries;
      this.trendHoverY = y;
      canvas.dataset.hoverMonth = String(hoverIndex);
      this.drawTrendChart();
    };
    this.trendPointerLeaveHandler = () => {
      this.trendHoverIndex = null;
      this.trendHoverSeriesIndex = null;
      this.trendHoverY = null;
      delete canvas.dataset.hoverMonth;
      this.drawTrendChart();
    };
    canvas.addEventListener('pointermove', this.trendPointerMoveHandler);
    canvas.addEventListener('pointerleave', this.trendPointerLeaveHandler);
  },

  drawFunnelChart() {
    const canvas = document.getElementById('dashboard-funnel-canvas');
    const panelHeight = document.querySelector('.dashboard-funnel-panel')?.clientHeight || 390;
    const desiredCanvasHeight = Math.max(300, Math.min(650, panelHeight - 78));
    const prepared = this.prepareCanvas(canvas, desiredCanvasHeight);
    if (!prepared) return;
    const { context, width, height } = prepared;
    const stages = [
      { label: '应收门店数', value: '5,820', rate: '100%', color: '#165dff', ratio: 1 },
      { label: '已收门店数', value: '4,830', rate: '83.0%', color: '#2f8cf8', ratio: 0.82 },
      { label: '门店匹配数', value: '4,680', rate: '80.4%', color: '#20bfc8', ratio: 0.65 },
      { label: '质量通过门店数', value: '4,370', rate: '75.1%', color: '#22b45d', ratio: 0.48 },
      { label: '入台账门店数', value: '4,091', rate: '70.3%', color: '#4ac11f', ratio: 0.28 }
    ];
    const visualWidth = Math.min(190, width * 0.38);
    const visualCenter = Math.max(visualWidth / 2 + 12, width * 0.23);
    const labelX = Math.max(visualCenter + visualWidth / 2 + 28, width * 0.52);
    const stageHeight = Math.max(52, Math.min(76, (height - 46) / stages.length));
    const gap = 4;
    const totalHeight = stages.length * stageHeight + (stages.length - 1) * gap;
    const top = Math.max(10, (height - totalHeight) / 2);
    context.clearRect(0, 0, width, height);
    stages.forEach((stage, index) => {
      const nextRatio = stages[index + 1]?.ratio ?? stage.ratio * 0.58;
      const y = top + index * (stageHeight + gap);
      const topHalf = (visualWidth * stage.ratio) / 2;
      const bottomHalf = (visualWidth * nextRatio) / 2;
      context.beginPath();
      context.moveTo(visualCenter - topHalf, y);
      context.lineTo(visualCenter + topHalf, y);
      context.lineTo(visualCenter + bottomHalf, y + stageHeight);
      context.lineTo(visualCenter - bottomHalf, y + stageHeight);
      context.closePath();
      context.fillStyle = stage.color;
      context.fill();
      context.fillStyle = '#4e5969';
      context.font = '13px system-ui, -apple-system, sans-serif';
      context.textAlign = 'left';
      context.textBaseline = 'middle';
      context.fillText(stage.label, labelX, y + stageHeight * 0.36);
      context.fillStyle = '#1d2129';
      context.font = '700 14px system-ui, -apple-system, sans-serif';
      context.fillText(stage.value, labelX, y + stageHeight * 0.72);
      context.fillStyle = '#86909c';
      context.font = '12px system-ui, -apple-system, sans-serif';
      context.textAlign = 'right';
      context.fillText(stage.rate, width - 10, y + 31);
    });
  },

  drawDashboardCharts() {
    this.drawSparklines();
    this.drawTrendChart();
    this.drawFunnelChart();
  },

  navigate(target) {
    if (!target) return;
    window.location.hash = target;
  },

  refreshSubmissionRankingTable() {
    const body = document.querySelector('.dashboard-submission-table tbody');
    if (body) body.innerHTML = this.renderSubmissionRankingRows();
    document.querySelectorAll('[data-submission-ranking-view]').forEach((button) => {
      const active = button.dataset.submissionRankingView === this.submissionRankingView;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    });
  },

  bindSubmissionRankingEvents() {
    document.querySelectorAll('[data-submission-ranking-view]').forEach((button) => {
      button.addEventListener('click', () => {
        this.submissionRankingView = button.dataset.submissionRankingView === 'bottom' ? 'bottom' : 'top';
        this.refreshSubmissionRankingTable();
      });
    });

    const modal = document.getElementById('dashboard-all-region-modal');
    const closeButton = modal?.querySelector('.dashboard-ranking-modal-close');
    const closeModal = () => {
      if (!modal || modal.hidden) return;
      modal.hidden = true;
      document.body.classList.remove('dashboard-modal-open');
      document.querySelector('[data-all-region-ranking-open]')?.focus();
    };
    document.querySelector('[data-all-region-ranking-open]')?.addEventListener('click', () => {
      if (!modal) return;
      modal.hidden = false;
      document.body.classList.add('dashboard-modal-open');
      closeButton?.focus();
    });
    modal?.querySelectorAll('[data-all-region-ranking-close]').forEach((button) => button.addEventListener('click', closeModal));
    if (this.allRankingKeydownHandler) document.removeEventListener('keydown', this.allRankingKeydownHandler);
    this.allRankingKeydownHandler = (event) => {
      if (event.key === 'Escape' && modal && !modal.hidden) closeModal();
    };
    document.addEventListener('keydown', this.allRankingKeydownHandler);
  },

  mount() {
    document.querySelectorAll('[data-dashboard-target]').forEach((element) => {
      const activate = () => this.navigate(element.dataset.dashboardTarget);
      element.addEventListener('click', activate);
      if (element.matches('[tabindex="0"]')) {
        element.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            activate();
          }
        });
      }
    });

    this.bindSubmissionRankingEvents();

    window.requestAnimationFrame(() => this.drawDashboardCharts());
    this.bindTrendChartInteraction();
    if (this.dashboardResizeHandler) {
      window.removeEventListener('resize', this.dashboardResizeHandler);
    }
    this.dashboardResizeHandler = () => window.requestAnimationFrame(() => this.drawDashboardCharts());
    window.addEventListener('resize', this.dashboardResizeHandler);
  },

  bindEvents() {
    this.mount();
  }
};
