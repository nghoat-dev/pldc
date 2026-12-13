(function () {
  'use strict';

  const LETTERS = ['a', 'b', 'c', 'd'];

  const Quiz = {
    examState: null,
    examTimer: null,
    flashState: { idx: 0, flipped: false, chapter: 'all', type: 'all' },
    reviewTab: 'wrong',

    getFilteredQuestions(filter) {
      const App = window.PLDC_APP;
      const qs = App.data.questions || [];
      return qs.filter(q => {
        if (filter.chapter !== 'all' && String(q.chapter) !== String(filter.chapter)) return false;
        if (filter.type !== 'all' && q.type !== filter.type) return false;
        if (filter.focusOnly && (q.frequency || 1) < 2) return false;
        if (filter.unattemptedOnly && App.state.answeredQuestions[q.id]) return false;
        return true;
      });
    },

    checkFillAnswer(q, rawInput) {
      const App = window.PLDC_APP;
      const userNorm = App.normalizeVi(rawInput);
      if (!userNorm) return false;
      const targetNorm = App.normalizeVi(q.answer);
      if (userNorm === targetNorm || targetNorm.includes(userNorm) && userNorm.length >= Math.max(4, Math.floor(targetNorm.length * 0.6))) {
        return true;
      }
      if (Array.isArray(q.accept) && q.accept.length) {
        return q.accept.some(kw => userNorm.includes(App.normalizeVi(kw)));
      }
      return false;
    },

    renderQuestionCard(q, idx, opts = {}) {
      const App = window.PLDC_APP;
      const saved = opts.savedOverride !== undefined ? opts.savedOverride : App.state.answeredQuestions[q.id];
      const bookmarked = new Set(App.state.bookmarkedIds || []).has(q.id);
      const typeMap = { mcq: 'Trắc nghiệm', tf: 'Đúng / Sai', fill: 'Điền từ' };

      let bodyHtml = '';
      if (q.type === 'mcq') {
        bodyHtml = `<div class="options-list">
          ${q.options.map((opt, i) => {
            let cls = 'option-btn';
            if (saved) {
              if (i === q.answer) cls += ' correct';
              else if (saved.userAnswer === i && i !== q.answer) cls += ' wrong';
            }
            return `
              <button class="${cls}" data-ans-q="${q.id}" data-ans-val="${i}">
                <strong>${LETTERS[i].toUpperCase()}.</strong>
                <span>${App.escapeHtml(opt)}</span>
              </button>
            `;
          }).join('')}
        </div>`;
      } else if (q.type === 'tf') {
        bodyHtml = `<div class="options-list" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">
          ${[true, false].map(val => {
            let cls = 'option-btn';
            if (saved) {
              if (val === q.answer) cls += ' correct';
              else if (saved.userAnswer === val && val !== q.answer) cls += ' wrong';
            }
            return `
              <button class="${cls}" data-ans-q="${q.id}" data-ans-val="${val}">
                <strong>${val ? '✓ ĐÚNG' : '✕ SAI'}</strong>
              </button>
            `;
          }).join('')}
        </div>`;
      } else {
        const val = saved ? (saved.userAnswer || '') : '';
        bodyHtml = `
          <div class="fill-input-row">
            <input type="text" id="fill-input-${q.id}" value="${App.escapeHtml(val)}" placeholder="Nhập từ/cụm từ cần điền (hoặc gõ từ khóa chính)..." />
            <button class="btn btn-primary btn-sm" data-fill-check="${q.id}">Kiểm tra</button>
            <button class="btn btn-ghost btn-sm" data-fill-reveal="${q.id}">Xem đáp án</button>
          </div>
        `;
      }

      const showExplain = Boolean(saved);
      return `
        <div class="question-card" id="qcard-${q.id}">
          <div class="question-meta">
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
              <span class="tag tag-primary">Câu ${idx + 1}</span>
              <span class="tag">${typeMap[q.type]}</span>
              <span class="tag">${App.escapeHtml(App.chapterLabel(q.chapter))}</span>
              ${(q.frequency || 1) >= 2 ? `<span class="tag tag-warning">⭐ Hay thi (×${q.frequency})</span>` : ''}
            </div>
            <button class="btn btn-ghost btn-sm" data-bookmark-q="${q.id}" title="Đánh dấu câu cần nhớ">
              ${bookmarked ? '🔖 Đã lưu' : '🏷️ Đánh dấu'}
            </button>
          </div>
          <p class="question-text">${App.escapeHtml(q.question)}</p>
          ${bodyHtml}
          ${showExplain ? `
            <div class="explanation-box">
              <div>
                ${saved.correct
                  ? '<strong style="color:var(--success)">✓ Chính xác!</strong>'
                  : `<strong style="color:var(--danger)">✕ Chưa đúng.</strong> Đáp án chuẩn: <strong>${App.escapeHtml(
                      q.type === 'mcq' ? `${LETTERS[q.answer].toUpperCase()}. ${q.options[q.answer]}` :
                      q.type === 'tf' ? (q.answer ? 'ĐÚNG' : 'SAI') : q.answer
                    )}</strong>`}
              </div>
              ${q.explanation ? `<div style="margin-top:4px">${App.escapeHtml(q.explanation)}</div>` : ''}
              ${q.note ? `<div style="margin-top:4px;color:var(--warning);font-size:13px">⚠️ <strong>Lưu ý hiệu đính tài liệu gốc:</strong> ${App.escapeHtml(q.note)}</div>` : ''}
              ${q.sources && q.sources.length ? `<div class="muted" style="margin-top:4px;font-size:12.5px">Nguồn: ${App.escapeHtml(q.sources.join(' • '))}</div>` : ''}
            </div>
          ` : ''}
        </div>
      `;
    },

    bindCardEvents(container, rerenderFn) {
      const App = window.PLDC_APP;
      const qMap = new Map((App.data.questions || []).map(q => [q.id, q]));

      container.querySelectorAll('[data-ans-q]').forEach(btn => {
        btn.addEventListener('click', () => {
          const q = qMap.get(btn.dataset.ansQ);
          if (!q) return;
          const val = q.type === 'mcq' ? Number(btn.dataset.ansVal) : btn.dataset.ansVal === 'true';
          App.recordAnswer(q.id, val === q.answer, val);
          rerenderFn();
        });
      });

      container.querySelectorAll('[data-fill-check]').forEach(btn => {
        btn.addEventListener('click', () => {
          const q = qMap.get(btn.dataset.fillCheck);
          const inp = document.getElementById(`fill-input-${q.id}`);
          if (!q || !inp) return;
          const ok = this.checkFillAnswer(q, inp.value);
          App.recordAnswer(q.id, ok, inp.value);
          rerenderFn();
        });
      });

      container.querySelectorAll('[data-fill-reveal]').forEach(btn => {
        btn.addEventListener('click', () => {
          const q = qMap.get(btn.dataset.fillReveal);
          if (!q) return;
          App.recordAnswer(q.id, true, q.answer);
          rerenderFn();
        });
      });

      container.querySelectorAll('[data-bookmark-q]').forEach(btn => {
        btn.addEventListener('click', () => {
          App.toggleBookmark(btn.dataset.bookmarkQ);
          rerenderFn();
        });
      });
    },

    renderPractice(bodyEl) {
      const App = window.PLDC_APP;
      const f = App.state.quizFilter || { chapter: 'all', type: 'all', focusOnly: false, unattemptedOnly: false };
      const list = this.getFilteredQuestions(f);

      bodyEl.innerHTML = `
        <div class="filter-bar">
          <label>Chương:
            <select id="qfChapter">
              <option value="all" ${f.chapter === 'all' ? 'selected' : ''}>Tất cả (6 chương)</option>
              ${[1, 2, 3, 4, 5, 6].map(c => `<option value="${c}" ${String(f.chapter) === String(c) ? 'selected' : ''}>${App.escapeHtml(App.chapterLabel(c))}</option>`).join('')}
            </select>
          </label>
          <label>Dạng:
            <select id="qfType">
              <option value="all" ${f.type === 'all' ? 'selected' : ''}>Tất cả dạng</option>
              <option value="mcq" ${f.type === 'mcq' ? 'selected' : ''}>Trắc nghiệm 4 lựa chọn</option>
              <option value="tf" ${f.type === 'tf' ? 'selected' : ''}>Đúng / Sai</option>
              <option value="fill" ${f.type === 'fill' ? 'selected' : ''}>Điền từ</option>
            </select>
          </label>
          <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer">
            <input type="checkbox" id="qfFocus" ${f.focusOnly ? 'checked' : ''} /> ⭐ Chỉ câu trọng tâm hay thi
          </label>
          <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer">
            <input type="checkbox" id="qfUnattempted" ${f.unattemptedOnly ? 'checked' : ''} /> Chưa làm
          </label>
          <span class="tag tag-primary" style="margin-left:auto">Hiển thị ${list.length} câu</span>
        </div>
        ${list.length ? list.map((q, idx) => this.renderQuestionCard(q, idx)).join('') : '<div class="card">Không có câu hỏi nào khớp bộ lọc hiện tại.</div>'}
      `;

      const updateFilter = () => {
        App.state.quizFilter = {
          chapter: document.getElementById('qfChapter').value,
          type: document.getElementById('qfType').value,
          focusOnly: document.getElementById('qfFocus').checked,
          unattemptedOnly: document.getElementById('qfUnattempted').checked
        };
        App.saveState();
        this.renderPractice(bodyEl);
      };
      ['qfChapter', 'qfType', 'qfFocus', 'qfUnattempted'].forEach(id => {
        document.getElementById(id).addEventListener('change', updateFilter);
      });

      this.bindCardEvents(bodyEl, () => this.renderPractice(bodyEl));
    },

    startExam(count, minutes, chapter, includeFill) {
      const App = window.PLDC_APP;
      let pool = (App.data.questions || []).filter(q => {
        if (chapter !== 'all' && String(q.chapter) !== String(chapter)) return false;
        if (!includeFill && q.type === 'fill') return false;
        return true;
      });
      // Shuffle (Fisher-Yates)
      pool = pool.slice();
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const selected = pool.slice(0, Math.min(count, pool.length));
      this.examState = {
        questions: selected,
        answers: {},
        currentIdx: 0,
        submitted: false,
        totalSeconds: minutes * 60,
        remainingSeconds: minutes * 60
      };
      clearInterval(this.examTimer);
      this.examTimer = setInterval(() => {
        if (!this.examState || this.examState.submitted) {
          clearInterval(this.examTimer);
          return;
        }
        this.examState.remainingSeconds -= 1;
        const timerBadge = document.getElementById('examCountdown');
        if (timerBadge) timerBadge.textContent = this.formatTime(this.examState.remainingSeconds);
        if (this.examState.remainingSeconds <= 0) {
          this.submitExam();
        }
      }, 1000);
      this.render();
    },

    formatTime(sec) {
      const s = Math.max(0, sec);
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    },

    submitExam() {
      if (!this.examState || this.examState.submitted) return;
      clearInterval(this.examTimer);
      const App = window.PLDC_APP;
      this.examState.submitted = true;
      let correct = 0;
      this.examState.questions.forEach(q => {
        const u = this.examState.answers[q.id];
        let isOk = false;
        if (u !== undefined) {
          isOk = q.type === 'fill' ? this.checkFillAnswer(q, u) : u === q.answer;
        }
        if (isOk) correct += 1;
        if (u !== undefined) App.recordAnswer(q.id, isOk, u);
      });
      const total = this.examState.questions.length || 1;
      const score10 = Math.round((correct / total) * 100) / 10;
      App.state.examHistory.push({
        date: new Date().toLocaleString('vi-VN'),
        total,
        correct,
        score10,
        durationSec: this.examState.totalSeconds - this.examState.remainingSeconds
      });
      App.saveState();
      this.render();
    },

    renderExam(bodyEl) {
      const App = window.PLDC_APP;
      if (!this.examState) {
        bodyEl.innerHTML = `
          <div class="card" style="max-width:680px;margin:0 auto">
            <h3 class="card-title">⏱️ Thiết lập bài Thi thử bấm giờ</h3>
            <p class="muted">Hệ thống bốc ngẫu nhiên câu hỏi từ ngân hàng 230 câu chuẩn HaUI, tính điểm thang 10 và tự động lưu các câu sai vào mục ôn tập.</p>
            <div style="display:grid;gap:12px;margin:14px 0">
              <label>Số lượng câu hỏi:
                <select id="exCount" style="margin-left:8px;padding:6px 10px">
                  <option value="15">15 câu (Ôn nhanh)</option>
                  <option value="30" selected>30 câu (Chuẩn đề thi)</option>
                  <option value="40">40 câu (Tổng lực)</option>
                </select>
              </label>
              <label>Thời gian làm bài:
                <select id="exMinutes" style="margin-left:8px;padding:6px 10px">
                  <option value="15">15 phút</option>
                  <option value="30" selected>30 phút</option>
                  <option value="45">45 phút</option>
                </select>
              </label>
              <label>Phạm vi chương:
                <select id="exChapter" style="margin-left:8px;padding:6px 10px">
                  <option value="all">Tất cả 6 chương</option>
                  ${[1, 2, 3, 4, 5, 6].map(c => `<option value="${c}">${App.escapeHtml(App.chapterLabel(c))}</option>`).join('')}
                </select>
              </label>
              <label style="display:inline-flex;align-items:center;gap:6px">
                <input type="checkbox" id="exIncludeFill" /> Bao gồm câu Điền từ (mặc định chỉ Đúng/Sai &amp; Trắc nghiệm)
              </label>
            </div>
            <button class="btn btn-primary" id="startExamBtn">🚀 Bắt đầu làm bài thi</button>
          </div>
        `;
        document.getElementById('startExamBtn').addEventListener('click', () => {
          this.startExam(
            Number(document.getElementById('exCount').value),
            Number(document.getElementById('exMinutes').value),
            document.getElementById('exChapter').value,
            document.getElementById('exIncludeFill').checked
          );
        });
        return;
      }

      const st = this.examState;
      const q = st.questions[st.currentIdx];
      const uAns = st.answers[q.id];

      let resultBanner = '';
      if (st.submitted) {
        const okCount = st.questions.filter(item => {
          const ua = st.answers[item.id];
          if (ua === undefined) return false;
          return item.type === 'fill' ? this.checkFillAnswer(item, ua) : ua === item.answer;
        }).length;
        const s10 = Math.round((okCount / st.questions.length) * 100) / 10;
        resultBanner = `
          <div class="callout" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
            <div>
              <strong>🎯 Kết quả thi thử: ${s10}/10 điểm</strong> — Đúng <strong>${okCount}/${st.questions.length}</strong> câu.
              <div class="muted" style="font-size:13px">Các câu sai đã được tự động lưu vào tab “Câu sai &amp; Đã lưu”.</div>
            </div>
            <button class="btn btn-primary btn-sm" id="newExamBtn">🔁 Làm đề thi mới</button>
          </div>
        `;
      }

      let qBody = '';
      if (q.type === 'mcq') {
        qBody = `<div class="options-list">
          ${q.options.map((opt, i) => {
            let cls = 'option-btn';
            if (!st.submitted && uAns === i) cls += ' selected';
            if (st.submitted) {
              if (i === q.answer) cls += ' correct';
              else if (uAns === i && i !== q.answer) cls += ' wrong';
            }
            return `<button class="${cls}" ${st.submitted ? 'disabled' : ''} data-exam-opt="${i}"><strong>${LETTERS[i].toUpperCase()}.</strong><span>${App.escapeHtml(opt)}</span></button>`;
          }).join('')}
        </div>`;
      } else if (q.type === 'tf') {
        qBody = `<div class="options-list" style="grid-template-columns:1fr 1fr">
          ${[true, false].map(val => {
            let cls = 'option-btn';
            if (!st.submitted && uAns === val) cls += ' selected';
            if (st.submitted) {
              if (val === q.answer) cls += ' correct';
              else if (uAns === val && val !== q.answer) cls += ' wrong';
            }
            return `<button class="${cls}" ${st.submitted ? 'disabled' : ''} data-exam-tf="${val}"><strong>${val ? '✓ ĐÚNG' : '✕ SAI'}</strong></button>`;
          }).join('')}
        </div>`;
      } else {
        qBody = `<div class="fill-input-row">
          <input type="text" id="examFillInput" ${st.submitted ? 'disabled' : ''} value="${App.escapeHtml(uAns || '')}" placeholder="Nhập câu trả lời..." />
        </div>`;
      }

      bodyEl.innerHTML = `
        ${resultBanner}
        <div class="exam-layout">
          <div class="question-card">
            <div class="question-meta">
              <span class="tag tag-primary">Câu ${st.currentIdx + 1} / ${st.questions.length}</span>
              <span class="tag">${App.escapeHtml(App.chapterLabel(q.chapter))}</span>
            </div>
            <p class="question-text">${App.escapeHtml(q.question)}</p>
            ${qBody}
            ${st.submitted ? `
              <div class="explanation-box">
                <div><strong>Đáp án chuẩn:</strong> ${App.escapeHtml(
                  q.type === 'mcq' ? `${LETTERS[q.answer].toUpperCase()}. ${q.options[q.answer]}` :
                  q.type === 'tf' ? (q.answer ? 'ĐÚNG' : 'SAI') : q.answer
                )}</div>
                ${q.explanation ? `<div style="margin-top:4px">${App.escapeHtml(q.explanation)}</div>` : ''}
              </div>
            ` : ''}
            <div style="display:flex;justify-content:space-between;margin-top:16px">
              <button class="btn btn-ghost btn-sm" id="examPrevBtn" ${st.currentIdx === 0 ? 'disabled' : ''}>◀ Câu trước</button>
              <button class="btn btn-ghost btn-sm" id="examNextBtn" ${st.currentIdx === st.questions.length - 1 ? 'disabled' : ''}>Câu sau ▶</button>
            </div>
          </div>

          <aside class="card exam-palette">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong>⏱️ Thời gian</strong>
              <span class="tag tag-warning" id="examCountdown">${this.formatTime(st.remainingSeconds)}</span>
            </div>
            <div class="palette-grid">
              ${st.questions.map((item, idx) => {
                let cls = 'palette-btn';
                if (idx === st.currentIdx) cls += ' current';
                const ua = st.answers[item.id];
                if (!st.submitted && ua !== undefined && ua !== '') cls += ' answered';
                if (st.submitted) {
                  const ok = ua !== undefined && (item.type === 'fill' ? this.checkFillAnswer(item, ua) : ua === item.answer);
                  cls += ok ? ' right' : ' wrong';
                }
                return `<button class="${cls}" data-palette-idx="${idx}">${idx + 1}</button>`;
              }).join('')}
            </div>
            <div style="margin-top:14px;display:grid;gap:8px">
              ${!st.submitted
                ? '<button class="btn btn-primary" id="submitExamBtn">✅ Nộp bài &amp; Chấm điểm</button>'
                : '<button class="btn btn-ghost" id="exitExamBtn">⬅️ Quay lại chọn đề mới</button>'}
            </div>
          </aside>
        </div>
      `;

      if (document.getElementById('newExamBtn')) {
        document.getElementById('newExamBtn').addEventListener('click', () => { this.examState = null; this.render(); });
      }
      if (document.getElementById('exitExamBtn')) {
        document.getElementById('exitExamBtn').addEventListener('click', () => { this.examState = null; this.render(); });
      }
      if (document.getElementById('submitExamBtn')) {
        document.getElementById('submitExamBtn').addEventListener('click', () => this.submitExam());
      }
      document.getElementById('examPrevBtn').addEventListener('click', () => {
        if (st.currentIdx > 0) { st.currentIdx -= 1; this.renderExam(bodyEl); }
      });
      document.getElementById('examNextBtn').addEventListener('click', () => {
        if (st.currentIdx < st.questions.length - 1) { st.currentIdx += 1; this.renderExam(bodyEl); }
      });
      bodyEl.querySelectorAll('[data-palette-idx]').forEach(btn => {
        btn.addEventListener('click', () => {
          st.currentIdx = Number(btn.dataset.paletteIdx);
          this.renderExam(bodyEl);
        });
      });
      bodyEl.querySelectorAll('[data-exam-opt]').forEach(btn => {
        btn.addEventListener('click', () => {
          st.answers[q.id] = Number(btn.dataset.examOpt);
          this.renderExam(bodyEl);
        });
      });
      bodyEl.querySelectorAll('[data-exam-tf]').forEach(btn => {
        btn.addEventListener('click', () => {
          st.answers[q.id] = btn.dataset.examTf === 'true';
          this.renderExam(bodyEl);
        });
      });
      const fillInp = document.getElementById('examFillInput');
      if (fillInp) {
        fillInp.addEventListener('input', e => { st.answers[q.id] = e.target.value; });
      }
    },

    renderReview(bodyEl) {
      const App = window.PLDC_APP;
      const qMap = new Map((App.data.questions || []).map(q => [q.id, q]));
      const wrongQs = (App.state.wrongIds || []).map(id => qMap.get(id)).filter(Boolean);
      const bmQs = (App.state.bookmarkedIds || []).map(id => qMap.get(id)).filter(Boolean);
      const list = this.reviewTab === 'wrong' ? wrongQs : bmQs;

      bodyEl.innerHTML = `
        <div class="filter-bar">
          <button class="btn ${this.reviewTab === 'wrong' ? 'btn-primary' : 'btn-ghost'} btn-sm" id="revWrongTab">❌ Câu làm sai (${wrongQs.length})</button>
          <button class="btn ${this.reviewTab === 'bookmark' ? 'btn-primary' : 'btn-ghost'} btn-sm" id="revBmTab">🔖 Câu đã đánh dấu (${bmQs.length})</button>
        </div>
        ${list.length
          ? list.map((q, idx) => this.renderQuestionCard(q, idx, { savedOverride: null })).join('')
          : `<div class="card">Chưa có câu nào trong danh sách ${this.reviewTab === 'wrong' ? 'câu làm sai' : 'đã đánh dấu'}.</div>`}
      `;
      document.getElementById('revWrongTab').addEventListener('click', () => { this.reviewTab = 'wrong'; this.renderReview(bodyEl); });
      document.getElementById('revBmTab').addEventListener('click', () => { this.reviewTab = 'bookmark'; this.renderReview(bodyEl); });
      this.bindCardEvents(bodyEl, () => this.renderReview(bodyEl));
    },

    renderFlashcards(bodyEl) {
      const App = window.PLDC_APP;
      const list = this.getFilteredQuestions({
        chapter: this.flashState.chapter,
        type: this.flashState.type,
        focusOnly: false,
        unattemptedOnly: false
      });
      if (!list.length) {
        bodyEl.innerHTML = '<div class="card">Không có thẻ nào khớp bộ lọc.</div>';
        return;
      }
      if (this.flashState.idx >= list.length) this.flashState.idx = 0;
      const q = list[this.flashState.idx];
      const answerStr = q.type === 'mcq'
        ? `${LETTERS[q.answer].toUpperCase()}. ${q.options[q.answer]}`
        : q.type === 'tf'
          ? (q.answer ? '✓ ĐÚNG' : '✕ SAI')
          : q.answer;

      bodyEl.innerHTML = `
        <div class="filter-bar">
          <label>Chương:
            <select id="fcChapter">
              <option value="all">Tất cả</option>
              ${[1, 2, 3, 4, 5, 6].map(c => `<option value="${c}" ${String(this.flashState.chapter) === String(c) ? 'selected' : ''}>${App.escapeHtml(App.chapterLabel(c))}</option>`).join('')}
            </select>
          </label>
          <label>Dạng:
            <select id="fcType">
              <option value="all" ${this.flashState.type === 'all' ? 'selected' : ''}>Tất cả</option>
              <option value="fill" ${this.flashState.type === 'fill' ? 'selected' : ''}>Điền từ / Khái niệm</option>
              <option value="tf" ${this.flashState.type === 'tf' ? 'selected' : ''}>Đúng / Sai</option>
              <option value="mcq" ${this.flashState.type === 'mcq' ? 'selected' : ''}>Trắc nghiệm</option>
            </select>
          </label>
          <span class="tag tag-primary" style="margin-left:auto">Thẻ ${this.flashState.idx + 1} / ${list.length}</span>
        </div>

        <div class="flashcard-wrap">
          <div class="flashcard" id="flashcardBox" title="Bấm hoặc nhấn phím Space để lật thẻ">
            <div class="flashcard-inner">
              <span class="tag ${this.flashState.flipped ? 'tag-success' : 'tag-primary'}" style="margin-bottom:14px">
                ${this.flashState.flipped ? 'ĐÁP ÁN & GIẢI THÍCH' : `CÂU HỎI • ${App.escapeHtml(App.chapterLabel(q.chapter))}`}
              </span>
              ${!this.flashState.flipped ? `
                <div style="font-size:18px;font-weight:700;white-space:pre-line">${App.escapeHtml(q.question)}</div>
                ${q.type === 'mcq' ? `<div class="muted" style="margin-top:12px;font-size:14px;text-align:left">${q.options.map((o, i) => `<div>${LETTERS[i]}. ${App.escapeHtml(o)}</div>`).join('')}</div>` : ''}
                <p class="muted" style="margin-top:18px;font-size:13px">👆 Bấm vào thẻ (hoặc phím Space) để xem đáp án</p>
              ` : `
                <div style="font-size:20px;font-weight:800;color:var(--success);margin-bottom:10px">${App.escapeHtml(answerStr)}</div>
                ${q.explanation ? `<div style="font-size:14.5px;max-width:560px">${App.escapeHtml(q.explanation)}</div>` : ''}
              `}
            </div>
          </div>

          <div style="display:flex;justify-content:center;gap:12px">
            <button class="btn btn-ghost" id="fcPrevBtn">◀ Thẻ trước (←)</button>
            <button class="btn btn-primary" id="fcFlipBtn">🔄 Lật thẻ (Space)</button>
            <button class="btn btn-ghost" id="fcNextBtn">Thẻ sau (→) ▶</button>
          </div>
        </div>
      `;

      document.getElementById('fcChapter').addEventListener('change', e => {
        this.flashState.chapter = e.target.value;
        this.flashState.idx = 0;
        this.flashState.flipped = false;
        this.renderFlashcards(bodyEl);
      });
      document.getElementById('fcType').addEventListener('change', e => {
        this.flashState.type = e.target.value;
        this.flashState.idx = 0;
        this.flashState.flipped = false;
        this.renderFlashcards(bodyEl);
      });
      const flip = () => { this.flashState.flipped = !this.flashState.flipped; this.renderFlashcards(bodyEl); };
      const prev = () => { this.flashState.idx = (this.flashState.idx - 1 + list.length) % list.length; this.flashState.flipped = false; this.renderFlashcards(bodyEl); };
      const next = () => { this.flashState.idx = (this.flashState.idx + 1) % list.length; this.flashState.flipped = false; this.renderFlashcards(bodyEl); };
      document.getElementById('flashcardBox').addEventListener('click', flip);
      document.getElementById('fcFlipBtn').addEventListener('click', flip);
      document.getElementById('fcPrevBtn').addEventListener('click', prev);
      document.getElementById('fcNextBtn').addEventListener('click', next);
    },

    render() {
      const container = document.getElementById('tab-quiz');
      const App = window.PLDC_APP;
      const mode = App.state.quizMode || 'practice';

      container.innerHTML = `
        <div class="subtabs">
          <button class="subtab-btn ${mode === 'practice' ? 'active' : ''}" data-qmode="practice">📖 Luyện tập theo bộ lọc</button>
          <button class="subtab-btn ${mode === 'exam' ? 'active' : ''}" data-qmode="exam">⏱️ Thi thử bấm giờ</button>
          <button class="subtab-btn ${mode === 'review' ? 'active' : ''}" data-qmode="review">🔁 Câu sai &amp; Đã lưu (${(App.state.wrongIds || []).length})</button>
          <button class="subtab-btn ${mode === 'flashcard' ? 'active' : ''}" data-qmode="flashcard">🃏 Flashcard lật thẻ</button>
        </div>
        <div id="quizBody"></div>
      `;

      container.querySelectorAll('[data-qmode]').forEach(btn => {
        btn.addEventListener('click', () => {
          App.state.quizMode = btn.dataset.qmode;
          App.saveState();
          this.render();
        });
      });

      const bodyEl = document.getElementById('quizBody');
      if (mode === 'practice') this.renderPractice(bodyEl);
      else if (mode === 'exam') this.renderExam(bodyEl);
      else if (mode === 'review') this.renderReview(bodyEl);
      else this.renderFlashcards(bodyEl);
    }
  };

  document.addEventListener('keydown', e => {
    const App = window.PLDC_APP;
    if (!App || App.state.activeTab !== 'quiz' || App.state.quizMode !== 'flashcard') return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
    if (e.code === 'Space') { e.preventDefault(); const b = document.getElementById('fcFlipBtn'); if (b) b.click(); }
    if (e.code === 'ArrowLeft') { const b = document.getElementById('fcPrevBtn'); if (b) b.click(); }
    if (e.code === 'ArrowRight') { const b = document.getElementById('fcNextBtn'); if (b) b.click(); }
  });

  window.PLDC_QUIZ = Quiz;
})();
