(function () {
  'use strict';

  const CAT_LABELS = {
    all: 'Tất cả dạng bài',
    qppl: 'Cấu trúc QPPL & Thực hiện PL',
    vppl_dauhieu: '4 Dấu hiệu VPPL',
    vppl_cauthanh: '4 Yếu tố cấu thành VPPL',
    qhpl: 'Cấu thành Quan hệ PL',
    thuake: 'Bài tập Chia Thừa Kế (BLDS 2015)',
    dethi: 'Tự luận & Thừa kế từ Đề thi thật',
    lythuyet: 'Lý thuyết trọng tâm (Bài 4)'
  };

  const Essay = {
    openAnswers: new Set(),
    searchTerm: '',

    render() {
      const container = document.getElementById('tab-essay');
      const App = window.PLDC_APP;
      const essays = App.data.essays || [];
      const activeCat = App.state.essayFilter || 'all';
      const normSearch = App.normalizeVi(this.searchTerm);

      const filtered = essays.filter(e => {
        if (activeCat !== 'all' && e.category !== activeCat) return false;
        if (normSearch) {
          const hay = App.normalizeVi(e.title + ' ' + e.prompt + ' ' + e.group + ' ' + e.modelAnswer);
          if (!hay.includes(normSearch)) return false;
        }
        return true;
      });

      const masteredSet = new Set(App.state.masteredEssays || []);
      const reviewSet = new Set(App.state.reviewEssays || []);

      container.innerHTML = `
        <div class="callout" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
          <div>
            <strong>✍️ Luyện Tự luận CĐR L2.1 &amp; Bài tập Chia Thừa Kế (68 bài)</strong>
            <div class="muted" style="font-size:13.5px">Bao gồm 16 Cặp tự luận kèm bảng thang điểm chi tiết, 19 bài Chia thừa kế BLDS 2015 và trọn bộ tự luận 10 đề thi thật HaUI.</div>
          </div>
          <button class="btn btn-secondary btn-sm" id="jumpFormulaBtn">📐 Xem Công thức 4 bước &amp; Mẫu chấm điểm</button>
        </div>

        <div class="filter-bar">
          ${Object.entries(CAT_LABELS).map(([k, label]) => {
            const cnt = k === 'all' ? essays.length : essays.filter(e => e.category === k).length;
            return `<button class="btn ${activeCat === k ? 'btn-primary' : 'btn-ghost'} btn-sm" data-ecat="${k}">${App.escapeHtml(label)} (${cnt})</button>`;
          }).join('')}
        </div>

        <div class="filter-bar">
          <input type="text" id="essayFilterInput" value="${App.escapeHtml(this.searchTerm)}" placeholder="Lọc theo tên nhân vật, điều luật, mã đề (vd: 644, 3326, H, A)..." style="flex:1;min-width:240px;padding:8px 12px;border-radius:8px;border:1px solid var(--border);background:var(--surface-2);color:var(--text)" />
          <span class="tag tag-primary">Hiển thị ${filtered.length} bài</span>
        </div>

        ${filtered.length ? filtered.map(e => {
          const isOpen = this.openAnswers.has(e.id);
          const isMastered = masteredSet.has(e.id);
          const isReview = reviewSet.has(e.id);
          const draft = (App.state.essayDrafts && App.state.essayDrafts[e.id]) || '';

          return `
            <article class="essay-card" id="ecard-${e.id}">
              <div class="question-meta">
                <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                  <span class="tag tag-primary">${App.escapeHtml(e.group)}</span>
                  <span class="tag">${App.escapeHtml(CAT_LABELS[e.category] || e.category)}</span>
                  ${e.points ? `<span class="tag tag-warning">${e.points} điểm</span>` : ''}
                  ${isMastered ? '<span class="tag tag-success">✅ Đã nắm vững</span>' : ''}
                  ${isReview ? '<span class="tag tag-danger">🔁 Cần xem lại</span>' : ''}
                </div>
                <span class="muted" style="font-size:12.5px">${App.escapeHtml(e.source)}</span>
              </div>
              <h3 style="margin:6px 0 8px;font-size:16.5px">${App.escapeHtml(e.title)}</h3>
              <div class="essay-prompt">${App.escapeHtml(e.prompt)}</div>

              <textarea class="essay-scratchpad" data-draft-id="${e.id}" placeholder="Ghi nháp dàn ý, các bước chia thừa kế hoặc trích dẫn Giả định / Quy định / Chế tài vào đây (tự lưu)...">${App.escapeHtml(draft)}</textarea>

              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
                <button class="btn ${isOpen ? 'btn-ghost' : 'btn-primary'} btn-sm" data-toggle-ans="${e.id}">
                  ${isOpen ? '🙈 Ẩn đáp án &amp; thang điểm' : '👁️ Xem đáp án &amp; Thang điểm chi tiết'}
                </button>
                <button class="btn ${isMastered ? 'btn-success' : 'btn-ghost'} btn-sm" data-mark-mastered="${e.id}">✅ Đã nắm vững</button>
                <button class="btn ${isReview ? 'btn-danger' : 'btn-ghost'} btn-sm" data-mark-review="${e.id}">🔁 Cần ôn lại</button>
              </div>

              ${isOpen ? `
                <div class="rubric-box">
                  ${e.rubric && e.rubric.length ? `
                    <strong style="display:block;margin-bottom:6px">📋 Thang điểm &amp; Ý chấm chính:</strong>
                    <table class="outline-table">
                      <thead>
                        <tr><th style="width:190px">Ý chấm</th><th>Nội dung yêu cầu</th>${e.rubric.some(r => r.score != null) ? '<th style="width:75px">Điểm</th>' : ''}</tr>
                      </thead>
                      <tbody>
                        ${e.rubric.map(r => `
                          <tr>
                            <td><strong>${App.escapeHtml(r.label)}</strong></td>
                            <td>${App.escapeHtml(r.detail)}</td>
                            ${e.rubric.some(x => x.score != null) ? `<td><strong>${r.score != null ? r.score + 'đ' : '—'}</strong></td>` : ''}
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  ` : ''}
                  <strong style="display:block;margin:10px 0 6px">✅ Bài giải / Đáp án chuẩn:</strong>
                  <div style="white-space:pre-line;line-height:1.65">${App.escapeHtml(e.modelAnswer)}</div>
                  ${e.tips ? `<div class="callout callout-warn" style="margin-top:10px;margin-bottom:0"><strong>💡 Mẹo &amp; Lưu ý:</strong> ${App.escapeHtml(e.tips)}</div>` : ''}
                </div>
              ` : ''}
            </article>
          `;
        }).join('') : '<div class="card">Không có bài tự luận nào khớp từ khóa lọc.</div>'}
      `;

      document.getElementById('jumpFormulaBtn').addEventListener('click', () => {
        App.state.activeChapterId = 'ch7';
        App.saveState();
        App.switchTab('outline');
      });

      container.querySelectorAll('[data-ecat]').forEach(btn => {
        btn.addEventListener('click', () => {
          App.state.essayFilter = btn.dataset.ecat;
          App.saveState();
          this.render();
        });
      });

      const searchEl = document.getElementById('essayFilterInput');
      searchEl.addEventListener('input', e => {
        this.searchTerm = e.target.value;
        this.render();
        const restored = document.getElementById('essayFilterInput');
        if (restored) {
          restored.focus();
          restored.setSelectionRange(restored.value.length, restored.value.length);
        }
      });

      container.querySelectorAll('[data-draft-id]').forEach(ta => {
        ta.addEventListener('input', e => {
          App.state.essayDrafts = App.state.essayDrafts || {};
          App.state.essayDrafts[ta.dataset.draftId] = e.target.value;
          App.saveState();
        });
      });

      container.querySelectorAll('[data-toggle-ans]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.toggleAns;
          if (this.openAnswers.has(id)) this.openAnswers.delete(id);
          else this.openAnswers.add(id);
          this.render();
        });
      });

      container.querySelectorAll('[data-mark-mastered]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.markMastered;
          const m = new Set(App.state.masteredEssays || []);
          const r = new Set(App.state.reviewEssays || []);
          if (m.has(id)) m.delete(id);
          else { m.add(id); r.delete(id); }
          App.state.masteredEssays = Array.from(m);
          App.state.reviewEssays = Array.from(r);
          App.saveState();
          this.render();
        });
      });

      container.querySelectorAll('[data-mark-review]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.markReview;
          const m = new Set(App.state.masteredEssays || []);
          const r = new Set(App.state.reviewEssays || []);
          if (r.has(id)) r.delete(id);
          else { r.add(id); m.delete(id); }
          App.state.masteredEssays = Array.from(m);
          App.state.reviewEssays = Array.from(r);
          App.saveState();
          this.render();
        });
      });
    }
  };

  window.PLDC_ESSAY = Essay;
})();
