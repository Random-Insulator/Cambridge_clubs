(() => {
  const clubs = [
    {
      name: "TedEd",
      formattedName: "Ted<em>Ed.</em>",
      category: "Speaking",
      desc: "Ideas worth spreading. Student-led talks on topics that matter to you — science, society, art, tech, anything.",
      color: "#e8504a",
      bg: "rgba(232,80,74,0.1)",
      border: "rgba(232,80,74,0.2)",
      img: "images/teded.jpg",
      link: "teded/teded.html"
    },
    {
      name: "Robotics",
      formattedName: "Robot<em>ics.</em>",
      category: "Technology",
      desc: "Build, program, and compete with robots. Hands-on microcontrollers, sensor integration, and autonomous machines.",
      color: "#2563eb",
      bg: "rgba(37,99,235,0.1)",
      border: "rgba(37,99,235,0.2)",
      img: "images/robotics.jpg",
      link: "robotics/robotics.html"
    },
    {
      name: "Cookery",
      formattedName: "Cook<em>ery.</em>",
      category: "Life Skills",
      desc: "Master essential culinary techniques, explore global flavors, and learn fireless gourmet cooking and nutritional balance.",
      color: "#df4615",
      bg: "rgba(223,70,21,0.1)",
      border: "rgba(223,70,21,0.2)",
      img: "images/cookery.jpg",
      link: "cookery/cookery.html"
    },
    {
      name: "Theatre",
      formattedName: "Thea<em>tre.</em>",
      category: "Arts",
      desc: "Dramatic storytelling, stage direction, character embodiment, and live theatrical productions on the school stage.",
      color: "#d946b0",
      bg: "rgba(217,70,176,0.1)",
      border: "rgba(217,70,176,0.2)",
      img: "images/Theatre.jpg",
      link: "drama/drama.html"
    },
    {
      name: "Eco",
      formattedName: "Eco<em>.</em>",
      category: "Environment",
      desc: "Campus sustainability projects, circular upcycling, vertical gardening, and direct climate action campaigns.",
      color: "#16a34a",
      bg: "rgba(22,163,74,0.1)",
      border: "rgba(22,163,74,0.2)",
      img: "images/eco.jpg",
      link: "eco/eco.html"
    },
    {
      name: "Science",
      formattedName: "Sci<em>ence.</em>",
      category: "Science",
      desc: "Hands-on empirical experimentation, physics apparatus testing, plant cell microscopy, and natural law discovery.",
      color: "#0284c7",
      bg: "rgba(2,132,199,0.1)",
      border: "rgba(2,132,199,0.2)",
      img: "images/Technocrates.jpg",
      link: "technogrades/technogrades.html"
    },
    {
      name: "Literary",
      formattedName: "Liter<em>ary.</em>",
      category: "Arts",
      desc: "Sanctuary for passionate readers and creative writers. Classical book salons, chapter analyses, and literary critique.",
      color: "#b45309",
      bg: "rgba(180,83,9,0.1)",
      border: "rgba(180,83,9,0.2)",
      img: "images/literary.jpg",
      link: "literary/literary.html"
    },
  ];

  const imgIcon = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="2"/>
    <circle cx="8.5" cy="8.5" r="1.5"/>
    <polyline points="21 15 16 10 5 21"/>
  </svg>`;

  // Detect if we are in a subdirectory (club page) vs root (index)
  const _pathDepth = window.location.pathname.split('/').filter(Boolean).length;
  const _isSubPage = _pathDepth > 1 || (window.location.protocol === 'file:' && window.location.href.includes('/cambridge_clubs/') && !window.location.href.endsWith('/cambridge_clubs/explore.html') && !window.location.href.endsWith('/cambridge_clubs/'));
  const _prefix = _isSubPage ? '../' : '';

  // ─── Scroll-triggered fade-in ──────────────────────────
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, idx) => {
      if (entry.isIntersecting) {
        setTimeout(() => entry.target.classList.add('visible'), idx * 60);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });

  // ─── Render Clubs on Homepage & Nav ───────────────────
  function renderClubsList(activeClubs) {
    if (!activeClubs || !activeClubs.length) return;
    window._activeClubs = activeClubs;

    const list = document.getElementById('clubsList');
    if (list) {
      function renderFilteredRows(filterKey, query) {
        list.innerHTML = '';
        const q = (query || '').trim().toLowerCase();
        const stemCats = ['technology', 'science', 'robotics'];
        const artsCats = ['speaking', 'arts', 'theatre', 'literary', 'drama'];
        const lifeCats = ['life skills', 'environment', 'cookery', 'eco'];

        const filtered = activeClubs.filter(c => {
          const cat = (c.category || '').toLowerCase();
          const name = (c.name || '').toLowerCase();
          const desc = (c.desc || '').toLowerCase();

          let matchFilter = true;
          if (filterKey === 'stem') matchFilter = stemCats.some(k => cat.includes(k) || name.includes(k));
          else if (filterKey === 'arts') matchFilter = artsCats.some(k => cat.includes(k) || name.includes(k));
          else if (filterKey === 'life') matchFilter = lifeCats.some(k => cat.includes(k) || name.includes(k));

          const matchQuery = !q || name.includes(q) || cat.includes(q) || desc.includes(q);
          return matchFilter && matchQuery;
        });

        if (typeof window.ccwsRenderShowcaseDeck === 'function') {
          window.ccwsRenderShowcaseDeck(filtered, activeClubs, { filterKey, query });
          return;
        }

        filtered.forEach((c, i) => {
          const row = document.createElement('div');
          row.className = 'club-row visible' + (i % 2 !== 0 ? ' flip' : '');
          const col = c.color || '#1b2a3a';
          const bg = c.bg || `${col}1a`;
          const border = c.border || `${col}33`;
          row.style.cssText = `--cc:${col}; --cb:${bg}; --cbr:${border}`;

          const clubLink = c.link ? (_prefix + c.link) : '#';
          row.style.cursor = 'pointer';
          row.addEventListener('click', (e) => {
            if (!e.target.closest('a, button')) {
              window.location.href = clubLink;
            }
          });

          row.innerHTML = `
            <div class="club-img-wrap">
              <img src="${_prefix + (c.img || 'images/favicon.jpg')}" alt="${c.name} club photo"
                   onload="this.nextElementSibling.style.display='none'"
                   onerror="this.style.display='none'">
              <div class="img-placeholder">
                ${imgIcon}
                <span>${c.name}</span>
              </div>
            </div>
            <div class="club-info">
              <div class="club-category">${c.category || 'General'}</div>
              <div class="club-name">${c.formattedName || c.name}</div>
              <div class="club-desc">${c.desc || ''}</div>
              <div class="club-footer" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                <a href="${clubLink}" class="learn-btn">Learn more</a>
                <button type="button" class="learn-btn js-apply-club-btn" style="background:var(--cc, #1b2a3a);color:#fff;border-color:var(--cc, #1b2a3a);cursor:pointer;">Apply to Join</button>
              </div>
            </div>
          `;
          const applyBtn = row.querySelector('.js-apply-club-btn');
          if (applyBtn) {
            applyBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              if (typeof window.ccwsOpenJoinModal === 'function') {
                window.ccwsOpenJoinModal(c.clubId, c.formattedName || c.name, c.joinLink || '');
              } else {
                window.location.href = clubLink;
              }
            });
          }
          list.appendChild(row);
        });
      }

      let currentFilter = 'all';
      let currentQuery = '';
      renderFilteredRows(currentFilter, currentQuery);

      const filterBtns = document.querySelectorAll('#exploreFilters .explore-filter-btn');
      filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          filterBtns.forEach(b => b.classList.remove('is-active'));
          btn.classList.add('is-active');
          currentFilter = btn.dataset.filter || 'all';
          renderFilteredRows(currentFilter, currentQuery);
        });
      });

      const searchInput = document.getElementById('clubSearchInput');
      if (searchInput) {
        searchInput.addEventListener('input', () => {
          currentQuery = searchInput.value;
          renderFilteredRows(currentFilter, currentQuery);
        });
      }
    }

    // ── Update Nav Links ──
    const navLinksContainer = document.querySelector('.nav-links');
    if (navLinksContainer) {
      let navHtml = `<a class="${!_isSubPage ? 'active' : ''}" href="${_prefix}explore.html">Home</a><div class="nav-divider"></div>`;
      activeClubs.forEach(c => {
        const clubLink = c.link ? (_prefix + c.link) : '#';
        const isCurrent = _isSubPage && (
          window.location.pathname.toLowerCase().includes((c.clubId || '').toLowerCase()) ||
          window.location.pathname.toLowerCase().includes((c.name || '').toLowerCase())
        );
        navHtml += `<a class="${isCurrent ? 'active' : ''}" href="${clubLink}">${c.name}</a>`;
      });
      navLinksContainer.innerHTML = navHtml;
      if (typeof window.setupNavPreviews === 'function') {
        window.setupNavPreviews();
      }
    }
  }

  // ── Sync Current Club Page (Join button, mentor, timings, grades, desc) ──
  function syncSubpageClub(activeClubs) {
    if (!activeClubs || !activeClubs.length) return;
    const currentPath = window.location.pathname.toLowerCase();
    
    // Find matching club for this page
    const club = activeClubs.find(c => {
      const id = (c.clubId || '').toLowerCase();
      const link = (c.link || '').toLowerCase();
      const name = (c.name || '').toLowerCase();
      return (id && currentPath.includes(id)) || 
             (link && currentPath.includes(link.split('/')[0])) ||
             (name && currentPath.includes(name)) ||
             (id === 'theatre' && currentPath.includes('drama')) ||
             (id === 'technocrates' && currentPath.includes('technogrades'));
    });

    if (!club) return;

    // 1. Join button destination URL / In-App Application Modal
    document.querySelectorAll('.join-btn').forEach(btn => {
      btn.onclick = (e) => {
        if (typeof window.ccwsOpenJoinModal === 'function') {
          e.preventDefault();
          window.ccwsOpenJoinModal(club.clubId, club.formattedName || club.name, club.joinLink || '');
        } else if (club.joinLink) {
          window.open(club.joinLink, '_blank');
        }
      };
    });

    // 2. Mentor name
    if (club.mentorName) {
      document.querySelectorAll('.mentor-name').forEach(el => {
        el.textContent = club.mentorName;
      });
    }

    // 3. Timings / Schedule
    const timingsText = club.timings || club.day;
    if (timingsText) {
      document.querySelectorAll('.meeting-tag').forEach(el => {
        const svg = el.querySelector('svg');
        el.innerHTML = (svg ? svg.outerHTML : '') + ' ' + timingsText;
      });
      document.querySelectorAll('.info-row').forEach(row => {
        const lbl = row.querySelector('.info-label');
        const val = row.querySelector('.info-value');
        if (lbl && val) {
          const lt = lbl.textContent.trim().toLowerCase();
          if ((lt === 'time' || lt === 'day') && timingsText) {
            val.textContent = timingsText;
          }
        }
      });
    }

    // 4. Grades / Open to
    if (club.grades) {
      document.querySelectorAll('.mentor-role').forEach(el => {
        el.textContent = club.grades;
      });
      document.querySelectorAll('.info-row').forEach(row => {
        const lbl = row.querySelector('.info-label');
        const val = row.querySelector('.info-value');
        if (lbl && val && lbl.textContent.trim().toLowerCase() === 'open to') {
          val.textContent = club.grades;
        }
      });
    }

    // 5. Description
    if (club.desc) {
      document.querySelectorAll('.club-full-desc').forEach(el => {
        el.textContent = club.desc;
      });
    }

    // 6. Title & Category badge
    if (club.name) {
      document.querySelectorAll('.club-title').forEach(el => {
        el.innerHTML = club.formattedName || club.name;
      });
    }
    if (club.category) {
      document.querySelectorAll('.club-badge').forEach(el => {
        el.textContent = club.category;
      });
    }
  }

  // Initial render with fallback static array for instant speed
  renderClubsList(clubs);
  syncSubpageClub(clubs);

  // Background fetch live clubs data from API
  fetch('/api/clubs')
    .then(r => r.ok ? r.json() : null)
    .then(liveClubs => {
      if (Array.isArray(liveClubs) && liveClubs.length > 0) {
        renderClubsList(liveClubs);
        syncSubpageClub(liveClubs);
      }
    })
    .catch(() => {});


  // ─── CHATBOT LOGIC ────────────────────────────────────
  (function() {
    if (!document.getElementById('chatPanel')) {
      const chatHtml = `
        <div class="chat-panel" id="chatPanel">
          <div class="chat-header">
            <div class="chat-header-info">
              <div class="chat-header-title">Club Buddy</div>
              <div class="chat-header-status">Online</div>
            </div>
            <button class="chat-close" id="chatClose">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>
          <div class="chat-messages" id="chatMessages">
            <div class="msg bot">
              Hello! I'm here to help you find the perfect club. What are your hobbies or interests?
            </div>
          </div>
          <div class="chat-input-area">
            <input type="text" id="chatInput" placeholder="Type your message..." autocomplete="off">
            <button id="chatSend">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </button>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', chatHtml);
    }

    const chatFab = document.querySelector('.chat-fab');
    const chatPanel = document.getElementById('chatPanel');
    const chatClose = document.getElementById('chatClose');
    const chatInput = document.getElementById('chatInput');
    const chatSend = document.getElementById('chatSend');
    const chatMessages = document.getElementById('chatMessages');
    const heroCta = document.querySelector('.hero-cta');
    const navChatBtns = document.querySelectorAll('.nav-chat-btn');

    let chatHistory = [];
    let _chatLocked = false;

    // ── Open / Close / Toggle ─────────────────────────────
    function openChat() {
      if (!chatPanel) return;
      chatPanel.classList.add('active');
      if (chatInput && !_chatLocked) chatInput.focus();
      if (chatFab) {
        chatFab.style.animation = 'none';
        chatFab.style.webkitAnimation = 'none';
        setTimeout(() => { chatFab.style.bottom = '70px'; }, 50);
        chatFab.style.transform = 'none';
        chatFab.style.boxShadow = 'none';
      }
      const chatPulse = document.querySelector('.chat-pulse');
      if (chatPulse) chatPulse.style.display = 'none';
    }

    function closeChat() {
      if (!chatPanel) return;
      chatPanel.classList.remove('active');
      if (chatFab) {
        chatFab.style.bottom = '24px';
        setTimeout(() => {
          chatFab.style.animation = 'mascotBob 3s ease-in-out infinite';
          chatFab.style.webkitAnimation = 'mascotBob 3s ease-in-out infinite';
        }, 50);
        chatFab.style.transform = 'none';
        chatFab.style.boxShadow = '';
      }
      const chatPulse = document.querySelector('.chat-pulse');
      if (chatPulse) chatPulse.style.display = '';
    }

    function toggleChat() {
      if (!chatPanel) return;
      chatPanel.classList.contains('active') ? closeChat() : openChat();
    }

    if (chatFab)   chatFab.addEventListener('click', toggleChat);
    if (chatClose) chatClose.addEventListener('click', closeChat);
    if (heroCta)   heroCta.addEventListener('click', openChat);
    navChatBtns.forEach(btn => btn.addEventListener('click', openChat));

    // ── Markdown Formatter ────────────────────────────────
    function formatMarkdown(text) {
      if (!text) return '';
      let safe = text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
      
      // **bold** or __bold__ -> <strong>bold</strong>
      safe = safe.replace(/(\*\*|__)(.*?)\1/g, '<strong>$2</strong>');
      // *italic* or _italic_ -> <em>italic</em>
      safe = safe.replace(/(\*|_)(.*?)\1/g, '<em>$2</em>');
      // line breaks -> <br>
      safe = safe.replace(/\n/g, '<br>');
      
      return safe;
    }

    // ── Recommendation detection ──────────────────────────
    function _isRecommendation(text) {
      if (!text) return false;
      const t = text.toLowerCase();
      const clubNames = ['robotics','science','technogrades','eco','teded','ted ed','theatre','theater','drama','cookery','literary'];
      const explicitPhrases = [
        'i recommend',
        'my recommendation',
        'top recommendation',
        'strongly recommend',
        'would recommend',
        'highly recommend',
        'perfect club for you',
        'ideal club for you',
        'best club for you',
        'club for you is',
        'you should join the',
        'i suggest you join',
        'the right club for you is',
        'greatest fit for you is'
      ];
      const hasClub = clubNames.some(c => t.includes(c));
      const hasExplicitPhrase = explicitPhrases.some(p => t.includes(p));
      return hasClub && hasExplicitPhrase;
    }

    function _lockChat() {
      _chatLocked = true;
      const inputArea = document.querySelector('.chat-input-area');
      if (inputArea) inputArea.classList.add('locked');
      if (chatInput) { 
        chatInput.value = '';
        chatInput.disabled = true; 
        chatInput.readOnly = true;
        chatInput.placeholder = 'Chat ended — club recommended!'; 
        chatInput.blur();
      }
      if (chatSend) { 
        chatSend.disabled = true; 
        chatSend.style.opacity = '0.3'; 
        chatSend.style.cursor = 'not-allowed';
        chatSend.style.pointerEvents = 'none';
      }
      if (chatFab) { 
        chatFab.style.opacity = '0.7'; 
        chatFab.title = 'Chat session ended'; 
      }
    }

    // Wire starter chips (Recognition over Recall)
    document.querySelectorAll('.chat-chip-btn').forEach(chip => {
      chip.addEventListener('click', () => {
        if (_chatLocked || !chatInput) return;
        chatInput.value = chip.dataset.chip || chip.textContent;
        sendMessage();
      });
    });

    function _updateChatProgress(step, isDone) {
      const lbl = document.getElementById('chatStepLabel');
      const fill = document.getElementById('chatProgressFill');
      if (!lbl || !fill) return;
      if (isDone) {
        lbl.textContent = 'Match Found (3/3)';
        fill.style.transform = 'scaleX(1)';
      } else {
        const clamped = Math.min(3, Math.max(1, step));
        lbl.textContent = `Step ${clamped} of 3`;
        fill.style.transform = `scaleX(${(clamped / 3).toFixed(4)})`;
      }
    }

    function _findMatchedClub(text) {
      const lower = (text || '').toLowerCase();
      return (window._activeClubs || DEFAULT_CLUBS).find(c =>
        lower.includes((c.name || '').toLowerCase()) ||
        (c.clubId === 'Theatre' && lower.includes('drama')) ||
        (c.clubId === 'Technocrates' && lower.includes('science'))
      );
    }

    // ── Send message ──────────────────────────────────────
    async function sendMessage() {
      if (_chatLocked) return;
      const text = chatInput.value.trim();
      if (!text) return;

      // ── English Language Pre-Check ──
      const nonEnglishScriptRegex = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0900-\u097F\u0980-\u09FF\u0A00-\u0A7F\u0A80-\u0AFF\u0B00-\u0B7F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F\u0E00-\u0E7F\u1000-\u109F\u1100-\u11FF\u3040-\u309F\u30A0-\u30FF\u3130-\u318F\u4E00-\u9FFF\uAC00-\uD7AF\u0400-\u04FF]/;
      if (nonEnglishScriptRegex.test(text)) {
        chatInput.value = '';
        addMessage(text, 'user');
        addMessage("I can only understand and respond in English! Please write your message in English.", 'bot');
        return;
      }

      chatInput.value = '';
      addMessage(text, 'user');
      const loadingMsg = addMessage('...', 'bot typing');

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: text, history: chatHistory })
        });

        const data = await response.json();
        loadingMsg.remove();

        if (!response.ok || data.error) {
          throw new Error(data.error || `Server responded with ${response.status}`);
        }

        const isRec = data.isFinal || _isRecommendation(data.response);

        addMessage(data.response, 'bot');
        chatHistory.push({ role: 'user', content: text });
        chatHistory.push({ role: 'assistant', content: data.response });
        if (chatHistory.length > 10) chatHistory = chatHistory.slice(-10);

        const currentStep = Math.floor(chatHistory.length / 2) + 1;
        _updateChatProgress(currentStep, isRec);

        // ── End conversation immediately after club recommendation is given (Peak-End Card) ──
        if (isRec) {
          _lockChat();
          const match = _findMatchedClub(data.response);
          setTimeout(() => {
            if (match && chatMessages) {
              const cardWrap = document.createElement('div');
              cardWrap.className = 'msg bot';
              cardWrap.innerHTML = `
                <div class="chat-match-card">
                  <div class="chat-match-title">${match.name} Club</div>
                  <div class="chat-match-meta">${match.category}</div>
                  <a href="${_prefix + match.link}" class="chat-match-btn">Visit ${match.name} Club</a>
                </div>
              `;
              chatMessages.appendChild(cardWrap);
              chatMessages.scrollTop = chatMessages.scrollHeight;
            } else {
              addMessage(
                "That's my top recommendation! Explore the club page above to get involved.",
                'bot'
              );
            }
          }, 350);
        }

      } catch (err) {
        if (loadingMsg) loadingMsg.remove();
        addMessage(`Sorry, I'm having trouble: ${err.message}`, 'bot');
        console.error(err);
      }
    }

    function addMessage(text, type) {
      const msg = document.createElement('div');
      msg.className = `msg ${type}`;
      if (type.includes('typing')) {
        msg.textContent = text;
      } else {
        msg.innerHTML = formatMarkdown(text);
      }
      chatMessages.appendChild(msg);
      chatMessages.scrollTop = chatMessages.scrollHeight;
      return msg;
    }

    if (chatSend) chatSend.addEventListener('click', sendMessage);
    if (chatInput) {
      chatInput.addEventListener('keydown', (e) => {
        if (_chatLocked) {
          e.preventDefault();
          return false;
        }
        if (e.key === 'Enter') sendMessage();
      });
    }
  })();
})();

// ─── CAROUSEL & ACTIVITY LIGHTBOX ─────────────────────
window.openImageLightbox = function(slides, initialIdx = 0) {
  if (!slides || !slides.length) return;
  const list = slides.map(s => typeof s === 'string' ? { img: s, title: '' } : s);

  if (!document.getElementById('lightbox-overlay')) {
    document.body.insertAdjacentHTML('beforeend', `
      <div id="lightbox-overlay" role="dialog" aria-modal="true" aria-label="Image viewer">
        <div id="lb-counter"></div>
        <button id="lb-close" title="Close (Esc)">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
        <button class="lb-nav" id="lb-prev" title="Previous">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <img id="lb-img" src="" alt="">
        <button class="lb-nav" id="lb-next" title="Next">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
        <div id="lb-caption"></div>
      </div>
    `);
  }

  const overlay  = document.getElementById('lightbox-overlay');
  const lbImg    = document.getElementById('lb-img');
  const lbCap    = document.getElementById('lb-caption');
  const lbCount  = document.getElementById('lb-counter');
  const lbClose  = document.getElementById('lb-close');
  const lbPrev   = document.getElementById('lb-prev');
  const lbNext   = document.getElementById('lb-next');
  let lbIndex    = initialIdx;

  function showSlide(idx) {
    lbIndex = (idx + list.length) % list.length;
    const s = list[lbIndex];
    lbImg.src = s.img;
    lbImg.alt = s.title || '';
    if (s.title) {
      lbCap.textContent = s.title;
      lbCap.style.display = 'block';
    } else {
      lbCap.style.display = 'none';
    }
    lbCount.textContent = list.length > 1 ? `${lbIndex + 1} / ${list.length}` : '';
    lbPrev.style.display = list.length > 1 ? 'flex' : 'none';
    lbNext.style.display = list.length > 1 ? 'flex' : 'none';
  }

  function closeLb() {
    overlay.classList.remove('lb-open');
    document.body.style.overflow = '';
  }

  const newClose = lbClose.cloneNode(true);
  const newPrev  = lbPrev.cloneNode(true);
  const newNext  = lbNext.cloneNode(true);
  lbClose.parentNode.replaceChild(newClose, lbClose);
  lbPrev.parentNode.replaceChild(newPrev, lbPrev);
  lbNext.parentNode.replaceChild(newNext, lbNext);

  newClose.addEventListener('click', closeLb);
  newPrev.addEventListener('click', () => showSlide(lbIndex - 1));
  newNext.addEventListener('click', () => showSlide(lbIndex + 1));

  overlay.onclick = (e) => { if (e.target === overlay) closeLb(); };

  document.removeEventListener('keydown', window._lbKeyHandler);
  window._lbKeyHandler = (e) => {
    if (!overlay.classList.contains('lb-open')) return;
    if (e.key === 'Escape')      closeLb();
    if (e.key === 'ArrowLeft' && list.length > 1)  showSlide(lbIndex - 1);
    if (e.key === 'ArrowRight' && list.length > 1) showSlide(lbIndex + 1);
  };
  document.addEventListener('keydown', window._lbKeyHandler);

  showSlide(lbIndex);
  overlay.classList.add('lb-open');
  document.body.style.overflow = 'hidden';
};

window.initCarouselLightbox = function(slides) {
  if (!slides || !slides.length) return;
  const track = document.getElementById('carouselTrack');
  if (!track) return;
  track.querySelectorAll('.carousel-slide img').forEach((img, i) => {
    img.style.cursor = 'zoom-in';
    img.onclick = () => window.openImageLightbox(slides, i);
  });
};

