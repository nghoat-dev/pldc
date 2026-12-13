(function () {
  'use strict';

  const STORAGE_KEY = 'pldc_haui_state_v1';

  const DEFAULT_STATE = {
    theme: 'light',
    activeTab: 'dashboard',
    activeChapterId: 'ch1',
    quizMode: 'practice',
    quizFilter: { chapter: 'all', type: 'all', focusOnly: false, unattemptedOnly: false },
    essayFilter: 'all',
    galleryFilter: 'all',
    completedChapters: [],
    answeredQuestions: {}, // { qId: { correct: bool, userAnswer: any } }
    wrongIds: [],
    bookmarkedIds: [],
    masteredEssays: [],
    reviewEssays: [],
    essayDrafts: {},
    examHistory: [] // { date, total, correct, score10, durationSec }
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return { ...structuredClone(DEFAULT_STATE), ...parsed };
    } catch (_) {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(App.state));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function normalizeVi(str) {
    if (str == null) return '';
    return String(str)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^\w\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function chapterLabel(ch) {
    const map = {
      1: 'Ch.1 Nhà nước & BMNN',
      2: 'Ch.2 Pháp luật & VPPL',
      3: 'Ch.3 Hệ thống PL & HNGĐ',
      4: 'Ch.4 Dân sự & Thừa kế',
      5: 'Ch.5 Luật Lao động',
      6: 'Ch.6 Phòng chống tham nhũng'
    };
    return map[ch] || `Chương ${ch}`;
  }

  const App = {
    state: loadState(),
    data: window.PLDC_DATA || { outline: [], questions: [], essays: [], materials: { docs: [], exams: [] } },
    saveState,
    normalizeVi,
    escapeHtml,
    chapterLabel,

    setTheme(theme) {
      this.state.theme = theme;
      document.documentElement.setAttribute('data-theme', theme);
      const btn = document.getElementById('themeToggle');
      if (btn) btn.textContent = theme === 'dark' ? '☀️ Sáng' : '🌙 Tối';
      saveState();
    },

    switchTab(tabName) {
      this.state.activeTab = tabName;
      saveState();
      document.querySelectorAll('.nav-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
      });
      document.querySelectorAll('.tab-panel').forEach(panel => {
        panel.classList.toggle('active', panel.id === `tab-${tabName}`);
      });
      if (tabName === 'dashboard') this.renderDashboard();
      if (tabName === 'outline' && window.PLDC_OUTLINE) window.PLDC_OUTLINE.render();
      if (tabName === 'quiz' && window.PLDC_QUIZ) window.PLDC_QUIZ.render();
      if (tabName === 'essay' && window.PLDC_ESSAY) window.PLDC_ESSAY.render();
      if (tabName === 'gallery' && window.PLDC_GALLERY) window.PLDC_GALLERY.render();
    },

    recordAnswer(qId, isCorrect, userAnswer) {
      this.state.answeredQuestions[qId] = { correct: isCorrect, userAnswer };
      const wrongSet = new Set(this.state.wrongIds);
      if (!isCorrect) wrongSet.add(qId);
      else wrongSet.delete(qId);
      this.state.wrongIds = Array.from(wrongSet);
      saveState();
    },

    toggleBookmark(qId) {
      const set = new Set(this.state.bookmarkedIds);
      if (set.has(qId)) set.delete(qId);
      else set.add(qId);
      this.state.bookmarkedIds = Array.from(set);
      saveState();
    },

    resetProgress() {
      if (!confirm('Xóa toàn bộ tiến độ làm bài, câu sai và ghi chú nháp đã lưu?')) return;
      const theme = this.state.theme;
      this.state = structuredClone(DEFAULT_STATE);
      this.state.theme = theme;
      saveState();
      this.switchTab('dashboard');
    },

    renderDashboard() {
      const el = document.getElementById('tab-dashboard');
      if (!el) return;
      const qs = this.data.questions || [];
      const essays = this.data.essays || [];
      const outline = this.data.outline || [];
      const mats = this.data.materials || { docs: [], exams: [] };

      const answeredIds = Object.keys(this.state.answeredQuestions);
      const correctCount = answeredIds.filter(id => this.state.answeredQuestions[id]?.correct).length;
      const accuracy = answeredIds.length ? Math.round((correctCount / answeredIds.length) * 100) : 0;

      const chapterStats = [1, 2, 3, 4, 5, 6].map(ch => {
        const chQs = qs.filter(q => q.chapter === ch);
        const done = chQs.filter(q => this.state.answeredQuestions[q.id]);
        const ok = done.filter(q => this.state.answeredQuestions[q.id].correct);
        const pct = chQs.length ? Math.round((done.length / chQs.length) * 100) : 0;
        const acc = done.length ? Math.round((ok.length / done.length) * 100) : 0;
        return { ch, total: chQs.length, done: done.length, pct, acc };
      });

      const recentExams = (this.state.examHistory || []).slice(-5).reverse();

      el.innerHTML = `
        <div class="hero-banner">
          <div>
            <h2>Tổng hợp ôn thi Pháp luật đại cương — HaUI</h2>
            <p>
              Toàn bộ dữ liệu được số hóa &amp; hiệu đính từ <strong>${mats.docs.length} tài liệu Word</strong>,
              <strong>${mats.exams.length} ảnh đề thi &amp; đề cương gốc</strong> và bộ ngân hàng 46 trang.
            </p>
          </div>
          <div class="hero-actions">
            <button class="btn btn-primary" data-jump-tab="outline">📘 Học Đề cương</button>
            <button class="btn btn-secondary" data-jump-quiz="exam">⏱️ Thi thử ngay</button>
            <button class="btn btn-ghost" style="color:#0f172a;background:#fff" data-jump-tab="essay">✍️ Ôn Thừa kế &amp; Tự luận</button>
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-label">Ngân hàng câu hỏi</div>
            <div class="stat-value">${qs.length}</div>
            <div class="stat-sub">
              ${qs.filter(q => q.type === 'tf').length} Đúng/Sai •
              ${qs.filter(q => q.type === 'mcq').length} Trắc nghiệm •
              ${qs.filter(q => q.type === 'fill').length} Điền từ
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Tiến độ luyện tập</div>
            <div class="stat-value">${answeredIds.length}/${qs.length}</div>
            <div class="stat-sub">Độ chính xác: <strong>${accuracy}%</strong> • Câu sai hiện tại: <strong>${this.state.wrongIds.length}</strong></div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Tự luận &amp; Thừa kế</div>
            <div class="stat-value">${essays.length}</div>
            <div class="stat-sub">Đã nắm vững: <strong>${this.state.masteredEssays.length}/${essays.length}</strong> bài</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Tài liệu gốc đã tải</div>
            <div class="stat-value">${mats.docs.length + mats.exams.length}</div>
            <div class="stat-sub">Đề cương xong: <strong>${this.state.completedChapters.length}/${outline.length}</strong> phần</div>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <h3 class="card-title">📈 Tiến độ theo từng Chương</h3>
            ${chapterStats.map(s => `
              <div class="progress-row">
                <div class="progress-head">
                  <span><strong>${escapeHtml(chapterLabel(s.ch))}</strong></span>
                  <span class="muted">${s.done}/${s.total} câu (${s.pct}%) ${s.done ? `• Đúng ${s.acc}%` : ''}</span>
                </div>
                <div class="progress-bar">
                  <div class="progress-fill" style="width:${s.pct}%"></div>
                </div>
              </div>
            `).join('')}
            <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-secondary btn-sm" id="dashPracticeWrong">🔁 Ôn ${this.state.wrongIds.length} câu làm sai</button>
              <button class="btn btn-ghost btn-sm" id="dashResetBtn">🗑️ Đặt lại tiến độ</button>
            </div>
          </div>

          <div class="card">
            <h3 class="card-title">🎯 Lộ trình ôn cấp tốc (HaUI)</h3>
            <ol style="margin:0 0 14px 18px;padding:0">
              <li><strong>Đề cương Chương 1–6:</strong> Đọc bảng nhớ nhanh và các bẫy hay gặp (<em>Luật HNGĐ chữ “đủ” 20/18, đồng giới, BLLĐ Công đoàn, PCTN cá nhân</em>).</li>
              <li><strong>Trắc nghiệm &amp; Đúng/Sai:</strong> Bật bộ lọc <em>“Trọng tâm hay thi”</em> để làm trước các câu xuất hiện nhiều lần trong đề thật.</li>
              <li><strong>Tự luận 1.5–2đ:</strong> Thuộc 4 khung mẫu trong <em>Phụ lục Công thức Tự luận</em> (QPPL, 4 dấu hiệu VPPL, 4 cấu thành VPPL, 3 cấu thành QHPL).</li>
              <li><strong>Bài tập Chia Thừa Kế (3.0–3.5đ):</strong> Luyện 19 bài thừa kế BLDS 2015 (chú ý Điều 644, Điều 652 thế vị, chết cùng thời điểm và tiền phúng viếng).</li>
            </ol>
            <h4 style="margin:12px 0 6px;font-size:14px">Lịch sử thi thử gần đây</h4>
            ${recentExams.length
              ? `<ul style="margin:0;padding-left:18px;font-size:13.5px">${recentExams.map(ex => `<li><strong>${ex.score10}/10</strong> (${ex.correct}/${ex.total} câu) — <span class="muted">${escapeHtml(ex.date)}</span></li>`).join('')}</ul>`
              : '<p class="muted" style="margin:0;font-size:13.5px">Chưa có lượt thi thử nào. Bấm “Thi thử ngay” để làm bài mô phỏng!</p>'}
          </div>
        </div>
      `;

      el.querySelectorAll('[data-jump-tab]').forEach(btn => {
        btn.addEventListener('click', () => this.switchTab(btn.dataset.jumpTab));
      });
      el.querySelectorAll('[data-jump-quiz]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.state.quizMode = btn.dataset.jumpQuiz;
          saveState();
          this.switchTab('quiz');
        });
      });
      const wrongBtn = document.getElementById('dashPracticeWrong');
      if (wrongBtn) {
        wrongBtn.addEventListener('click', () => {
          this.state.quizMode = 'review';
          saveState();
          this.switchTab('quiz');
        });
      }
      const resetBtn = document.getElementById('dashResetBtn');
      if (resetBtn) resetBtn.addEventListener('click', () => this.resetProgress());
    },

    runGlobalSearch(query) {
      const panel = document.getElementById('searchResultsPanel');
      const clearBtn = document.getElementById('clearSearchBtn');
      const normQ = normalizeVi(query);
      if (!normQ) {
        panel.classList.add('hidden');
        panel.innerHTML = '';
        clearBtn.classList.add('hidden');
        return;
      }
      clearBtn.classList.remove('hidden');

      const outlineHits = [];
      (this.data.outline || []).forEach(ch => {
        const hay = normalizeVi(ch.title + ' ' + ch.summary + ' ' + ch.sections.map(s => s.title + ' ' + s.html.replace(/<[^>]+>/g, ' ')).join(' '));
        if (hay.includes(normQ)) outlineHits.push(ch);
      });

      const qHits = (this.data.questions || []).filter(q => {
        const hay = normalizeVi(q.question + ' ' + (q.options || []).join(' ') + ' ' + q.explanation + ' ' + String(q.answer));
        return hay.includes(normQ);
      }).slice(0, 8);

      const eHits = (this.data.essays || []).filter(e => {
        const hay = normalizeVi(e.title + ' ' + e.prompt + ' ' + e.modelAnswer + ' ' + e.group);
        return hay.includes(normQ);
      }).slice(0, 6);

      const mHits = ((this.data.materials && this.data.materials.exams) || []).filter(m => {
        const hay = normalizeVi(m.filename + ' ' + (m.examCode || '') + ' ' + m.title + ' ' + m.summary + ' ' + m.transcript);
        return hay.includes(normQ);
      }).slice(0, 6);

      const total = outlineHits.length + qHits.length + eHits.length + mHits.length;
      panel.classList.remove('hidden');
      panel.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <strong>🔎 Kết quả tìm kiếm cho “${escapeHtml(query)}” (${total} mục khớp)</strong>
          <button class="btn btn-ghost btn-sm" id="closeSearchPanelBtn">Đóng ✕</button>
        </div>
        ${total === 0 ? '<p class="muted" style="margin:10px 0 0">Không tìm thấy kết quả phù hợp. Thử từ khóa ngắn hơn (vd: <em>tham nhung</em>, <em>644</em>, <em>cong doan</em>, <em>3326</em>).</p>' : ''}
        ${outlineHits.length ? `
          <div class="search-group">
            <span class="tag tag-primary">📘 Đề cương (${outlineHits.length})</span>
            ${outlineHits.map(ch => `
              <div class="search-hit" data-hit-outline="${ch.id}">
                <strong>${escapeHtml(ch.title)}</strong>
                <div class="muted" style="font-size:13px">${escapeHtml(ch.summary)}</div>
              </div>
            `).join('')}
          </div>` : ''}
        ${qHits.length ? `
          <div class="search-group">
            <span class="tag tag-primary">📝 Câu hỏi trắc nghiệm / Đúng-Sai / Điền từ (${qHits.length}${qHits.length === 8 ? '+' : ''})</span>
            ${qHits.map(q => `
              <div class="search-hit" data-hit-quiz="${q.id}" data-hit-ch="${q.chapter}" data-hit-type="${q.type}">
                <div><strong>${escapeHtml(q.question)}</strong></div>
                <div class="muted" style="font-size:12.5px">${escapeHtml(chapterLabel(q.chapter))} • ${q.type.toUpperCase()}</div>
              </div>
            `).join('')}
          </div>` : ''}
        ${eHits.length ? `
          <div class="search-group">
            <span class="tag tag-primary">✍️ Tự luận &amp; Thừa kế (${eHits.length}${eHits.length === 6 ? '+' : ''})</span>
            ${eHits.map(e => `
              <div class="search-hit" data-hit-essay="${e.id}" data-hit-cat="${e.category}">
                <strong>${escapeHtml(e.title)}</strong>
                <div class="muted" style="font-size:12.5px">${escapeHtml(e.group)} • ${escapeHtml(e.source)}</div>
              </div>
            `).join('')}
          </div>` : ''}
        ${mHits.length ? `
          <div class="search-group">
            <span class="tag tag-primary">🗂️ Kho đề thi gốc (${mHits.length}${mHits.length === 6 ? '+' : ''})</span>
            ${mHits.map(m => `
              <div class="search-hit" data-hit-exam="${m.id}">
                <strong>${escapeHtml(m.title)}</strong> <span class="tag">${escapeHtml(m.filename)}</span>
                <div class="muted" style="font-size:12.5px">${escapeHtml(m.summary)}</div>
              </div>
            `).join('')}
          </div>` : ''}
      `;

      document.getElementById('closeSearchPanelBtn').addEventListener('click', () => {
        document.getElementById('globalSearchInput').value = '';
        this.runGlobalSearch('');
      });
      panel.querySelectorAll('[data-hit-outline]').forEach(el => {
        el.addEventListener('click', () => {
          this.state.activeChapterId = el.dataset.hitOutline;
          saveState();
          this.switchTab('outline');
        });
      });
      panel.querySelectorAll('[data-hit-quiz]').forEach(el => {
        el.addEventListener('click', () => {
          this.state.quizMode = 'practice';
          this.state.quizFilter = {
            chapter: String(el.dataset.hitCh),
            type: el.dataset.hitType,
            focusOnly: false,
            unattemptedOnly: false
          };
          saveState();
          this.switchTab('quiz');
          setTimeout(() => {
            const card = document.getElementById(`qcard-${el.dataset.hitQuiz}`);
            if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 50);
        });
      });
      panel.querySelectorAll('[data-hit-essay]').forEach(el => {
        el.addEventListener('click', () => {
          this.state.essayFilter = el.dataset.hitCat;
          saveState();
          this.switchTab('essay');
          setTimeout(() => {
            const card = document.getElementById(`ecard-${el.dataset.hitEssay}`);
            if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 50);
        });
      });
      panel.querySelectorAll('[data-hit-exam]').forEach(el => {
        el.addEventListener('click', () => {
          this.switchTab('gallery');
          if (window.PLDC_GALLERY) window.PLDC_GALLERY.openLightboxById(el.dataset.hitExam);
        });
      });
    },

    init() {
      this.setTheme(this.state.theme || 'light');

      document.querySelectorAll('.nav-tab').forEach(btn => {
        btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
      });
      document.getElementById('brandHome').addEventListener('click', () => this.switchTab('dashboard'));
      document.getElementById('themeToggle').addEventListener('click', () => {
        this.setTheme(this.state.theme === 'dark' ? 'light' : 'dark');
      });
      document.getElementById('printOutlineBtn').addEventListener('click', () => {
        this.switchTab('outline');
        setTimeout(() => window.print(), 100);
      });

      const searchInput = document.getElementById('globalSearchInput');
      let timer = null;
      searchInput.addEventListener('input', e => {
        clearTimeout(timer);
        timer = setTimeout(() => this.runGlobalSearch(e.target.value), 160);
      });
      document.getElementById('clearSearchBtn').addEventListener('click', () => {
        searchInput.value = '';
        this.runGlobalSearch('');
      });

      this.switchTab(this.state.activeTab || 'dashboard');
    }
  };

  window.PLDC_APP = App;
  document.addEventListener('DOMContentLoaded', () => App.init());
})();
