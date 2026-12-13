(function () {
  'use strict';

  const Outline = {
    render() {
      const container = document.getElementById('tab-outline');
      const App = window.PLDC_APP;
      const chapters = App.data.outline || [];
      if (!chapters.length) {
        container.innerHTML = '<div class="card">Chưa có dữ liệu đề cương.</div>';
        return;
      }

      const activeId = App.state.activeChapterId || chapters[0].id;
      const activeChapter = chapters.find(c => c.id === activeId) || chapters[0];
      const completed = new Set(App.state.completedChapters || []);

      container.innerHTML = `
        <div class="outline-layout">
          <aside class="outline-sidebar">
            <h3 style="margin:4px 0 10px;font-size:15px">📑 Mục lục Đề cương</h3>
            ${chapters.map(ch => `
              <button class="chapter-nav-btn ${ch.id === activeChapter.id ? 'active' : ''}" data-ch-id="${ch.id}">
                <span>${App.escapeHtml(ch.shortTitle)}</span>
                <span>${completed.has(ch.id) ? '✅' : ''}</span>
              </button>
            `).join('')}
            <hr style="border:none;border-top:1px solid var(--border);margin:12px 0" />
            <button class="btn btn-ghost btn-sm" style="width:100%" id="expandAllSectionsBtn">📂 Mở rộng tất cả mục</button>
          </aside>

          <div>
            <article class="outline-section">
              <div class="outline-section-header">
                <div>
                  <span class="tag tag-primary">${activeChapter.chapterNumber <= 6 ? `Chương ${activeChapter.chapterNumber}` : 'Phụ lục Tự luận'}</span>
                  <h2 style="margin:6px 0 4px;font-size:21px">${App.escapeHtml(activeChapter.title)}</h2>
                  <p class="muted" style="margin:0">${App.escapeHtml(activeChapter.summary)}</p>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button class="btn ${completed.has(activeChapter.id) ? 'btn-success' : 'btn-ghost'} btn-sm" id="toggleCompleteChapterBtn">
                    ${completed.has(activeChapter.id) ? '✅ Đã ôn xong' : '☐ Đánh dấu đã ôn'}
                  </button>
                  ${activeChapter.chapterNumber <= 6 ? `
                    <button class="btn btn-primary btn-sm" id="practiceChapterBtn">📝 Luyện trắc nghiệm chương này</button>
                  ` : `
                    <button class="btn btn-primary btn-sm" id="goEssayFromOutlineBtn">✍️ Sang luyện Tự luận</button>
                  `}
                </div>
              </div>

              ${activeChapter.tips && activeChapter.tips.length ? `
                <div class="callout callout-warn" style="margin-bottom:16px">
                  <strong>💡 Lưu ý &amp; Bẫy hay thi HaUI:</strong>
                  <ul style="margin:6px 0 0 18px;padding:0">
                    ${activeChapter.tips.map(t => `<li>${App.escapeHtml(t)}</li>`).join('')}
                  </ul>
                </div>
              ` : ''}

              ${activeChapter.sections.map((sec, idx) => `
                <details class="outline-block" ${idx === 0 ? 'open' : ''}>
                  <summary>${App.escapeHtml(sec.title)}</summary>
                  <div class="outline-block-body">${sec.html}</div>
                </details>
              `).join('')}
            </article>
          </div>
        </div>
      `;

      container.querySelectorAll('[data-ch-id]').forEach(btn => {
        btn.addEventListener('click', () => {
          App.state.activeChapterId = btn.dataset.chId;
          App.saveState();
          this.render();
        });
      });

      const toggleDoneBtn = document.getElementById('toggleCompleteChapterBtn');
      if (toggleDoneBtn) {
        toggleDoneBtn.addEventListener('click', () => {
          const set = new Set(App.state.completedChapters || []);
          if (set.has(activeChapter.id)) set.delete(activeChapter.id);
          else set.add(activeChapter.id);
          App.state.completedChapters = Array.from(set);
          App.saveState();
          this.render();
        });
      }

      const pracBtn = document.getElementById('practiceChapterBtn');
      if (pracBtn) {
        pracBtn.addEventListener('click', () => {
          App.state.quizMode = 'practice';
          App.state.quizFilter = {
            chapter: String(activeChapter.chapterNumber),
            type: 'all',
            focusOnly: false,
            unattemptedOnly: false
          };
          App.saveState();
          App.switchTab('quiz');
        });
      }

      const goEssayBtn = document.getElementById('goEssayFromOutlineBtn');
      if (goEssayBtn) {
        goEssayBtn.addEventListener('click', () => App.switchTab('essay'));
      }

      const expandBtn = document.getElementById('expandAllSectionsBtn');
      if (expandBtn) {
        expandBtn.addEventListener('click', () => {
          const details = container.querySelectorAll('.outline-block');
          const allOpen = Array.from(details).every(d => d.open);
          details.forEach(d => { d.open = !allOpen; });
          expandBtn.textContent = allOpen ? '📂 Mở rộng tất cả mục' : '📁 Thu gọn tất cả mục';
        });
      }
    }
  };

  window.PLDC_OUTLINE = Outline;
})();
