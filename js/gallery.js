(function () {
  'use strict';

  const Gallery = {
    lbIndex: 0,
    zoom: 1,
    rotate: 0,
    showText: true,
    filteredExams: [],
    searchTerm: '',

    getExamsByFilter(filter) {
      const App = window.PLDC_APP;
      const exams = (App.data.materials && App.data.materials.exams) || [];
      const normQ = App.normalizeVi(this.searchTerm);
      return exams.filter(m => {
        if (filter === 'dethi' && m.category !== 'Đề thi thật') return false;
        if (filter === 'thuake' && !App.normalizeVi(m.title + m.summary).includes('thua ke')) return false;
        if (filter === 'decuong' && m.category === 'Đề thi thật') return false;
        if (normQ) {
          const hay = App.normalizeVi(m.filename + ' ' + (m.examCode || '') + ' ' + m.title + ' ' + m.summary + ' ' + m.transcript);
          if (!hay.includes(normQ)) return false;
        }
        return true;
      });
    },

    openLightboxById(examId) {
      const App = window.PLDC_APP;
      const exams = (App.data.materials && App.data.materials.exams) || [];
      this.filteredExams = this.getExamsByFilter(App.state.galleryFilter || 'all');
      let idx = this.filteredExams.findIndex(e => e.id === examId);
      if (idx === -1) {
        this.filteredExams = exams;
        idx = exams.findIndex(e => e.id === examId);
      }
      if (idx < 0) return;
      this.lbIndex = idx;
      this.zoom = 1;
      this.rotate = 0;
      this.updateLightbox();
      document.getElementById('imageLightbox').classList.remove('hidden');
    },

    updateLightbox() {
      const App = window.PLDC_APP;
      const item = this.filteredExams[this.lbIndex];
      if (!item) return;

      document.getElementById('lightboxTitle').textContent = `${item.title}`;
      document.getElementById('lightboxMeta').textContent =
        `${item.filename} • ${item.sizeKB} KB • ${item.examCode || item.category} (${this.lbIndex + 1}/${this.filteredExams.length})`;

      const img = document.getElementById('lbImage');
      img.src = item.path;
      img.alt = item.title;
      img.style.transform = `scale(${this.zoom}) rotate(${this.rotate}deg)`;

      document.getElementById('lbZoomLabel').textContent = `${Math.round(this.zoom * 100)}%`;
      document.getElementById('lbDownload').href = item.path;
      document.getElementById('lbDownload').setAttribute('download', item.filename);
      document.getElementById('lbTranscript').textContent = item.transcript || '(Chưa có bản số hóa)';
      document.getElementById('lbLegibility').textContent = item.legibilityNote ? 'Có lưu ý ảnh' : 'Đọc rõ';
      document.getElementById('lbLegibility').title = item.legibilityNote || '';

      const body = document.getElementById('lightboxBody');
      body.classList.toggle('text-hidden', !this.showText);
    },

    closeLightbox() {
      document.getElementById('imageLightbox').classList.add('hidden');
    },

    bindLightboxEvents() {
      if (this._lbBound) return;
      this._lbBound = true;

      document.getElementById('lbClose').addEventListener('click', () => this.closeLightbox());
      document.querySelector('#imageLightbox .lightbox-backdrop').addEventListener('click', () => this.closeLightbox());
      document.getElementById('lbZoomIn').addEventListener('click', () => {
        this.zoom = Math.min(3, +(this.zoom + 0.25).toFixed(2));
        this.updateLightbox();
      });
      document.getElementById('lbZoomOut').addEventListener('click', () => {
        this.zoom = Math.max(0.5, +(this.zoom - 0.25).toFixed(2));
        this.updateLightbox();
      });
      document.getElementById('lbRotate').addEventListener('click', () => {
        this.rotate = (this.rotate + 90) % 360;
        this.updateLightbox();
      });
      document.getElementById('lbToggleText').addEventListener('click', () => {
        this.showText = !this.showText;
        this.updateLightbox();
      });
      document.getElementById('lbPrev').addEventListener('click', () => {
        if (!this.filteredExams.length) return;
        this.lbIndex = (this.lbIndex - 1 + this.filteredExams.length) % this.filteredExams.length;
        this.zoom = 1;
        this.rotate = 0;
        this.updateLightbox();
      });
      document.getElementById('lbNext').addEventListener('click', () => {
        if (!this.filteredExams.length) return;
        this.lbIndex = (this.lbIndex + 1) % this.filteredExams.length;
        this.zoom = 1;
        this.rotate = 0;
        this.updateLightbox();
      });

      document.addEventListener('keydown', e => {
        const modal = document.getElementById('imageLightbox');
        if (!modal || modal.classList.contains('hidden')) return;
        if (e.code === 'Escape') this.closeLightbox();
        if (e.code === 'ArrowLeft') document.getElementById('lbPrev').click();
        if (e.code === 'ArrowRight') document.getElementById('lbNext').click();
      });
    },

    render() {
      this.bindLightboxEvents();
      const container = document.getElementById('tab-gallery');
      const App = window.PLDC_APP;
      const mats = App.data.materials || { docs: [], exams: [] };
      const filter = App.state.galleryFilter || 'all';
      this.filteredExams = this.getExamsByFilter(filter);

      container.innerHTML = `
        <h2 style="margin:0 0 12px;font-size:20px">📄 3 Tài liệu Word gốc đã tải về</h2>
        <div class="docs-grid">
          ${mats.docs.map(d => `
            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
                <span class="tag tag-primary">Word Document</span>
                <span class="muted" style="font-size:12.5px">${App.escapeHtml(d.size)}</span>
              </div>
              <h3 style="margin:8px 0 6px;font-size:15.5px;word-break:break-word">${App.escapeHtml(d.title)}</h3>
              <p class="muted" style="font-size:13.5px;margin:0 0 12px">${App.escapeHtml(d.description)}</p>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <a class="btn btn-primary btn-sm" href="${App.escapeHtml(d.path)}" download>⬇️ Tải .doc gốc</a>
                <a class="btn btn-secondary btn-sm" href="${App.escapeHtml(d.docxPath)}" download>⬇️ Tải .docx</a>
              </div>
            </div>
          `).join('')}
        </div>

        <h2 style="margin:10px 0 12px;font-size:20px">🖼️ 46 Ảnh Đề thi &amp; Đề cương gốc (.jpg)</h2>
        <div class="filter-bar">
          <button class="btn ${filter === 'all' ? 'btn-primary' : 'btn-ghost'} btn-sm" data-gfilter="all">Tất cả (${mats.exams.length})</button>
          <button class="btn ${filter === 'dethi' ? 'btn-primary' : 'btn-ghost'} btn-sm" data-gfilter="dethi">Đề thi thật HaUI</button>
          <button class="btn ${filter === 'thuake' ? 'btn-primary' : 'btn-ghost'} btn-sm" data-gfilter="thuake">Bài tập Thừa kế</button>
          <button class="btn ${filter === 'decuong' ? 'btn-primary' : 'btn-ghost'} btn-sm" data-gfilter="decuong">Đề cương in &amp; Tự luận</button>
          <input type="text" id="gallerySearchInput" value="${App.escapeHtml(this.searchTerm)}" placeholder="Tìm trong văn bản 46 ảnh (vd: 3326, 4777, Hạnh, tham nhũng)..." style="flex:1;min-width:220px;padding:7px 12px;border-radius:8px;border:1px solid var(--border);background:var(--surface-2);color:var(--text)" />
          <span class="tag tag-primary">${this.filteredExams.length} ảnh</span>
        </div>

        <div class="gallery-grid">
          ${this.filteredExams.map(ex => `
            <div class="exam-thumb-card" data-open-exam="${ex.id}">
              <div class="exam-thumb-img-wrap">
                <img src="${App.escapeHtml(ex.path)}" alt="${App.escapeHtml(ex.title)}" loading="lazy" />
              </div>
              <div class="exam-thumb-body">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <span class="tag ${ex.category === 'Đề thi thật' ? 'tag-primary' : ''}">${App.escapeHtml(ex.examCode || ex.category)}</span>
                  <span class="muted" style="font-size:12px">${ex.sizeKB} KB</span>
                </div>
                <div class="exam-thumb-title">${App.escapeHtml(ex.title)}</div>
                <div class="muted" style="font-size:12.5px">${App.escapeHtml(ex.summary)}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;

      container.querySelectorAll('[data-gfilter]').forEach(btn => {
        btn.addEventListener('click', () => {
          App.state.galleryFilter = btn.dataset.gfilter;
          App.saveState();
          this.render();
        });
      });

      const gsEl = document.getElementById('gallerySearchInput');
      gsEl.addEventListener('input', e => {
        this.searchTerm = e.target.value;
        this.render();
        const restored = document.getElementById('gallerySearchInput');
        if (restored) {
          restored.focus();
          restored.setSelectionRange(restored.value.length, restored.value.length);
        }
      });

      container.querySelectorAll('[data-open-exam]').forEach(card => {
        card.addEventListener('click', () => this.openLightboxById(card.dataset.openExam));
      });
    }
  };

  window.PLDC_GALLERY = Gallery;
})();
